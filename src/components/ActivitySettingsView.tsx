import React, { useRef, useState } from 'react';
import {
  Download,
  Upload,
  Trash2,
  ShieldCheck,
  Wifi,
  WifiOff,
  Eye,
  Database,
} from 'lucide-react';
import { ActivityEvent, AppSettings, Language, UserRole } from '../types/vaada';
import { translations } from '../i18n/translations';

interface ActivitySettingsViewProps {
  activities: ActivityEvent[];
  settings: AppSettings;
  isOnline: boolean;
  onChangeLanguage: (lang: Language) => void;
  onChangeRole: (role: UserRole) => void;
  onToggleAccessibility: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => Promise<void>;
  onLoadDemo: () => void;
  onClearDemo: () => void;
  onWipeAllData: () => void;
}

export const ActivitySettingsView: React.FC<ActivitySettingsViewProps> = ({
  activities,
  settings,
  isOnline,
  onChangeLanguage,
  onChangeRole,
  onToggleAccessibility,
  onExportBackup,
  onImportBackup,
  onLoadDemo,
  onClearDemo,
  onWipeAllData,
}) => {
  const t = translations[settings.language];
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [filterType, setFilterType] = useState<'all' | 'confirm' | 'payment' | 'other'>('all');
  const [confirmWipe, setConfirmWipe] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const sorted = [...activities]
    .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))
    .filter((a) => {
      if (filterType === 'confirm') return a.type.includes('confirm');
      if (filterType === 'payment') return a.type.includes('payment');
      if (filterType === 'other') return !a.type.includes('confirm') && !a.type.includes('payment');
      return true;
    });

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await onImportBackup(text);
      setStatusMsg('Backup restored successfully.');
    } catch {
      setStatusMsg('Invalid backup file. Please choose a valid Vaada JSON backup.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-950">
          {t.nav.activity} & Device Storage
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Chronological event history, offline backup/recovery, language, accessibility, and privacy controls.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Activity Feed */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden a11y-card">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-slate-950">
              Event Timeline ({sorted.length})
            </h2>

            <div className="inline-flex p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'confirm', label: 'Confirmations' },
                  { id: 'payment', label: 'Payments' },
                  { id: 'other', label: 'Other' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterType(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                    filterType === tab.id ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {sorted.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No activity events recorded yet.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {sorted.map((ev) => (
                <li key={ev.id} className="px-5 py-3.5 space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono-tabular font-semibold text-slate-700">
                      {ev.agreementCode} · {ev.type.replace(/_/g, ' ')}
                    </span>
                    <span className="font-mono-tabular">
                      {new Date(ev.timestamp).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-sm text-slate-800">{ev.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right: Preferences, Offline Storage & Privacy */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 a11y-card">
            <h2 className="font-display text-base font-semibold text-slate-950">
              Preferences & Accessibility
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Language
                </label>
                <select
                  value={settings.language}
                  onChange={(e) => onChangeLanguage(e.target.value as Language)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="en">English</option>
                  <option value="hi">हिन्दी</option>
                  <option value="kn">ಕನ್ನಡ</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Active Role
                </label>
                <select
                  value={settings.role}
                  onChange={(e) => onChangeRole(e.target.value as UserRole)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="worker">Worker</option>
                  <option value="employer">Employer</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleAccessibility}
              className={`w-full min-h-[44px] px-4 py-2 rounded-xl border text-sm font-medium flex items-center justify-between ${
                settings.accessibilityMode
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Eye className="w-4 h-4" />
                <span>{t.accessibilityLabel}</span>
              </span>
              <span className="text-xs font-semibold">
                {settings.accessibilityMode ? 'ON' : 'OFF'}
              </span>
            </button>
          </div>

          {/* Offline Storage & Backup */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 a11y-card">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-semibold text-slate-950 flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-900" />
                <span>Offline Storage & Backup</span>
              </h2>
              <span className="text-xs font-medium inline-flex items-center gap-1 text-slate-600">
                {isOnline ? (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-amber-700" />
                    <span>Offline</span>
                  </>
                )}
              </span>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Records are saved locally on this device using browser IndexedDB (with LocalStorage fallback). Vaada does not send data to any cloud server. Export a JSON backup regularly to keep a copy safe.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExportBackup}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>{t.actions.exportBackup}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                <span>{t.actions.importBackup}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            {statusMsg && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                {statusMsg}
              </p>
            )}

            <div className="pt-3 border-t border-slate-200 flex flex-wrap gap-2">
              {settings.demoModeActive ? (
                <button
                  type="button"
                  onClick={onClearDemo}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-semibold"
                >
                  {t.clearDemoBtn}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLoadDemo}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 hover:bg-slate-100 text-xs font-semibold"
                >
                  Load Demo Scenarios
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmWipe(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Reset All Local Data</span>
              </button>
            </div>

            {confirmWipe && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3 space-y-2">
                <p className="text-xs text-red-900 font-medium">
                  Delete all agreements, payments, and activity logs from this device?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmWipe(false)}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onWipeAllData();
                      setConfirmWipe(false);
                      setStatusMsg('All local records cleared.');
                    }}
                    className="min-h-[36px] px-3 rounded-lg bg-red-700 text-white text-xs font-semibold"
                  >
                    Yes, Clear Everything
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Privacy & Limitations */}
          <div className="bg-slate-100 border border-slate-200 rounded-xl p-4 space-y-1.5 text-xs text-slate-700">
            <p className="font-semibold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-blue-900" />
              <span>Privacy & Legal Boundaries</span>
            </p>
            <p>
              Vaada collects minimal names and work terms only. Clearing browser site data removes local records unless you download a JSON backup. Vaada records help organize proof and do not automatically establish legal validity or identity verification.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
