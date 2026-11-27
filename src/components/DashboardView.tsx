import React from 'react';
import { motion } from 'motion/react';
import {
  Plus,
  ChevronRight,
  AlertTriangle,
  Clock,
  CheckCircle2,
  FileText,
  IndianRupee,
  Volume2,
} from 'lucide-react';
import { ActivityEvent, Language, UserRole, WageAgreement } from '../types/vaada';
import { translations } from '../i18n/translations';
import {
  computeExpectedWages,
  computePaidAmount,
  computePaymentStatus,
  computeRemainingBalance,
  formatINR,
  getTodayISO,
} from '../utils/wageEngine';
import { speakText } from '../utils/voiceParser';
import {
  AnimatedNumber,
  VAADA_EASE,
  cardContainerVariants,
  cardItemVariants,
} from './MotionPrimitives';

interface DashboardViewProps {
  agreements: WageAgreement[];
  activities: ActivityEvent[];
  language: Language;
  role: UserRole;
  demoModeActive: boolean;
  onCreateNew: () => void;
  onOpenAgreement: (agreement: WageAgreement) => void;
  onNavigateTab: (tab: 'agreements' | 'payments' | 'income' | 'activity') => void;
  onClearDemo: () => void;
  onLoadDemo: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  agreements,
  activities,
  language,
  role,
  demoModeActive,
  onCreateNew,
  onOpenAgreement,
  onNavigateTab,
  onClearDemo,
  onLoadDemo,
}) => {
  const t = translations[language];
  const today = getTodayISO();

  const nonCancelled = agreements.filter((a) => a.status !== 'cancelled');
  const totalAgreements = agreements.length;
  const activeAgreements = nonCancelled.filter(
    (a) => computePaymentStatus(a, today) !== 'paid'
  ).length;
  const awaitingConfirmation = nonCancelled.filter(
    (a) => a.status !== 'confirmed_by_both'
  ).length;
  const confirmedAgreements = nonCancelled.filter(
    (a) => a.status === 'confirmed_by_both'
  ).length;

  let upcomingCount = 0;
  let overdueCount = 0;
  let paidWages = 0;
  let outstandingWages = 0;

  for (const ag of nonCancelled) {
    const pStatus = computePaymentStatus(ag, today);
    const paid = computePaidAmount(ag);
    const rem = computeRemainingBalance(ag);
    paidWages += paid;
    outstandingWages += rem;
    if (pStatus === 'upcoming' || pStatus === 'due') upcomingCount += 1;
    if (pStatus === 'overdue') overdueCount += 1;
  }

  const attentionList = nonCancelled
    .filter(
      (ag) =>
        ag.status !== 'confirmed_by_both' ||
        computePaymentStatus(ag, today) === 'overdue' ||
        computePaymentStatus(ag, today) === 'due'
    )
    .slice(0, 5);

  const recentActivities = [...activities]
    .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))
    .slice(0, 6);

  const handleReadDashboardSummary = () => {
    const msg =
      language === 'hi'
        ? `आपके पास कुल ${totalAgreements} समझौते हैं। ${awaitingConfirmation} पुष्टि की प्रतीक्षा में हैं। मिला वेतन ${formatINR(paidWages)} और बाकी बकाया ${formatINR(outstandingWages)} है।`
        : language === 'kn'
        ? `ನಿಮ್ಮ ಬಳಿ ಒಟ್ಟು ${totalAgreements} ಒಪ್ಪಂದಗಳಿವೆ. ${awaitingConfirmation} ದೃಢೀಕರಣ ಬಾಕಿ ಇವೆ. ಪಾವತಿಸಿದ ಕೂಲಿ ${formatINR(paidWages)} ಮತ್ತು ಬಾಕಿ ${formatINR(outstandingWages)} ಆಗಿದೆ.`
        : `You have ${totalAgreements} agreements. ${awaitingConfirmation} are awaiting dual confirmation, ${overdueCount} have overdue payments, total paid wages are ${formatINR(paidWages)}, and outstanding balance is ${formatINR(outstandingWages)}.`;
    speakText(msg, language);
  };

  return (
    <div className="space-y-6">
      {/* Demo banner if active */}
      {demoModeActive && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-amber-950">{t.demoBannerTitle}</p>
            <p className="text-xs text-amber-900 mt-0.5">{t.demoBannerDesc}</p>
          </div>
          <button
            type="button"
            onClick={onClearDemo}
            className="min-h-[40px] px-3.5 py-2 rounded-lg bg-white border border-amber-400 text-amber-950 text-xs font-semibold hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            {t.clearDemoBtn}
          </button>
        </div>
      )}

      {/* Header row with primary action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {role === 'worker' ? t.workerRole : t.employerRole}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950 tracking-tight">
            {t.nav.dashboard}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleReadDashboardSummary}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Volume2 className="w-4 h-4 text-blue-900" aria-hidden="true" />
            <span>{t.creator.playSummary}</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.nav.newAgreement}</span>
          </button>
        </div>
      </div>

      {/* 8 Real Calculated Metrics */}
      <section aria-label="Agreement and wage metrics">
        <motion.div
          variants={cardContainerVariants}
          initial="hidden"
          animate="show"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          <motion.div
            variants={cardItemVariants}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.18, ease: VAADA_EASE }}
            className="bg-white border border-slate-200 rounded-xl p-4 a11y-card"
          >
            <p className="text-xs font-medium text-slate-500">{t.metrics.totalAgreements}</p>
            <p className="font-mono-tabular text-2xl font-semibold text-slate-950 mt-1.5">
              <AnimatedNumber value={totalAgreements} />
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {activeAgreements} {t.metrics.activeAgreements.toLowerCase()}
            </p>
          </motion.div>

          <motion.div
            variants={cardItemVariants}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.18, ease: VAADA_EASE }}
            className="bg-white border border-slate-200 rounded-xl p-4 a11y-card"
          >
            <p className="text-xs font-medium text-slate-500">{t.metrics.awaitingConfirmation}</p>
            <p className="font-mono-tabular text-2xl font-semibold text-amber-700 mt-1.5">
              <AnimatedNumber value={awaitingConfirmation} />
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {confirmedAgreements} {t.metrics.confirmedAgreements.toLowerCase()}
            </p>
          </motion.div>

          <motion.div
            variants={cardItemVariants}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.18, ease: VAADA_EASE }}
            className="bg-white border border-slate-200 rounded-xl p-4 a11y-card"
          >
            <p className="text-xs font-medium text-slate-500">{t.metrics.paidWages}</p>
            <p className="font-mono-tabular text-2xl font-semibold text-emerald-700 mt-1.5">
              <AnimatedNumber value={paidWages} formatter={formatINR} />
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {upcomingCount} {t.metrics.upcomingPayments.toLowerCase()}
            </p>
          </motion.div>

          <motion.div
            variants={cardItemVariants}
            whileHover={{ y: -2 }}
            transition={{ duration: 0.18, ease: VAADA_EASE }}
            className="bg-white border border-slate-200 rounded-xl p-4 a11y-card"
          >
            <p className="text-xs font-medium text-slate-500">{t.metrics.outstandingWages}</p>
            <p
              className={`font-mono-tabular text-2xl font-semibold mt-1.5 ${
                overdueCount > 0 ? 'text-red-700' : 'text-slate-950'
              }`}
            >
              <AnimatedNumber value={outstandingWages} formatter={formatINR} />
            </p>
            <p className={`text-xs mt-1 ${overdueCount > 0 ? 'text-red-700 font-medium' : 'text-slate-500'}`}>
              {overdueCount} {t.metrics.overduePayments.toLowerCase()}
            </p>
          </motion.div>
        </motion.div>
      </section>

      {/* Main Content Split: Priority Agreements + Recent Activity */}
      {agreements.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4 a11y-card">
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-900 flex items-center justify-center mx-auto">
            <FileText className="w-6 h-6" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="font-display text-lg font-semibold text-slate-950">
              No wage agreements recorded yet
            </h2>
            <p className="text-sm text-slate-600">
              Speak or type your first work promise to create a timestamped record, or load sample scenarios to explore all features.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onCreateNew}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold transition-colors"
            >
              {t.nav.newAgreement}
            </button>
            <button
              type="button"
              onClick={onLoadDemo}
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-medium transition-colors"
            >
              {t.tryDemo}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Needs Attention / Active Agreements */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden a11y-card">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-slate-950">
                Agreements Requiring Attention
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('agreements')}
                className="text-sm font-medium text-blue-900 hover:underline whitespace-nowrap min-h-[36px] px-2"
              >
                View all ({agreements.length})
              </button>
            </div>

            {attentionList.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-600">
                All active agreements are confirmed and up to date.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {attentionList.map((ag, idx) => {
                  const expected = computeExpectedWages(ag.wageAmount, ag.workingUnits);
                  const remaining = computeRemainingBalance(ag);
                  const payStatus = computePaymentStatus(ag, today);
                  return (
                    <motion.button
                      key={ag.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.24, delay: idx * 0.04, ease: VAADA_EASE }}
                      whileHover={{ x: 3 }}
                      type="button"
                      onClick={() => onOpenAgreement(ag)}
                      className="w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4 min-h-[68px]"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                          <span className="font-mono-tabular font-medium text-slate-700">
                            {ag.agreementCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{t.categories[ag.workCategory]}</span>
                          {ag.isDemo && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-800 font-medium">Demo</span>
                            </>
                          )}
                        </div>
                        <p className="font-display font-semibold text-slate-950 truncate">
                          {ag.workerName} ↔ {ag.employerName}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              ag.status === 'confirmed_by_both'
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {ag.status === 'confirmed_by_both' ? (
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {t.statuses[ag.status]}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">
                            /
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 font-medium ${
                              payStatus === 'overdue'
                                ? 'text-red-700'
                                : payStatus === 'paid'
                                ? 'text-emerald-700'
                                : 'text-slate-700'
                            }`}
                          >
                            {payStatus === 'overdue' && (
                              <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {t.paymentStatuses[payStatus]} (Due {ag.paymentDueDate})
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right">
                          <p className="font-mono-tabular text-sm font-semibold text-slate-950">
                            {formatINR(remaining)}
                          </p>
                          <p className="font-mono-tabular text-xs text-slate-500">
                            of {formatINR(expected)}
                          </p>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-400" aria-hidden="true" />
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Activity Feed */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden a11y-card">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 className="font-display text-base font-semibold text-slate-950">
                {t.nav.activity}
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('activity')}
                className="text-sm font-medium text-blue-900 hover:underline whitespace-nowrap min-h-[36px] px-2"
              >
                Full log
              </button>
            </div>

            {recentActivities.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                Activity events will appear here as agreements are created and confirmed.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentActivities.map((act) => (
                  <li key={act.id} className="px-5 py-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-mono-tabular font-medium text-slate-700">
                        {act.agreementCode}
                      </span>
                      <span className="font-mono-tabular">
                        {new Date(act.timestamp).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                    </div>
                    <p className="text-sm text-slate-800 leading-snug">{act.summary}</p>
                  </li>
                ))}
              </ul>
            )}

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-600">Need to log a payment or reminder?</span>
              <button
                type="button"
                onClick={() => onNavigateTab('payments')}
                className="text-xs font-semibold text-blue-900 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <IndianRupee className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.nav.payments}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
