import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import QRCode from 'qrcode';
import {
  X,
  CheckCircle2,
  Clock,
  Volume2,
  Square,
  Share2,
  Printer,
  Download,
  IndianRupee,
  Bell,
  FileWarning,
  Edit3,
  Ban,
  Copy,
  Check,
  ShieldAlert,
} from 'lucide-react';
import {
  ActivityEvent,
  Language,
  PaymentMethod,
  ReminderEntry,
  UserRole,
  WageAgreement,
} from '../types/vaada';
import { translations } from '../i18n/translations';
import {
  composeReminderMessage,
  computeExpectedWages,
  computePaidAmount,
  computePaymentStatus,
  computeRemainingBalance,
  computeWageProtectionStatus,
  formatINR,
  generateComplaintDraftText,
  generateWageClaritySummary,
  getTodayISO,
} from '../utils/wageEngine';
import { speakText, stopSpeaking } from '../utils/voiceParser';
import { VAADA_EASE, VoiceWaveform } from './MotionPrimitives';

interface AgreementDetailModalProps {
  agreement: WageAgreement;
  activities: ActivityEvent[];
  language: Language;
  role: UserRole;
  onClose: () => void;
  onConfirmWorker: (id: string) => void;
  onConfirmEmployer: (id: string) => void;
  onRequestModification: (id: string, note: string) => void;
  onCancelAgreement: (id: string) => void;
  onEditAgreement: (agreement: WageAgreement) => void;
  onDeleteAgreement: (id: string) => void;
  onRecordPayment: (
    id: string,
    amount: number,
    date: string,
    method: PaymentMethod,
    notes: string
  ) => void;
  onSaveReminder: (
    id: string,
    tone: ReminderEntry['tone'],
    lang: Language,
    message: string,
    channel: ReminderEntry['channel']
  ) => void;
  onSaveComplaintDraft: (id: string, workerDetails: string, generatedText: string) => void;
}

