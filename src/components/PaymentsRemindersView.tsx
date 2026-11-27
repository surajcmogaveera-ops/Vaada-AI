import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, IndianRupee, Volume2, AlertTriangle, CheckCircle2, Clock } from 'lucide-react';
import { Language, PaymentMethod, ReminderEntry, WageAgreement } from '../types/vaada';
import { translations } from '../i18n/translations';
import {
  composeReminderMessage,
  computeExpectedWages,
  computePaidAmount,
  computePaymentStatus,
  computeRemainingBalance,
  formatINR,
  getTodayISO,
} from '../utils/wageEngine';
import { speakText } from '../utils/voiceParser';
import { VAADA_EASE } from './MotionPrimitives';

interface PaymentsRemindersViewProps {
  agreements: WageAgreement[];
  language: Language;
  onOpenAgreement: (agreement: WageAgreement) => void;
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
}

export const PaymentsRemindersView: React.FC<PaymentsRemindersViewProps> = ({
  agreements,
  language,
  onOpenAgreement,
  onRecordPayment,
  onSaveReminder,
}) => {
  const t = translations[language];
  const today = getTodayISO();

  const [filter, setFilter] = useState<'all' | 'overdue' | 'due_upcoming' | 'paid'>('all');
  const [quickPayId, setQuickPayId] = useState<string | null>(null);
  const [quickAmount, setQuickAmount] = useState('');
  const [quickMethod, setQuickMethod] = useState<PaymentMethod>('upi');
  const [feedback, setFeedback] = useState<string | null>(null);

  const nonCancelled = useMemo(
    () => agreements.filter((a) => a.status !== 'cancelled'),
    [agreements]
  );

  const filtered = useMemo(() => {
    return nonCancelled.filter((ag) => {
      const s = computePaymentStatus(ag, today);
      if (filter === 'overdue') return s === 'overdue';
      if (filter === 'due_upcoming') return s === 'due' || s === 'upcoming' || s === 'partially_paid';
      if (filter === 'paid') return s === 'paid';
      return true;
    });
  }, [nonCancelled, filter, today]);

  const totals = useMemo(() => {
    let expected = 0;
    let paid = 0;
    let overdue = 0;
    for (const ag of nonCancelled) {
      expected += computeExpectedWages(ag.wageAmount, ag.workingUnits);
      paid += computePaidAmount(ag);
      if (computePaymentStatus(ag, today) === 'overdue') {
        overdue += computeRemainingBalance(ag);
      }
    }
    return { expected, paid, outstanding: Math.max(0, expected - paid), overdue };
  }, [nonCancelled, today]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
            {t.nav.payments} & Reminders
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track partial or full payments and compose multilingual payment reminders.
          </p>
        </div>

        <div className="inline-flex p-1 bg-slate-200/80 rounded-xl self-start sm:self-auto overflow-x-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'overdue', label: 'Overdue' },
              { id: 'due_upcoming', label: 'Due / Partial' },
              { id: 'paid', label: 'Paid' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`relative min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap ${
                filter === f.id ? 'text-slate-950' : 'text-slate-600'
              }`}
            >
              {filter === f.id && (
                <motion.span
                  layoutId="paymentsFilterPill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 bg-white rounded-lg shadow-sm"
                />
              )}
              <span className="relative z-10">{f.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Totals strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4 a11y-card">
          <p className="text-xs text-slate-500">Total Expected</p>
          <p className="font-mono-tabular text-xl font-bold text-slate-950 mt-1">
            {formatINR(totals.expected)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 a11y-card">
          <p className="text-xs text-slate-500">Total Paid</p>
          <p className="font-mono-tabular text-xl font-bold text-emerald-700 mt-1">
            {formatINR(totals.paid)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 a11y-card">
          <p className="text-xs text-slate-500">Total Outstanding</p>
          <p className="font-mono-tabular text-xl font-bold text-slate-950 mt-1">
            {formatINR(totals.outstanding)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 a11y-card">
          <p className="text-xs text-slate-500">Overdue Amount</p>
          <p className="font-mono-tabular text-xl font-bold text-red-700 mt-1">
            {formatINR(totals.overdue)}
          </p>
        </div>
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 text-xs text-emerald-900">
          {feedback}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500 a11y-card">
          No agreements match this payment filter.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((ag) => {
            const expected = computeExpectedWages(ag.wageAmount, ag.workingUnits);
            const paid = computePaidAmount(ag);
            const remaining = computeRemainingBalance(ag);
            const payStatus = computePaymentStatus(ag, today);
            const pct = expected > 0 ? Math.min(100, Math.round((paid / expected) * 100)) : 0;
            const tone: ReminderEntry['tone'] =
              payStatus === 'overdue' ? 'overdue' : payStatus === 'due' ? 'due_today' : 'friendly';
            const previewMsg = composeReminderMessage(ag, tone, language);

            return (
              <div
                key={ag.id}
                className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3 a11y-card"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-semibold text-slate-800">
                        {ag.agreementCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular">Due {ag.paymentDueDate}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          payStatus === 'overdue'
                            ? 'text-red-700'
                            : payStatus === 'paid'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {payStatus === 'overdue' ? (
                          <AlertTriangle className="w-3.5 h-3.5" />
                        ) : payStatus === 'paid' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {t.paymentStatuses[payStatus]}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenAgreement(ag)}
                      className="font-display text-base font-semibold text-slate-950 hover:text-blue-900 text-left"
                    >
                      {ag.workerName} ↔ {ag.employerName}
                    </button>
                  </div>

                  <div className="sm:text-right">
                    <p className="font-mono-tabular text-base font-bold text-slate-950">
                      {formatINR(remaining)} remaining
                    </p>
                    <p className="font-mono-tabular text-xs text-slate-500">
                      {formatINR(paid)} paid of {formatINR(expected)} ({pct}%)
                    </p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.5, ease: VAADA_EASE }}
                    className={`h-full origin-left ${
                      payStatus === 'paid'
                        ? 'bg-emerald-600'
                        : payStatus === 'overdue'
                        ? 'bg-red-600'
                        : 'bg-blue-900'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {/* Quick actions */}
                {remaining > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickPayId(quickPayId === ag.id ? null : ag.id);
                          setQuickAmount(String(remaining));
                          setQuickMethod(ag.paymentMethod);
                        }}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <IndianRupee className="w-3.5 h-3.5" />
                        <span>{t.actions.logPayment}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => speakText(previewMsg, language)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-blue-900" />
                        <span>Play Reminder</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSaveReminder(
                            ag.id,
                            tone,
                            language,
                            previewMsg,
                            'simulated_whatsapp'
                          );
                          setFeedback(
                            `Simulated ${tone.replace('_', ' ')} reminder logged for ${ag.agreementCode}.`
                          );
                        }}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1.5"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        <span>Log Simulated Reminder</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenAgreement(ag)}
                      className="text-xs font-semibold text-blue-900 hover:underline min-h-[36px] px-2"
                    >
                      Open full record →
                    </button>
                  </div>
                )}

                <AnimatePresence>
                  {quickPayId === ag.id && (
                    <motion.div
                      initial={{ opacity: 0, y: -6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18, ease: VAADA_EASE }}
                      className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-wrap items-end gap-2.5"
                    >
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Amount (₹)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={remaining}
                          value={quickAmount}
                          onChange={(e) => setQuickAmount(e.target.value)}
                          className="w-32 min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Method
                        </label>
                        <select
                          value={quickMethod}
                          onChange={(e) => setQuickMethod(e.target.value as PaymentMethod)}
                          className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                        >
                          <option value="upi">{t.methods.upi}</option>
                          <option value="cash">{t.methods.cash}</option>
                          <option value="bank_transfer">{t.methods.bank_transfer}</option>
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const val = Number(quickAmount);
                          if (val > 0 && val <= remaining) {
                            onRecordPayment(ag.id, val, today, quickMethod, 'Quick payment logged');
                            setQuickPayId(null);
                            setFeedback(`Recorded ${formatINR(val)} payment for ${ag.agreementCode}.`);
                          }
                        }}
                        className="min-h-[40px] px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                      >
                        Confirm Payment
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
