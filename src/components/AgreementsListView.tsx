import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  Plus,
  ChevronRight,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import {
  AgreementStatus,
  ComputedPaymentStatus,
  Language,
  WageAgreement,
} from '../types/vaada';
import { translations } from '../i18n/translations';
import {
  computeExpectedWages,
  computePaymentStatus,
  computeRemainingBalance,
  formatINR,
  getTodayISO,
} from '../utils/wageEngine';
import { VAADA_EASE } from './MotionPrimitives';

interface AgreementsListViewProps {
  agreements: WageAgreement[];
  language: Language;
  onOpenAgreement: (agreement: WageAgreement) => void;
  onCreateNew: () => void;
}

export const AgreementsListView: React.FC<AgreementsListViewProps> = ({
  agreements,
  language,
  onOpenAgreement,
  onCreateNew,
}) => {
  const t = translations[language];
  const today = getTodayISO();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AgreementStatus | 'awaiting'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | ComputedPaymentStatus>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'due_soon' | 'highest_wage' | 'outstanding'>(
    'newest'
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = agreements.filter((ag) => {
      if (q) {
        const hay = `${ag.agreementCode} ${ag.workerName} ${ag.employerName} ${ag.workDescription} ${ag.location || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === 'awaiting') {
        if (ag.status === 'confirmed_by_both' || ag.status === 'cancelled') return false;
      } else if (statusFilter !== 'all') {
        if (ag.status !== statusFilter) return false;
      }
      if (paymentFilter !== 'all') {
        if (computePaymentStatus(ag, today) !== paymentFilter) return false;
      }
      if (dateFrom && ag.startDate < dateFrom) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'due_soon') {
        return a.paymentDueDate.localeCompare(b.paymentDueDate);
      }
      if (sortBy === 'highest_wage') {
        return (
          computeExpectedWages(b.wageAmount, b.workingUnits) -
          computeExpectedWages(a.wageAmount, a.workingUnits)
        );
      }
      if (sortBy === 'outstanding') {
        return computeRemainingBalance(b) - computeRemainingBalance(a);
      }
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [agreements, query, statusFilter, paymentFilter, dateFrom, sortBy, today]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
            {t.nav.agreements}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Search, filter, and inspect every wage record and confirmation timestamp.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{t.nav.newAgreement}</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 a11y-card">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2 relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ID, worker, employer, location…"
              className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | AgreementStatus | 'awaiting')
            }
            aria-label="Filter by confirmation status"
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
          >
            <option value="all">All Confirmation States</option>
            <option value="awaiting">Awaiting Dual Confirmation</option>
            <option value="confirmed_by_both">{t.statuses.confirmed_by_both}</option>
            <option value="modification_requested">{t.statuses.modification_requested}</option>
            <option value="draft">{t.statuses.draft}</option>
            <option value="cancelled">{t.statuses.cancelled}</option>
          </select>

          <select
            value={paymentFilter}
            onChange={(e) =>
              setPaymentFilter(e.target.value as 'all' | ComputedPaymentStatus)
            }
            aria-label="Filter by payment status"
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
          >
            <option value="all">All Payment States</option>
            <option value="upcoming">{t.paymentStatuses.upcoming}</option>
            <option value="due">{t.paymentStatuses.due}</option>
            <option value="overdue">{t.paymentStatuses.overdue}</option>
            <option value="partially_paid">{t.paymentStatuses.partially_paid}</option>
            <option value="paid">{t.paymentStatuses.paid}</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(
                e.target.value as 'newest' | 'due_soon' | 'highest_wage' | 'outstanding'
              )
            }
            aria-label="Sort agreements"
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-900"
          >
            <option value="newest">Sort: Newest First</option>
            <option value="due_soon">Sort: Due Date</option>
            <option value="outstanding">Sort: Highest Balance</option>
            <option value="highest_wage">Sort: Highest Total</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <label htmlFor="ag-date-from">Start date from:</label>
            <input
              id="ag-date-from"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="min-h-[36px] rounded-lg border border-slate-300 px-2.5 text-xs font-mono-tabular"
            />
            {dateFrom && (
              <button
                type="button"
                onClick={() => setDateFrom('')}
                className="text-blue-900 hover:underline font-medium"
              >
                Reset
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 font-mono-tabular">
            Showing {filtered.length} of {agreements.length} agreements
          </p>
        </div>
      </div>

      {/* Results List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3 a11y-card">
          <FileText className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="font-display font-semibold text-slate-900">No matching agreements</p>
          <p className="text-sm text-slate-600">
            Adjust your search or filters, or create a new wage agreement.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-hidden a11y-card">
          {filtered.map((ag, idx) => {
            const expected = computeExpectedWages(ag.wageAmount, ag.workingUnits);
            const remaining = computeRemainingBalance(ag);
            const payStatus = computePaymentStatus(ag, today);
            return (
              <motion.button
                key={ag.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: Math.min(idx * 0.035, 0.25), ease: VAADA_EASE }}
                whileHover={{ x: 3 }}
                type="button"
                onClick={() => onOpenAgreement(ag)}
                className="w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 min-h-[72px]"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                    <span className="font-mono-tabular font-semibold text-slate-800">
                      {ag.agreementCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{t.categories[ag.workCategory]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      {ag.startDate} → {ag.endDate}
                    </span>
                    {ag.isDemo && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-800 font-medium">Demo</span>
                      </>
                    )}
                  </div>

                  <p className="font-display text-base font-semibold text-slate-950 truncate">
                    {ag.workerName} ↔ {ag.employerName}
                  </p>
                  <p className="text-xs text-slate-600 truncate">{ag.workDescription}</p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs pt-0.5">
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        ag.status === 'confirmed_by_both'
                          ? 'text-emerald-700'
                          : ag.status === 'cancelled'
                          ? 'text-slate-500'
                          : 'text-amber-700'
                      }`}
                    >
                      {ag.status === 'confirmed_by_both' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <Clock className="w-3.5 h-3.5" />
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
                      {payStatus === 'overdue' && <AlertTriangle className="w-3.5 h-3.5" />}
                      {t.paymentStatuses[payStatus]}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                  <div className="sm:text-right">
                    <p className="font-mono-tabular text-base font-semibold text-slate-950">
                      {formatINR(expected)}
                    </p>
                    <p className="font-mono-tabular text-xs text-slate-500">
                      Balance: {formatINR(remaining)}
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
  );
};