export const AgreementDetailModal: React.FC<AgreementDetailModalProps> = ({
  agreement,
  activities,
  language,
  role,
  onClose,
  onConfirmWorker,
  onConfirmEmployer,
  onRequestModification,
  onCancelAgreement,
  onEditAgreement,
  onDeleteAgreement,
  onRecordPayment,
  onSaveReminder,
  onSaveComplaintDraft,
}) => {
  const t = translations[language];
  const today = getTodayISO();

  const [activeTab, setActiveTab] = useState<'overview' | 'payments' | 'reminders' | 'dispute'>(
    'overview'
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);

  // Modification & Delete confirmation states
  const [showModInput, setShowModInput] = useState(false);
  const [modNote, setModNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Payment logger form
  const remaining = computeRemainingBalance(agreement);
  const [payAmount, setPayAmount] = useState(remaining > 0 ? String(remaining) : '');
  const [payDate, setPayDate] = useState(today);
  const [payMethod, setPayMethod] = useState<PaymentMethod>(agreement.paymentMethod);
  const [payNotes, setPayNotes] = useState('');
  const [payError, setPayError] = useState<string | null>(null);

  // Reminder composer state
  const payStatus = computePaymentStatus(agreement, today);
  const [remTone, setRemTone] = useState<ReminderEntry['tone']>(
    payStatus === 'overdue' ? 'overdue' : payStatus === 'due' ? 'due_today' : 'friendly'
  );
  const [remLang, setRemLang] = useState<Language>(language);
  const [remCopied, setRemCopied] = useState(false);
  const [remFeedback, setRemFeedback] = useState<string | null>(null);

  // Dispute assistance state
  const [workerDetails, setWorkerDetails] = useState(
    agreement.complaintDraft?.workerReportedDetails ||
      'Work was completed as agreed, and the remaining balance has not been paid by the due date.'
  );
  const [draftText, setDraftText] = useState(() =>
    agreement.complaintDraft?.generatedText ||
    generateComplaintDraftText(
      agreement,
      agreement.complaintDraft?.workerReportedDetails || ''
    )
  );
  const [draftSavedMsg, setDraftSavedMsg] = useState<string | null>(null);

  const expected = computeExpectedWages(agreement.wageAmount, agreement.workingUnits);
  const paid = computePaidAmount(agreement);
  const protectionStatus = computeWageProtectionStatus(agreement, today);
  const claritySummary = useMemo(
    () => generateWageClaritySummary(agreement, language),
    [agreement, language]
  );

  const agreementEvents = useMemo(
    () =>
      activities
        .filter((a) => a.agreementId === agreement.id)
        .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1)),
    [activities, agreement.id]
  );

  const composedReminder = useMemo(
    () => composeReminderMessage(agreement, remTone, remLang),
    [agreement, remTone, remLang]
  );

  useEffect(() => {
    setPayAmount(remaining > 0 ? String(remaining) : '');
  }, [remaining]);

  useEffect(() => {
    const payload = JSON.stringify({
      id: agreement.agreementCode,
      worker: agreement.workerName,
      employer: agreement.employerName,
      totalINR: expected,
      paidINR: paid,
      balanceINR: remaining,
      due: agreement.paymentDueDate,
      status: agreement.status,
    });
    QRCode.toDataURL(payload, { width: 160, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [agreement, expected, paid, remaining]);

  const handleToggleVoice = (text: string, lang: Language = language) => {
    if (isPlaying) {
      stopSpeaking();
      setIsPlaying(false);
      return;
    }
    speakText(
      text,
      lang,
      () => setIsPlaying(true),
      () => setIsPlaying(false),
      () => setIsPlaying(false)
    );
  };

  const handleShare = async () => {
    const text = `VAADA Wage Agreement ${agreement.agreementCode}\nWorker: ${agreement.workerName}\nEmployer: ${agreement.employerName}\nTotal: ${formatINR(expected)} | Paid: ${formatINR(paid)} | Balance: ${formatINR(remaining)}\nStatus: ${t.statuses[agreement.status]}\nSummary: ${claritySummary}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Vaada ${agreement.agreementCode}`, text });
        setShareFeedback('Shared successfully.');
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setShareFeedback('Agreement summary copied to clipboard.');
    } catch {
      setShareFeedback('Unable to copy automatically — please use Print or Download.');
    }
  };

  const handleDownloadReceipt = () => {
    const content = [
      'VAADA — DIGITAL WAGE AGREEMENT RECORD',
      '======================================',
      `Agreement ID: ${agreement.agreementCode}`,
      `Status: ${t.statuses[agreement.status]}`,
      `Protection Status: ${t.protectionStatuses[protectionStatus]}`,
      '',
      `Worker: ${agreement.workerName}`,
      `Employer: ${agreement.employerName}`,
      `Work: ${agreement.workDescription} (${t.categories[agreement.workCategory]})`,
      `Location: ${agreement.location || 'Not specified'}`,
      `Rate: ${formatINR(agreement.wageAmount)} (${agreement.wageType}) x ${agreement.workingUnits}`,
      `Period: ${agreement.startDate} to ${agreement.endDate}`,
      `Due Date: ${agreement.paymentDueDate} (${agreement.paymentFrequency}, ${agreement.paymentMethod})`,
      '',
      `Expected Total: ${formatINR(expected)}`,
      `Paid Total: ${formatINR(paid)}`,
      `Remaining Balance: ${formatINR(remaining)}`,
      '',
      `Worker Confirmed: ${agreement.workerConfirmedAt || 'Pending'}`,
      `Employer Confirmed: ${agreement.employerConfirmedAt || 'Pending'}`,
      '',
      `Plain-Language Summary:`,
      claritySummary,
      '',
      'Note: Stored locally via Vaada. Timestamped user record.',
    ].join('\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${agreement.agreementCode}-record.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLogPaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPayError(null);
    const num = Number(payAmount);
    if (!Number.isFinite(num) || num <= 0) {
      setPayError('Enter a valid payment amount greater than ₹0.');
      return;
    }
    if (remaining > 0 && num > remaining) {
      setPayError(`Amount exceeds remaining balance of ${formatINR(remaining)}.`);
      return;
    }
    onRecordPayment(agreement.id, num, payDate, payMethod, payNotes.trim());
    setPayNotes('');
  };

  const timelineSteps = [
    {
      label: 'Agreement Created',
      done: true,
      time: new Date(agreement.createdAt).toLocaleDateString('en-IN'),
    },
    {
      label: 'Worker Confirmed',
      done: Boolean(agreement.workerConfirmedAt),
      time: agreement.workerConfirmedAt
        ? new Date(agreement.workerConfirmedAt).toLocaleDateString('en-IN')
        : 'Pending',
    },
    {
      label: 'Employer Confirmed',
      done: Boolean(agreement.employerConfirmedAt),
      time: agreement.employerConfirmedAt
        ? new Date(agreement.employerConfirmedAt).toLocaleDateString('en-IN')
        : 'Pending',
    },
    {
      label: 'Payment Due',
      done: payStatus === 'paid' || payStatus === 'partially_paid' || payStatus === 'overdue',
      time: agreement.paymentDueDate,
    },
    {
      label: 'Payment Settled',
      done: payStatus === 'paid',
      time: payStatus === 'paid' ? 'Completed' : `${formatINR(remaining)} due`,
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Agreement ${agreement.agreementCode}`}
    >
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.985 }}
        transition={{ duration: 0.24, ease: VAADA_EASE }}
        className="bg-white w-full max-w-4xl min-h-screen sm:min-h-0 sm:max-h-[92vh] sm:rounded-2xl border border-slate-200 flex flex-col overflow-hidden print-container"
      >
        {/* Top Modal Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4 no-print">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono-tabular font-semibold text-slate-900">
                {agreement.agreementCode}
              </span>
              <span aria-hidden="true">·</span>
              <span>{t.protectionStatuses[protectionStatus]}</span>
              {agreement.isDemo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-800 font-medium">Demo Record</span>
                </>
              )}
            </div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-slate-950 truncate">
              {agreement.workerName} ↔ {agreement.employerName}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleToggleVoice(claritySummary)}
              className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
            >
              {isPlaying ? (
                <>
                  <Square className="w-3.5 h-3.5 text-red-700 fill-red-700" />
                  <VoiceWaveform active={true} colorClass="bg-red-700" />
                  <span>{t.stopListening}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-blue-900" />
                  <span className="hidden sm:inline">{t.creator.playSummary}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                onClose();
              }}
              className="min-h-[40px] min-w-[40px] rounded-lg border border-slate-300 hover:bg-slate-100 flex items-center justify-center text-slate-700"
              aria-label={t.actions.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center gap-2 overflow-x-auto no-print">
          {(
            [
              { id: 'overview', label: 'Agreement & Confirm' },
              { id: 'payments', label: `Payments (${agreement.payments.length})` },
              { id: 'reminders', label: `Reminders (${agreement.reminders.length})` },
              { id: 'dispute', label: 'Dispute Pack' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`relative min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'text-white'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-200/60'
              }`}
            >
              {activeTab === tab.id && (
                <motion.span
                  layoutId="detailModalTabPill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 bg-slate-900 rounded-lg"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {activeTab === 'overview' && (
            <>
              {/* Innovation C — Promise Timeline */}
              <section className="space-y-2">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Promise Timeline
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {timelineSteps.map((step, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, delay: i * 0.04, ease: VAADA_EASE }}
                      className={`rounded-xl border p-3 ${
                        step.done
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        {step.done ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        )}
                        <span className={step.done ? 'text-emerald-950' : 'text-slate-700'}>
                          {step.label}
                        </span>
                      </div>
                      <p className="font-mono-tabular text-[11px] text-slate-600 mt-1">
                        {step.time}
                      </p>
                    </motion.div>
                  ))}
                </div>
              </section>

              {/* Main Agreement Certificate Grid */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                <div className="md:col-span-8 bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 pb-3">
                    <div>
                      <p className="text-xs text-slate-500">Plain-Language Agreement Summary</p>
                      <p className="font-mono-tabular text-xs font-semibold text-slate-700 mt-0.5">
                        ID: {agreement.agreementCode}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono-tabular text-2xl font-bold text-slate-950">
                        {formatINR(expected)}
                      </p>
                      <p className="font-mono-tabular text-xs text-slate-600">
                        Balance: {formatINR(remaining)}
                      </p>
                    </div>
                  </div>

                  <p className="text-sm text-slate-900 leading-relaxed">{claritySummary}</p>

                  <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-200">
                    <div>
                      <dt className="text-slate-500">Work Category</dt>
                      <dd className="font-semibold text-slate-900 mt-0.5">
                        {t.categories[agreement.workCategory]}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Rate & Units</dt>
                      <dd className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
                        {formatINR(agreement.wageAmount)} / {agreement.wageType} ×{' '}
                        {agreement.workingUnits}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Schedule</dt>
                      <dd className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
                        {agreement.startDate} → {agreement.endDate}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Payment Due</dt>
                      <dd className="font-mono-tabular font-semibold text-slate-900 mt-0.5">
                        {agreement.paymentDueDate} ({t.methods[agreement.paymentMethod]})
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Location</dt>
                      <dd className="font-semibold text-slate-900 mt-0.5">
                        {agreement.location || 'Not specified'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Confirmation State</dt>
                      <dd className="font-semibold text-slate-900 mt-0.5">
                        {t.statuses[agreement.status]}
                      </dd>
                    </div>
                  </dl>

                  {agreement.additionalConditions && (
                    <div className="pt-2 border-t border-slate-200 text-xs">
                      <span className="text-slate-500">Conditions: </span>
                      <span className="text-slate-800">{agreement.additionalConditions}</span>
                    </div>
                  )}

                  {agreement.modificationNote && (
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-950">
                      <strong>Modification Requested:</strong> {agreement.modificationNote}
                    </div>
                  )}
                </div>

                {/* QR & Dual Confirmation Box */}
                <div className="md:col-span-4 space-y-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-4 text-center space-y-2">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt={`QR Code for ${agreement.agreementCode}`}
                        className="w-32 h-32 mx-auto"
                      />
                    ) : (
                      <div className="w-32 h-32 mx-auto bg-slate-100 rounded-lg flex items-center justify-center text-xs text-slate-500">
                        Generating QR
                      </div>
                    )}
                    <p className="text-xs font-medium text-slate-700">
                      Scan for Agreement Summary
                    </p>
                    <p className="font-mono-tabular text-[11px] text-slate-500">
                      {agreement.agreementCode}
                    </p>
                  </div>

                  {/* Independent Dual Confirmation */}
                  {agreement.status !== 'cancelled' && (
                    <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 no-print">
                      <h4 className="font-display text-xs font-semibold text-slate-900">
                        Independent Dual Confirmation
                      </h4>

                      <div className="space-y-2">
                        {agreement.workerConfirmedAt ? (
                          <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                            <p className="font-semibold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Worker Confirmed
                            </p>
                            <p className="font-mono-tabular text-[11px] mt-0.5">
                              {new Date(agreement.workerConfirmedAt).toLocaleString('en-IN')}
                            </p>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onConfirmWorker(agreement.id)}
                            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold transition-colors"
                          >
                            {t.actions.confirmWorker}
                          </button>
                        )}

                        {agreement.employerConfirmedAt ? (
                          <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                            <p className="font-semibold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Employer Confirmed
                            </p>
                            <p className="font-mono-tabular text-[11px] mt-0.5">
                              {new Date(agreement.employerConfirmedAt).toLocaleString('en-IN')}
                            </p>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onConfirmEmployer(agreement.id)}
                            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                          >
                            {t.actions.confirmEmployer}
                          </button>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 leading-snug">
                        Records timestamped confirmation by {role === 'worker' ? 'worker' : 'employer'} on this device. Does not claim automated biometric identity verification.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Controls Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 no-print">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShare}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>{t.actions.share}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>{t.actions.print}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadReceipt}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{t.actions.download}</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {agreement.status !== 'cancelled' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onEditAgreement(agreement)}
                        className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>{t.actions.edit}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowModInput((v) => !v)}
                        className="min-h-[40px] px-3 py-2 rounded-xl border border-amber-300 text-amber-900 hover:bg-amber-50 text-xs font-medium"
                      >
                        {t.actions.requestModification}
                      </button>
                      <button
                        type="button"
                        onClick={() => onCancelAgreement(agreement.id)}
                        className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>{t.actions.cancelAgreement}</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-medium"
                  >
                    {t.actions.delete}
                  </button>
                </div>
              </div>

              {shareFeedback && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  {shareFeedback}
                </p>
              )}

              {showModInput && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-2 no-print">
                  <label className="block text-xs font-semibold text-amber-950">
                    What needs to be updated?
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={modNote}
                      onChange={(e) => setModNote(e.target.value)}
                      placeholder="e.g. Change working days from 5 to 6"
                      className="flex-1 min-h-[40px] rounded-lg border border-amber-300 bg-white px-3 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!modNote.trim()) return;
                        onRequestModification(agreement.id, modNote.trim());
                        setModNote('');
                        setShowModInput(false);
                      }}
                      className="min-h-[40px] px-4 rounded-lg bg-amber-800 text-white text-xs font-semibold"
                    >
                      Submit Request
                    </button>
                  </div>
                </div>
              )}

              {confirmDelete && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 no-print">
                  <p className="text-xs text-red-900 font-medium">
                    Permanently delete agreement {agreement.agreementCode} from local storage? This cannot be undone.
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                    >
                      Keep
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAgreement(agreement.id)}
                      className="min-h-[36px] px-3 rounded-lg bg-red-700 text-white text-xs font-semibold"
                    >
                      Confirm Delete
                    </button>
                  </div>
                </div>
              )}

              {/* Innovation D — Trust Ledger */}
              <section className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-slate-900">
                    Trust Ledger (Chronological Device Record)
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Local timestamped audit trail
                  </span>
                </div>
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                  {agreementEvents.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500">No events recorded yet.</p>
                  ) : (
                    agreementEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs"
                      >
                        <span className="text-slate-800">{ev.summary}</span>
                        <span className="font-mono-tabular text-slate-500 shrink-0">
                          {new Date(ev.timestamp).toLocaleString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </>
          )}

          {activeTab === 'payments' && (
            <div className="space-y-6">
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Expected Wages</p>
                  <p className="font-mono-tabular text-xl font-bold text-slate-950 mt-1">
                    {formatINR(expected)}
                  </p>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
                  <p className="text-xs text-emerald-800">Paid Recorded</p>
                  <p className="font-mono-tabular text-xl font-bold text-emerald-900 mt-1">
                    {formatINR(paid)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <p className="text-xs text-slate-500">Remaining Balance</p>
                  <p
                    className={`font-mono-tabular text-xl font-bold mt-1 ${
                      payStatus === 'overdue' ? 'text-red-700' : 'text-slate-950'
                    }`}
                  >
                    {formatINR(remaining)}
                  </p>
                </div>
              </div>

              {remaining > 0 && agreement.status !== 'cancelled' && (
                <form
                  onSubmit={handleLogPaymentSubmit}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <h3 className="font-display text-base font-semibold text-slate-950 flex items-center gap-2">
                    <IndianRupee className="w-4 h-4 text-blue-900" />
                    <span>{t.actions.logPayment} (Partial or Full)</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Amount (₹) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={remaining}
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Payment Date
                      </label>
                      <input
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono-tabular"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Method
                      </label>
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      >
                        <option value="upi">{t.methods.upi}</option>
                        <option value="cash">{t.methods.cash}</option>
                        <option value="bank_transfer">{t.methods.bank_transfer}</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Notes / Transaction Ref (Optional)
                    </label>
                    <input
                      type="text"
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                      placeholder="e.g. Paid via UPI ref #4481"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                    />
                  </div>
                  {payError && <p className="text-xs text-red-700">{payError}</p>}
                  <button
                    type="submit"
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold"
                  >
                    Save Payment Entry
                  </button>
                </form>
              )}

              <div className="space-y-2">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Payment History
                </h3>
                {agreement.payments.length === 0 ? (
                  <p className="text-sm text-slate-500 border border-slate-200 rounded-xl p-5 text-center">
                    No payments recorded yet for this agreement.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {agreement.payments.map((p) => (
                      <div
                        key={p.id}
                        className="px-4 py-3 flex items-center justify-between gap-4 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">
                            {formatINR(p.amount)} · {t.methods[p.method]}
                          </p>
                          {p.notes && <p className="text-xs text-slate-600">{p.notes}</p>}
                        </div>
                        <span className="font-mono-tabular text-xs text-slate-500">
                          {p.date}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'reminders' && (
            <div className="space-y-5">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-950">
                <strong>Zero-Budget Notice:</strong> Actual SMS/WhatsApp sending requires paid telecom APIs. Vaada composes your verified reminder in your chosen language so you can play it aloud, copy, share, or log a simulated reminder.
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Reminder Stage
                    </label>
                    <select
                      value={remTone}
                      onChange={(e) =>
                        setRemTone(e.target.value as ReminderEntry['tone'])
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="friendly">Friendly Upcoming Reminder</option>
                      <option value="due_today">Due Today Reminder</option>
                      <option value="overdue">Polite Overdue Reminder</option>
                      <option value="follow_up">Follow-up Reminder</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Message Language
                    </label>
                    <select
                      value={remLang}
                      onChange={(e) => setRemLang(e.target.value as Language)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="en">English</option>
                      <option value="hi">हिन्दी (Hindi)</option>
                      <option value="kn">ಕನ್ನಡ (Kannada)</option>
                    </select>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-900 leading-relaxed">
                  {composedReminder}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleToggleVoice(composedReminder, remLang)}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Volume2 className="w-4 h-4 text-blue-900" />
                    <span>Play Voice</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(composedReminder);
                      setRemCopied(true);
                      setTimeout(() => setRemCopied(false), 2000);
                      onSaveReminder(
                        agreement.id,
                        remTone,
                        remLang,
                        composedReminder,
                        'copied'
                      );
                    }}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    {remCopied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
                    <span>{remCopied ? 'Copied' : 'Copy & Log'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSaveReminder(
                        agreement.id,
                        remTone,
                        remLang,
                        composedReminder,
                        'simulated_whatsapp'
                      );
                      setRemFeedback(
                        'Simulated WhatsApp/SMS reminder logged in Reminder History (not sent via paid gateway).'
                      );
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Bell className="w-4 h-4" />
                    <span>Log Simulated Reminder</span>
                  </button>
                </div>

                {remFeedback && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    {remFeedback}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-display text-sm font-semibold text-slate-900">
                  Reminder History
                </h3>
                {agreement.reminders.length === 0 ? (
                  <p className="text-xs text-slate-500 border border-slate-200 rounded-xl p-4">
                    No reminders composed yet.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                    {agreement.reminders.map((r) => (
                      <div key={r.id} className="p-3.5 text-xs space-y-1">
                        <div className="flex items-center justify-between text-slate-500">
                          <span className="font-semibold text-slate-700">
                            {r.tone.replace('_', ' ')} · {r.channel.replace('_', ' ')} ({r.language.toUpperCase()})
                          </span>
                          <span className="font-mono-tabular">
                            {new Date(r.createdAt).toLocaleString('en-IN')}
                          </span>
                        </div>
                        <p className="text-slate-800">{r.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'dispute' && (
            <div className="space-y-4">
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-950 space-y-1">
                  <p className="font-semibold">
                    Complaint Assistance Draft — Not Legal Advice
                  </p>
                  <p>
                    This tool organizes your stored agreement, confirmation timestamps, and payment facts into a printable Dispute Pack. No complaint is automatically filed with any authority.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Worker-Reported Details (Editable)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={workerDetails}
                    onChange={(e) => setWorkerDetails(e.target.value)}
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const refreshed = generateComplaintDraftText(agreement, workerDetails);
                      setDraftText(refreshed);
                    }}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold whitespace-nowrap"
                  >
                    Refresh from Records
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Editable Complaint Assistance Draft
                </label>
                <textarea
                  rows={12}
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 p-4 text-xs font-mono-tabular text-slate-900 leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveComplaintDraft(agreement.id, workerDetails, draftText);
                      setDraftSavedMsg('Complaint draft saved to this agreement record.');
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <FileWarning className="w-4 h-4" />
                    <span>Save Draft</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard?.writeText(draftText);
                      setDraftSavedMsg('Complaint draft copied to clipboard.');
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium"
                  >
                    Copy Text
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([draftText], { type: 'text/plain;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${agreement.agreementCode}-dispute-pack.txt`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Dispute Pack</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print</span>
                  </button>
                </div>
              </div>

              {draftSavedMsg && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  {draftSavedMsg}
                </p>
              )}
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
