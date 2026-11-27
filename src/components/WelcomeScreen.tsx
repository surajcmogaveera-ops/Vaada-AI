import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Volume2, Square, ArrowRight, ShieldCheck, Briefcase, HardHat, Eye } from 'lucide-react';
import { Language, UserRole } from '../types/vaada';
import { translations } from '../i18n/translations';
import { speakText, stopSpeaking } from '../utils/voiceParser';
import { VAADA_EASE, VoiceWaveform } from './MotionPrimitives';

interface WelcomeScreenProps {
  language: Language;
  role: UserRole;
  accessibilityMode: boolean;
  onChangeLanguage: (lang: Language) => void;
  onChangeRole: (role: UserRole) => void;
  onToggleAccessibility: () => void;
  onStartWorkspace: (loadDemo: boolean) => void;
}

const LANGUAGE_OPTIONS: Array<{ code: Language; native: string; label: string }> = [
  { code: 'en', native: 'English', label: 'EN' },
  { code: 'hi', native: 'हिन्दी', label: 'HI' },
  { code: 'kn', native: 'ಕನ್ನಡ', label: 'KN' },
];

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  language,
  role,
  accessibilityMode,
  onChangeLanguage,
  onChangeRole,
  onToggleAccessibility,
  onStartWorkspace,
}) => {
  const t = translations[language];
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [audioMessage, setAudioMessage] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleToggleGuide = () => {
    setAudioMessage(null);
    if (isSpeaking) {
      stopSpeaking();
      setIsSpeaking(false);
      return;
    }
    speakText(
      t.guideScript,
      language,
      () => setIsSpeaking(true),
      () => setIsSpeaking(false),
      (err) => {
        setIsSpeaking(false);
        setAudioMessage(err);
      }
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col relative overflow-hidden">
      {/* Subtle ambient drifting background shapes (compositor-only, non-distracting) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-blue-100/55 blur-3xl animate-vaada-drift"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-amber-100/45 blur-3xl animate-vaada-drift-reverse"
      />

      {/* Compact top bar */}
      <header className="relative z-10 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <ShieldCheck className="w-6 h-6 text-blue-900 shrink-0" aria-hidden="true" />
            <span className="font-display font-bold text-lg tracking-tight text-slate-900 whitespace-nowrap">
              {t.brand}
            </span>
          </div>

          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={onToggleAccessibility}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg border text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
              accessibilityMode
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{t.accessibilityLabel}</span>
          </motion.button>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          {/* Left column: Hero copy + Editorial image */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: VAADA_EASE }}
            className="lg:col-span-6 flex flex-col justify-between gap-6"
          >
            <div className="space-y-4">
              <p className="text-sm font-medium text-blue-900">
                {t.tagline}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-950 leading-[1.15] text-balance">
                {t.welcomeTitle}
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                {t.welcomeSubtitle}
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  type="button"
                  onClick={handleToggleGuide}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-900 text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  {isSpeaking ? (
                    <>
                      <Square className="w-4 h-4 text-red-700 fill-red-700" aria-hidden="true" />
                      <VoiceWaveform active={true} colorClass="bg-red-700" />
                      <span>{t.stopListening}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 text-blue-900" aria-hidden="true" />
                      <span>{t.listenGuide}</span>
                    </>
                  )}
                </motion.button>
                {audioMessage && (
                  <span className="text-xs text-amber-800">{audioMessage}</span>
                )}
              </div>
            </div>

            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1, ease: VAADA_EASE }}
              className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-200 aspect-video relative group"
            >
              {!imgFailed ? (
                <img
                  src="/src/assets/images/vaada_welcome_hands_1795808904051.jpg"
                  alt="Worker and site supervisor shaking hands beside a work ledger"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-slate-100 text-slate-700 text-center">
                  <ShieldCheck className="w-10 h-10 text-blue-900 mb-2" />
                  <p className="font-display font-semibold text-base">{t.brand}</p>
                  <p className="text-sm text-slate-600">{t.tagline}</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-4">
                <p className="text-xs sm:text-sm text-white/95 font-medium">
                  Offline-first on your device · English, हिन्दी & ಕನ್ನಡ · ₹0 Zero-cost proof
                </p>
              </div>
            </motion.div>
          </motion.div>

          {/* Right column: Language + Role + Start */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: VAADA_EASE }}
            className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6 a11y-card"
          >
            <div className="space-y-6">
              {/* Step 1: Language */}
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
                  1. {t.chooseLanguage}
                </h2>
                <div className="grid grid-cols-3 gap-3">
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const active = language === opt.code;
                    return (
                      <motion.button
                        key={opt.code}
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.97 }}
                        type="button"
                        onClick={() => onChangeLanguage(opt.code)}
                        className={`min-h-[52px] px-3 py-2.5 rounded-xl border text-center transition-colors flex flex-col items-center justify-center ${
                          active
                            ? 'bg-blue-900 text-white border-blue-900 font-semibold'
                            : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50 font-medium'
                        }`}
                      >
                        <span className="text-base">{opt.native}</span>
                        <span className={`text-xs ${active ? 'text-blue-100' : 'text-slate-500'}`}>
                          {opt.label}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Role */}
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
                  2. {t.chooseRole}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => onChangeRole('worker')}
                    className={`min-h-[104px] p-4 rounded-xl border text-left transition-colors flex flex-col justify-between gap-2 ${
                      role === 'worker'
                        ? 'bg-blue-50 border-blue-900 ring-1 ring-blue-900'
                        : 'bg-white border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <HardHat className={`w-5 h-5 ${role === 'worker' ? 'text-blue-900' : 'text-slate-600'}`} />
                      <span className="text-xs font-semibold text-blue-900">
                        {role === 'worker' ? 'Selected' : ''}
                      </span>
                    </div>
                    <div>
                      <p className="font-display font-semibold text-slate-900 text-base">
                        {t.workerRole}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {t.workerRoleDesc}
                      </p>
                    </div>
                  </motion.button>

                  <motion.button
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => onChangeRole('employer')}
                    className={`min-h-[104px] p-4 rounded-xl border text-left transition-colors flex flex-col justify-between gap-2 ${
                      role === 'employer'
                        ? 'bg-blue-50 border-blue-900 ring-1 ring-blue-900'
                        : 'bg-white border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Briefcase className={`w-5 h-5 ${role === 'employer' ? 'text-blue-900' : 'text-slate-600'}`} />
                      <span className="text-xs font-semibold text-blue-900">
                        {role === 'employer' ? 'Selected' : ''}
                      </span>
                    </div>
                    <div>
                      <p className="font-display font-semibold text-slate-900 text-base">
                        {t.employerRole}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {t.employerRoleDesc}
                      </p>
                    </div>
                  </motion.button>
                </div>
              </div>
            </div>

            {/* CTAs */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => {
                  stopSpeaking();
                  onStartWorkspace(false);
                }}
                className="w-full min-h-[52px] px-5 py-3 rounded-xl bg-blue-900 hover:bg-blue-950 text-white font-semibold text-base flex items-center justify-center gap-2 transition-colors group"
              >
                <span>{t.startWorkspace}</span>
                <ArrowRight className="w-5 h-5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => {
                  stopSpeaking();
                  onStartWorkspace(true);
                }}
                className="w-full min-h-[48px] px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-medium text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <span>{t.tryDemo}</span>
              </motion.button>

              <p className="text-xs text-slate-500 text-center pt-1">
                Data is saved locally in your browser (IndexedDB). No account or secret API keys required.
              </p>
            </div>
          </motion.div>
        </div>
      </main>
    </div>
  );
};
