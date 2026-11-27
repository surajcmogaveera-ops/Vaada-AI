import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Download, FileWarning, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Language, WageAgreement } from '../types/vaada';
import { translations } from '../i18n/translations';
import {
  computeExpectedWages,
  computePaidAmount,
  computePaymentStatus,
  computeRemainingBalance,
  formatINR,
  getTodayISO,
} from '../utils/wageEngine';
import { exportIncomeCsv } from '../utils/storage';
import { AnimatedNumber, VAADA_EASE } from './MotionPrimitives';

interface IncomeDisputeViewProps {
  agreements: WageAgreement[];
  language: Language;
  onOpenAgreement: (agreement: WageAgreement) => void;
}

export const IncomeDisputeView: React.FC<IncomeDisputeViewProps> = ({
  agreements,
  language,
  onOpenAgreement,
}) => {
  const t = translations[language];
  const today = getTodayISO();

  const nonCancelled = useMemo(
    () => agreements.filter((a) => a.status !== 'cancelled'),
    [agreements]
  );

  const summary = useMemo(() => {
    let recordedWages = 0;
    let received = 0;
    let pending = 0;
    const monthlyMap = new Map<string, { expected: number; paid: number }>();

    for (const ag of nonCancelled) {
      const exp = computeExpectedWages(ag.wageAmount, ag.workingUnits);
      const pd = computePaidAmount(ag);
      recordedWages += exp;
      received += pd;
      pending += Math.max(0, exp - pd);

      const monthKey = (ag.startDate || ag.createdAt).slice(0, 7);
      const curr = monthlyMap.get(monthKey) || { expected: 0, paid: 0 };
      monthlyMap.set(monthKey, {
        expected: curr.expected + exp,
        paid: curr.paid + pd,
      });
    }

    const monthly = Array.from(monthlyMap.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, vals]) => ({ month, ...vals }));

    return { recordedWages, received, pending, monthly };
  }, [nonCancelled]);

  const overdueAgreements = useMemo(
    () => nonCancelled.filter((ag) => computePaymentStatus(ag, today) === 'overdue'),
    [nonCancelled, today]
  );

  const handleDownloadCsv = () => {
    const csv = exportIncomeCsv(agreements);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaada-income-record-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
            {t.nav.income} & Dispute Assistance
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Factual work history, monthly wage totals, downloadable statements, and overdue dispute packs.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={agreements.length === 0}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 disabled:opacity-40 text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>{t.actions.downloadCsv}</span>
        </button>
      </div>

      {/* Income Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.18, ease: VAADA_EASE }}
          className="bg-white border border-slate-200 rounded-xl p-5 a11y-card"
        >
          <p className="text-xs text-slate-500">Total Recorded Wages</p>
          <p className="font-mono-tabular text-2xl font-bold text-slate-950 mt-1">
            <AnimatedNumber value={summary.recordedWages} formatter={formatINR} />
          </p>
        </motion.div>
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.18, ease: VAADA_EASE }}
          className="bg-white border border-slate-200 rounded-xl p-5 a11y-card"
        >
          <p className="text-xs text-slate-500">Payments Received</p>
          <p className="font-mono-tabular text-2xl font-bold text-emerald-700 mt-1">
            <AnimatedNumber value={summary.received} formatter={formatINR} />
          </p>
        </motion.div>
        <motion.div
          whileHover={{ y: -2 }}
          transition={{ duration: 0.18, ease: VAADA_EASE }}
          className="bg-white border border-slate-200 rounded-xl p-5 a11y-card"
        >
          <p className="text-xs text-slate-500">Pending Wages</p>
          <p className="font-mono-tabular text-2xl font-bold text-amber-700 mt-1">
            <AnimatedNumber value={summary.pending} formatter={formatINR} />
          </p>
        </motion.div>
      </div>

      {/* Monthly Breakdown */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 a11y-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-slate-950">
            Monthly Wage Summary
          </h2>
          <p className="text-xs text-slate-500">
            Self-recorded work ledger (not a formal credit or bank statement)
          </p>
        </div>

        {summary.monthly.length === 0 ? (
          <p className="text-sm text-slate-500 py-4 text-center">
            Monthly totals will appear once agreements are recorded.
          </p>
        ) : (
          <div className="space-y-3">
            {summary.monthly.map((m) => {
              const pct = m.expected > 0 ? Math.min(100, Math.round((m.paid / m.expected) * 100)) : 0;
              return (
                <div key={m.month} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-tabular font-semibold text-slate-800">
                      {m.month}
                    </span>
                    <span className="font-mono-tabular text-slate-600">
                      {formatINR(m.paid)} received / {formatINR(m.expected)} agreed ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.55, ease: VAADA_EASE }}
                      className="h-full bg-blue-900 rounded-full origin-left"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Overdue Dispute Assistance Hub */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden a11y-card">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-950">
              Overdue Wage Dispute Assistance
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Prepare an organized, factual complaint assistance draft and printable Dispute Pack.
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-red-700">
            {overdueAgreements.length} overdue
          </span>
        </div>

        {overdueAgreements.length === 0 ? (
          <div className="p-6 flex items-center gap-3 text-sm text-emerald-800">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
            <span>No overdue agreements right now.</span>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {overdueAgreements.map((ag) => (
              <div
                key={ag.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-red-700 font-medium">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span className="font-mono-tabular">{ag.agreementCode}</span>
                    <span>· Due {ag.paymentDueDate}</span>
                  </div>
                  <p className="font-display font-semibold text-slate-950">
                    {ag.workerName} ↔ {ag.employerName}
                  </p>
                  <p className="font-mono-tabular text-xs text-slate-600">
                    Outstanding Balance: {formatINR(computeRemainingBalance(ag))}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenAgreement(ag)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 text-red-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
                >
                  <FileWarning className="w-4 h-4" />
                  <span>Open Dispute Pack</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
