import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Mic,
  MicOff,
  Sparkles,
  Volume2,
  Square,
  AlertCircle,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Info,
} from 'lucide-react';
import {
  Language,
  PaymentFrequency,
  PaymentMethod,
  UserRole,
  WageAgreement,
  WageType,
  WorkCategory,
} from '../types/vaada';
import { translations } from '../i18n/translations';
import {
  addDaysISO,
  computeExpectedWages,
  formatINR,
  generateWageClaritySummary,
  getTodayISO,
  runAgreementClarityCheck,
} from '../utils/wageEngine';
import {
  isSpeechRecognitionSupported,
  parseSpokenAgreement,
  speakText,
  stopSpeaking,
} from '../utils/voiceParser';
import { AnimatedNumber, VoiceWaveform } from './MotionPrimitives';

interface AgreementCreatorProps {
  language: Language;
  role: UserRole;
  initialAgreement?: WageAgreement;
  initialTranscript?: string;
  onSaveAgreement: (
    data: Omit<
      WageAgreement,
      'id' | 'agreementCode' | 'payments' | 'reminders' | 'createdAt' | 'updatedAt'
    >,
    asDraft: boolean,
    editingId?: string
  ) => void;
  onCancel: () => void;
}

const CATEGORIES: WorkCategory[] = [
  'construction',
  'domestic',
  'driver',
  'agriculture',
  'painting',
  'plumbing_electrical',
  'delivery',
  'other',
];

export const AgreementCreator: React.FC<AgreementCreatorProps> = ({
  language,
  role,
  initialAgreement,
  initialTranscript,
  onSaveAgreement,
  onCancel,
}) => {
  const t = translations[language];
  const today = getTodayISO();

  const [mode, setMode] = useState<'voice' | 'guided' | 'manual'>(
    initialAgreement ? 'manual' : 'voice'
  );
  const [guidedStep, setGuidedStep] = useState(0);

  const [workerName, setWorkerName] = useState(initialAgreement?.workerName || '');
  const [employerName, setEmployerName] = useState(initialAgreement?.employerName || '');
  const [workCategory, setWorkCategory] = useState<WorkCategory>(
    initialAgreement?.workCategory || 'construction'
  );
  const [workDescription, setWorkDescription] = useState(
    initialAgreement?.workDescription || ''
  );
  const [wageAmount, setWageAmount] = useState<string>(
    initialAgreement?.wageAmount ? String(initialAgreement.wageAmount) : '600'
  );
  const [wageType, setWageType] = useState<WageType>(initialAgreement?.wageType || 'daily');
  const [workingUnits, setWorkingUnits] = useState<string>(
    initialAgreement?.workingUnits ? String(initialAgreement.workingUnits) : '6'
  );
  const [startDate, setStartDate] = useState(initialAgreement?.startDate || today);
  const [endDate, setEndDate] = useState(
    initialAgreement?.endDate || addDaysISO(today, 5)
  );
  const [paymentFrequency, setPaymentFrequency] = useState<PaymentFrequency>(
    initialAgreement?.paymentFrequency || 'weekly'
  );
  const [paymentDueDate, setPaymentDueDate] = useState(
    initialAgreement?.paymentDueDate || addDaysISO(today, 6)
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    initialAgreement?.paymentMethod || 'upi'
  );
  const [location, setLocation] = useState(initialAgreement?.location || '');
  const [additionalConditions, setAdditionalConditions] = useState(
    initialAgreement?.additionalConditions || ''
  );

  // Voice & Transcript State
  const [transcript, setTranscript] = useState(
    initialAgreement?.voiceTranscript || initialTranscript || ''
  );
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [parseFeedback, setParseFeedback] = useState<string | null>(null);
  const [isPlayingSummary, setIsPlayingSummary] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const speechSupported = isSpeechRecognitionSupported();

  const numericWage = Number(wageAmount) || 0;
  const numericUnits = Number(workingUnits) || 0;
  const expectedTotal = computeExpectedWages(numericWage, numericUnits);

  const draftObject: Partial<WageAgreement> = useMemo(
    () => ({
      workerName,
      employerName,
      workCategory,
      workDescription,
      wageAmount: numericWage,
      wageType,
      workingUnits: numericUnits,
      startDate,
      endDate,
      paymentFrequency,
      paymentDueDate,
      paymentMethod,
      location,
      additionalConditions,
    }),
    [
      workerName,
      employerName,
      workCategory,
      workDescription,
      numericWage,
      wageType,
      numericUnits,
      startDate,
      endDate,
      paymentFrequency,
      paymentDueDate,
      paymentMethod,
      location,
      additionalConditions,
    ]
  );

  const claritySummary = useMemo(
    () => generateWageClaritySummary(draftObject, language),
    [draftObject, language]
  );

  const clarityCheck = useMemo(
    () => runAgreementClarityCheck(draftObject, language),
    [draftObject, language]
  );

  const applyParsedTranscript = (text: string) => {
    const parsed = parseSpokenAgreement(text);
    if (parsed.workerName) setWorkerName(parsed.workerName);
    if (parsed.employerName) setEmployerName(parsed.employerName);
    if (parsed.workCategory) setWorkCategory(parsed.workCategory);
    if (parsed.workDescription) setWorkDescription(parsed.workDescription);
    if (parsed.wageAmount) setWageAmount(String(parsed.wageAmount));
    if (parsed.wageType) setWageType(parsed.wageType);
    if (parsed.workingUnits) setWorkingUnits(String(parsed.workingUnits));
    if (parsed.startDate) setStartDate(parsed.startDate);
    if (parsed.endDate) setEndDate(parsed.endDate);
    if (parsed.paymentFrequency) setPaymentFrequency(parsed.paymentFrequency);
    if (parsed.paymentDueDate) setPaymentDueDate(parsed.paymentDueDate);
    if (parsed.paymentMethod) setPaymentMethod(parsed.paymentMethod);

    if (parsed.detectedFields.length > 0) {
      setParseFeedback(
        `Extracted ${parsed.detectedFields.length} detail(s): ${parsed.detectedFields.join(', ')}. Review and complete any remaining fields below.`
      );
    } else {
      setParseFeedback(
        'No structured wage numbers detected yet. Try mentioning rupees (e.g. "600 rupees") and days (e.g. "6 days"), or edit the form directly.'
      );
    }
  };

  useEffect(() => {
    if (initialTranscript && !initialAgreement) {
      setTranscript(initialTranscript);
      applyParsedTranscript(initialTranscript);
    }
    // Run once when prefill transcript is provided on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTranscript]);

  const handleToggleListening = () => {
    setVoiceError(null);
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    if (!speechSupported) {
      setVoiceError(t.creator.voiceNotSupported);
      return;
    }

    try {
      const win = window as unknown as Record<string, new () => unknown>;
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
      const recognition = new SpeechRec() as {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        onresult: (e: {
          results: ArrayLike<ArrayLike<{ transcript: string }>>;
        }) => void;
        onerror: (e: { error: string }) => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };

      recognition.lang = language === 'hi' ? 'hi-IN' : language === 'kn' ? 'kn-IN' : 'en-IN';
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onresult = (event) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i++) {
          combined += event.results[i][0].transcript + ' ';
        }
        const cleaned = combined.trim();
        setTranscript(cleaned);
        applyParsedTranscript(cleaned);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError(
            'Microphone permission was denied. Allow microphone access in browser settings or type your terms below.'
          );
        } else if (event.error === 'no-speech') {
          setVoiceError('No speech detected. Please tap again and speak clearly, or type below.');
        } else {
          setVoiceError(
            `Voice recognition encountered "${event.error}". Manual typing fallback is ready below.`
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
      setVoiceError(t.creator.voiceNotSupported);
    }
  };

  const handlePlaySummary = () => {
    if (isPlayingSummary) {
      stopSpeaking();
      setIsPlayingSummary(false);
      return;
    }
    speakText(
      claritySummary,
      language,
      () => setIsPlayingSummary(true),
      () => setIsPlayingSummary(false),
      () => setIsPlayingSummary(false)
    );
  };

  const handleSubmit = (asDraft: boolean) => {
    setFormError(null);
    if (!asDraft && !clarityCheck.isComplete) {
      setFormError(
        'Please complete all required fields (Worker name, Employer name, Wage rate, Duration, Dates) and resolve any date warnings before sending for confirmation.'
      );
      return;
    }

    if (asDraft && (!workerName.trim() && !employerName.trim() && !workDescription.trim())) {
      setFormError('Enter at least a name or work description to save a draft.');
      return;
    }

    const nextStatus = asDraft
      ? 'draft'
      : role === 'worker'
      ? 'pending_employer'
      : 'pending_worker';

    onSaveAgreement(
      {
        workerName: workerName.trim() || 'Unnamed Worker',
        employerName: employerName.trim() || 'Unnamed Employer',
        workCategory,
        workDescription: workDescription.trim() || t.categories[workCategory],
        wageAmount: numericWage,
        wageType,
        workingUnits: numericUnits,
        startDate,
        endDate,
        paymentFrequency,
        paymentDueDate,
        paymentMethod,
        location: location.trim() || undefined,
        additionalConditions: additionalConditions.trim() || undefined,
        status: initialAgreement?.status && initialAgreement.status !== 'draft'
          ? initialAgreement.status
          : nextStatus,
        workerConfirmedAt: initialAgreement?.workerConfirmedAt,
        employerConfirmedAt: initialAgreement?.employerConfirmedAt,
        voiceTranscript: transcript.trim() || undefined,
        createdByRole: initialAgreement?.createdByRole || role,
        isDemo: initialAgreement?.isDemo,
      },
      asDraft,
      initialAgreement?.id
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center text-slate-700"
            aria-label="Back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">
              {initialAgreement ? t.actions.edit : t.creator.title}
            </h1>
            <p className="text-xs text-slate-500">
              {t.tagline}
            </p>
          </div>
        </div>

        {/* Mode Segmented Control */}
        <div className="inline-flex p-1 bg-slate-200/80 rounded-xl self-start sm:self-auto">
          {(['voice', 'guided', 'manual'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`relative min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                mode === m
                  ? 'text-slate-950'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {mode === m && (
                <motion.span
                  layoutId="creatorModePill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 bg-white rounded-lg shadow-sm"
                />
              )}
              <span className="relative z-10">
                {m === 'voice'
                  ? t.creator.voiceTab
                  : m === 'guided'
                  ? t.creator.guidedTab
                  : t.creator.manualTab}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Zero-Budget Fallback Notice */}
      <div className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-3 flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-900 shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs text-slate-700 leading-relaxed">
          {t.creator.aiFallbackNotice}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Input Flow */}
        <div className="lg:col-span-7 space-y-6">
          {/* Voice Panel */}
          {mode === 'voice' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 a11y-card">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-950">
                    {t.creator.voiceTab}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Browser Web Speech API ({language.toUpperCase()}) + Offline Deterministic Extractor
                  </p>
                </div>

                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={handleToggleListening}
                  className={`min-h-[48px] px-5 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    isListening
                      ? 'bg-red-700 hover:bg-red-800 text-white'
                      : 'bg-blue-900 hover:bg-blue-950 text-white'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="w-4 h-4" aria-hidden="true" />
                      <VoiceWaveform active={true} colorClass="bg-white" />
                      <span>{t.creator.listeningNow}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4" aria-hidden="true" />
                      <span>{t.creator.tapToSpeak}</span>
                    </>
                  )}
                </motion.button>
              </div>

              {!speechSupported && (
                <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-xs text-amber-950">
                  {t.creator.voiceNotSupported}
                </div>
              )}

              {voiceError && (
                <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{voiceError}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="vaada-transcript"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Spoken / Typed Terms
                </label>
                <textarea
                  id="vaada-transcript"
                  rows={3}
                  value={transcript}
                  onChange={(e) => setTranscript(e.target.value)}
                  placeholder={t.creator.voicePlaceholder}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-900"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => applyParsedTranscript(transcript)}
                  disabled={!transcript.trim()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span>{t.creator.parseTranscript}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const sample =
                      language === 'hi'
                        ? 'रमेश 6 दिन निर्माण सहायक का काम करेगा, 650 रुपये रोज़, शनिवार को UPI से भुगतान।'
                        : language === 'kn'
                        ? 'ರಮೇಶ್ 6 ದಿನ ಕಟ್ಟಡ ಕೆಲಸ 650 ರೂಪಾಯಿ ದಿನಗೂಲಿ ಶನಿವಾರ UPI ಮೂಲಕ ಪಾವತಿ.'
                        : 'Ramesh will work as construction helper for 6 days at 650 rupees daily starting tomorrow, pay weekly by UPI.';
                    setTranscript(sample);
                    applyParsedTranscript(sample);
                  }}
                  className="text-xs font-medium text-blue-900 hover:underline min-h-[36px] px-2"
                >
                  Insert sample voice sentence
                </button>
              </div>

              {parseFeedback && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  {parseFeedback}
                </p>
              )}
            </div>
          )}

          {/* Guided Step Header */}
          {mode === 'guided' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 a11y-card">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-blue-900">
                  Step {guidedStep + 1} of 3 —{' '}
                  {guidedStep === 0
                    ? 'Who & What Work'
                    : guidedStep === 1
                    ? 'Wage & Duration'
                    : 'Schedule & Conditions'}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={guidedStep === 0}
                    onClick={() => setGuidedStep((s) => Math.max(0, s - 1))}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-xs font-medium disabled:opacity-40"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={guidedStep === 2}
                    onClick={() => setGuidedStep((s) => Math.min(2, s + 1))}
                    className="min-h-[36px] px-3 rounded-lg bg-blue-900 text-white text-xs font-medium disabled:opacity-40 inline-flex items-center gap-1"
                  >
                    <span>Next</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Structured Form Fields */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 a11y-card">
            {(mode !== 'guided' || guidedStep === 0) && (
              <div className="space-y-4">
                <h3 className="font-display text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                  01. Parties & Work Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.workerName} *
                    </label>
                    <input
                      type="text"
                      value={workerName}
                      onChange={(e) => setWorkerName(e.target.value)}
                      placeholder="e.g. Ramesh Kumar"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.employerName} *
                    </label>
                    <input
                      type="text"
                      value={employerName}
                      onChange={(e) => setEmployerName(e.target.value)}
                      placeholder="e.g. Suresh Builders"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.workCategory}
                    </label>
                    <select
                      value={workCategory}
                      onChange={(e) => setWorkCategory(e.target.value as WorkCategory)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {t.categories[cat]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.location}
                    </label>
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Indiranagar Site"
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.creator.workDescription}
                  </label>
                  <input
                    type="text"
                    value={workDescription}
                    onChange={(e) => setWorkDescription(e.target.value)}
                    placeholder="e.g. Brick masonry and plastering work"
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
                  />
                </div>
              </div>
            )}

            {(mode !== 'guided' || guidedStep === 1) && (
              <div className="space-y-4">
                <h3 className="font-display text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                  02. Wage Rate & Duration
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.wageType}
                    </label>
                    <select
                      value={wageType}
                      onChange={(e) => setWageType(e.target.value as WageType)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
                    >
                      <option value="daily">{t.wageTypes.daily}</option>
                      <option value="hourly">{t.wageTypes.hourly}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.wageAmount} *
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={wageAmount}
                      onChange={(e) => setWageAmount(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {wageType === 'hourly' ? t.creator.workingHours : t.creator.workingDays} *
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={workingUnits}
                      onChange={(e) => {
                        const val = e.target.value;
                        setWorkingUnits(val);
                        const num = parseInt(val, 10);
                        if (num > 0 && wageType === 'daily' && startDate) {
                          setEndDate(addDaysISO(startDate, num - 1));
                          setPaymentDueDate(addDaysISO(startDate, num));
                        }
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-900"
                    />
                  </div>
                </div>
              </div>
            )}

            {(mode !== 'guided' || guidedStep === 2) && (
              <div className="space-y-4">
                <h3 className="font-display text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
                  03. Dates & Payment Terms
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.startDate} *
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.endDate}
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-900"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.paymentDueDate} *
                    </label>
                    <input
                      type="date"
                      value={paymentDueDate}
                      onChange={(e) => setPaymentDueDate(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3 text-sm font-mono-tabular focus:outline-none focus:ring-2 focus:ring-blue-900"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.paymentFrequency}
                    </label>
                    <select
                      value={paymentFrequency}
                      onChange={(e) => setPaymentFrequency(e.target.value as PaymentFrequency)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
                    >
                      <option value="daily">{t.frequencies.daily}</option>
                      <option value="weekly">{t.frequencies.weekly}</option>
                      <option value="upon_completion">{t.frequencies.upon_completion}</option>
                      <option value="monthly">{t.frequencies.monthly}</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      {t.creator.paymentMethod}
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
                    >
                      <option value="upi">{t.methods.upi}</option>
                      <option value="cash">{t.methods.cash}</option>
                      <option value="bank_transfer">{t.methods.bank_transfer}</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.creator.additionalConditions}
                  </label>
                  <textarea
                    rows={2}
                    value={additionalConditions}
                    onChange={(e) => setAdditionalConditions(e.target.value)}
                    placeholder="e.g. Overtime paid separately; tools provided on site."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
                  />
                </div>
              </div>
            )}

            {formError && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 text-xs text-red-800 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-medium transition-colors"
              >
                {t.creator.saveDraft}
              </button>
              <button
                type="button"
                onClick={() => handleSubmit(false)}
                className="min-h-[48px] px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold transition-colors"
              >
                {t.creator.createAndSend}
              </button>
            </div>
          </div>
        </div>

        {/* Right: Wage Clarity Engine & Clarity Check */}
        <div className="lg:col-span-5 space-y-4">
          {/* Innovation A — Wage Clarity Engine */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 a11y-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-950">
                {t.creator.clarityEngineTitle}
              </h2>
              <button
                type="button"
                onClick={handlePlaySummary}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
              >
                {isPlayingSummary ? (
                  <>
                    <Square className="w-3.5 h-3.5 text-red-700 fill-red-700" />
                    <span>{t.stopListening}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-blue-900" />
                    <span>{t.creator.playSummary}</span>
                  </>
                )}
              </button>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-baseline justify-between border-b border-slate-200 pb-3">
                <span className="text-xs font-medium text-slate-600">
                  Deterministic Total
                </span>
                <span className="font-mono-tabular text-2xl font-bold text-slate-950">
                  <AnimatedNumber value={expectedTotal} formatter={formatINR} />
                </span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{claritySummary}</p>
            </div>
          </div>

          {/* Innovation B — Agreement Clarity Check */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 a11y-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-950">
                {t.creator.clarityCheckTitle}
              </h2>
              <span
                className={`inline-flex items-center gap-1 text-xs font-semibold ${
                  clarityCheck.isComplete ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {clarityCheck.isComplete ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Ready</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-4 h-4" />
                    <span>Needs details</span>
                  </>
                )}
              </span>
            </div>

            {clarityCheck.missingFields.length === 0 && clarityCheck.warnings.length === 0 ? (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">
                All key terms (parties, wage rate, duration, payment schedule, and due date) are clearly specified.
              </p>
            ) : (
              <ul className="space-y-2 text-xs">
                {clarityCheck.missingFields.map((m) => (
                  <li
                    key={m.field}
                    className={`flex items-center justify-between px-3 py-2 rounded-lg border ${
                      m.severity === 'required'
                        ? 'bg-amber-50 border-amber-200 text-amber-950'
                        : 'bg-slate-50 border-slate-200 text-slate-700'
                    }`}
                  >
                    <span>
                      Missing:{' '}
                      {(t.creator as unknown as Record<string, string>)[m.labelKey] || m.field}
                    </span>
                    <span className="font-medium">
                      {m.severity === 'required' ? 'Required' : 'Optional'}
                    </span>
                  </li>
                ))}
                {clarityCheck.warnings.map((w, idx) => (
                  <li
                    key={idx}
                    className="px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-red-800"
                  >
                    {w}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
