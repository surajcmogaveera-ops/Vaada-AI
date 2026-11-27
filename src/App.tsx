import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import {
  LayoutDashboard,
  FileText,
  IndianRupee,
  TrendingUp,
  Activity,
  Plus,
  ShieldCheck,
  Eye,
  Box,
  MapPin,
  Sparkles,
  LogIn,
  LogOut,
} from 'lucide-react';
import {
  ActivityEvent,
  AppSettings,
  Language,
  PaymentMethod,
  ReminderEntry,
  UserRole,
  VaadaBackupPayload,
  WageAgreement,
} from './types/vaada';
import { translations } from './i18n/translations';
import {
  buildDemoScenarios,
  DEFAULT_SETTINGS,
  exportBackupJson,
  generateAgreementCode,
  generateId,
  loadPersistedState,
  savePersistedState,
} from './utils/storage';
import { formatINR } from './utils/wageEngine';
import { WelcomeScreen } from './components/WelcomeScreen';
import { DashboardView } from './components/DashboardView';
import { AgreementCreator } from './components/AgreementCreator';
import { AgreementsListView } from './components/AgreementsListView';
import { AgreementDetailModal } from './components/AgreementDetailModal';
import { PaymentsRemindersView } from './components/PaymentsRemindersView';
import { IncomeDisputeView } from './components/IncomeDisputeView';
import { ActivitySettingsView } from './components/ActivitySettingsView';
import { Vaada3DScene } from './components/Vaada3DScene';
import { WorksiteMapView } from './components/WorksiteMapView';
import { AiStudioSuite } from './components/AiStudioSuite';
import { pageVariants } from './components/MotionPrimitives';
import { useAuth } from './context/AuthContext';
import {
  deleteAgreementFromFirestore,
  syncActivityToFirestore,
  syncAgreementToFirestore,
  syncUserProfileToFirestore,
} from './lib/firebase';

type AppTab =
  | 'dashboard'
  | 'agreements'
  | 'payments'
  | 'income'
  | 'activity'
  | 'vault3d'
  | 'map'
  | 'ai';

export default function App() {
  const [hydrated, setHydrated] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [agreements, setAgreements] = useState<WageAgreement[]>([]);
  const [activities, setActivities] = useState<ActivityEvent[]>([]);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [creatingMode, setCreatingMode] = useState(false);
  const [editingAgreement, setEditingAgreement] = useState<WageAgreement | undefined>(undefined);
  const [prefillTranscript, setPrefillTranscript] = useState<string | undefined>(undefined);
  const [selectedAgreementId, setSelectedAgreementId] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const { user, authReady, signingIn, authError, signInWithGoogle, signOutUser, getFreshToken } =
    useAuth();
  const syncedUidRef = useRef<string | null>(null);

  // Hydrate from IndexedDB / LocalStorage on mount
  useEffect(() => {
    let mounted = true;
    loadPersistedState().then((loaded) => {
      if (!mounted) return;
      setSettings(loaded.settings);
      setAgreements(loaded.agreements);
      setActivities(loaded.activities);
      setHydrated(true);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Persist changes automatically
  useEffect(() => {
    if (!hydrated) return;
    savePersistedState({ settings, agreements, activities });
  }, [hydrated, settings, agreements, activities]);

  // Apply Accessibility Mode class on root html
  useEffect(() => {
    const root = document.documentElement;
    if (settings.accessibilityMode) {
      root.classList.add('a11y-mode');
    } else {
      root.classList.remove('a11y-mode');
    }
  }, [settings.accessibilityMode]);

  // Track browser online/offline status truthfully
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Listen for Google Maps Platform quota-exceeded events
  useEffect(() => {
    const handleQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  const pushAgreementToCloud = useCallback(
    async (ag: WageAgreement) => {
      if (!user || ag.isDemo) return;
      try {
        void syncAgreementToFirestore(ag, user.uid).catch(() => {});
        const token = await getFreshToken();
        if (!token) return;
        await fetch('/api/sql/agreements', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(ag),
        });
      } catch {
        // Local persistence remains primary fallback offline
      }
    },
    [user, getFreshToken]
  );

  const pushPaymentToSql = useCallback(
    async (
      agreementId: string,
      payment: WageAgreement['payments'][number],
      isDemo?: boolean
    ) => {
      if (!user || isDemo) return;
      try {
        const token = await getFreshToken();
        if (!token) return;
        await fetch(`/api/sql/agreements/${encodeURIComponent(agreementId)}/payments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payment),
        });
      } catch {
        // Ignore offline failure silently
      }
    },
    [user, getFreshToken]
  );

  const removeAgreementFromCloud = useCallback(
    async (agreementId: string) => {
      if (!user) return;
      try {
        void deleteAgreementFromFirestore(agreementId).catch(() => {});
        const token = await getFreshToken();
        if (!token) return;
        await fetch(`/api/sql/agreements/${encodeURIComponent(agreementId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore offline failure silently
      }
    },
    [user, getFreshToken]
  );

  // Sync user profile & hydrate stored agreements from Cloud SQL upon sign-in
  useEffect(() => {
    if (!hydrated || !authReady || !user) {
      if (!user) syncedUidRef.current = null;
      return;
    }
    if (syncedUidRef.current === user.uid) return;
    syncedUidRef.current = user.uid;

    void syncUserProfileToFirestore({
      uid: user.uid,
      email: user.email || `${user.uid}@firebase.user`,
      displayName: user.displayName || 'VAADA Member',
      preferredRole: settings.role,
      preferredLanguage: settings.language,
    }).catch(() => {});

    (async () => {
      try {
        const token = await getFreshToken();
        if (!token) return;
        const res = await fetch('/api/sql/agreements', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const payload = (await res.json()) as {
          agreements?: Array<Record<string, unknown> & { payments?: Array<Record<string, unknown>> }>;
        };
        const rows = Array.isArray(payload.agreements) ? payload.agreements : [];
        if (rows.length === 0) return;

        const mapped: WageAgreement[] = rows.map((row) => ({
          id: String(row.externalId || ''),
          agreementCode: String(row.agreementCode || ''),
          workerName: String(row.workerName || ''),
          employerName: String(row.employerName || ''),
          workCategory: (row.workCategory as WageAgreement['workCategory']) || 'other',
          workDescription: String(row.workDescription || ''),
          wageAmount: Number(row.wageAmount || 0),
          wageType: (row.wageType as WageAgreement['wageType']) || 'daily',
          workingUnits: Number(row.workingUnits || 1),
          startDate: String(row.startDate || ''),
          endDate: String(row.endDate || ''),
          paymentFrequency:
            (row.paymentFrequency as WageAgreement['paymentFrequency']) || 'weekly',
          paymentDueDate: String(row.paymentDueDate || ''),
          paymentMethod: (row.paymentMethod as WageAgreement['paymentMethod']) || 'cash',
          location: typeof row.location === 'string' ? row.location : undefined,
          additionalConditions:
            typeof row.additionalConditions === 'string' ? row.additionalConditions : undefined,
          status: (row.status as WageAgreement['status']) || 'draft',
          workerConfirmedAt:
            typeof row.workerConfirmedAt === 'string' ? row.workerConfirmedAt : undefined,
          employerConfirmedAt:
            typeof row.employerConfirmedAt === 'string' ? row.employerConfirmedAt : undefined,
          modificationNote:
            typeof row.modificationNote === 'string' ? row.modificationNote : undefined,
          cancelledAt: typeof row.cancelledAt === 'string' ? row.cancelledAt : undefined,
          voiceTranscript:
            typeof row.voiceTranscript === 'string' ? row.voiceTranscript : undefined,
          createdByRole: (row.createdByRole as UserRole) || 'worker',
          payments: Array.isArray(row.payments)
            ? row.payments.map((p) => ({
                id: String(p.externalId || ''),
                amount: Number(p.amount || 0),
                date: String(p.date || ''),
                method: (p.method as PaymentMethod) || 'cash',
                notes: String(p.notes || ''),
                recordedAt: String(p.recordedAt || new Date().toISOString()),
                recordedBy: (p.recordedBy as UserRole) || 'worker',
              }))
            : [],
          reminders: [],
          createdAt: String(row.createdAt || new Date().toISOString()),
          updatedAt: String(row.updatedAt || new Date().toISOString()),
        }));

        setAgreements((prev) => {
          const existingIds = new Set(prev.map((a) => a.id));
          const fresh = mapped.filter((m) => m.id && !existingIds.has(m.id));
          return fresh.length > 0 ? [...fresh, ...prev] : prev;
        });
      } catch {
        // Fail silently and preserve local data
      }
    })();
  }, [hydrated, authReady, user, settings.role, settings.language, getFreshToken]);

  const t = translations[settings.language];
  const selectedAgreement = agreements.find((a) => a.id === selectedAgreementId) || null;

  const appendEvent = (
    agreementId: string,
    agreementCode: string,
    type: ActivityEvent['type'],
    actor: ActivityEvent['actor'],
    summary: string,
    isDemo?: boolean
  ) => {
    const ev: ActivityEvent = {
      id: generateId('act'),
      agreementId,
      agreementCode,
      type,
      actor,
      summary,
      timestamp: new Date().toISOString(),
      isDemo,
    };
    setActivities((prev) => [ev, ...prev]);
    if (user && !isDemo) {
      void syncActivityToFirestore(ev, user.uid).catch(() => {});
    }
  };

  const handleStartWorkspace = (loadDemo: boolean) => {
    if (loadDemo) {
      const demo = buildDemoScenarios();
      const nonDemoAgreements = agreements.filter((a) => !a.isDemo);
      const nonDemoActivities = activities.filter((a) => !a.isDemo);
      setAgreements([...demo.agreements, ...nonDemoAgreements]);
      setActivities([...demo.activities, ...nonDemoActivities]);
      setSettings((s) => ({ ...s, onboarded: true, demoModeActive: true }));
    } else {
      setSettings((s) => ({ ...s, onboarded: true }));
    }
  };

  const handleLoadDemo = () => {
    const demo = buildDemoScenarios();
    const nonDemoAgreements = agreements.filter((a) => !a.isDemo);
    const nonDemoActivities = activities.filter((a) => !a.isDemo);
    setAgreements([...demo.agreements, ...nonDemoAgreements]);
    setActivities([...demo.activities, ...nonDemoActivities]);
    setSettings((s) => ({ ...s, demoModeActive: true }));
  };

  const handleClearDemo = () => {
    setAgreements((prev) => prev.filter((a) => !a.isDemo));
    setActivities((prev) => prev.filter((a) => !a.isDemo));
    setSettings((s) => ({ ...s, demoModeActive: false }));
    if (selectedAgreement?.isDemo) setSelectedAgreementId(null);
  };

  const handleSaveAgreement = (
    data: Omit<
      WageAgreement,
      'id' | 'agreementCode' | 'payments' | 'reminders' | 'createdAt' | 'updatedAt'
    >,
    asDraft: boolean,
    editingId?: string
  ) => {
    const nowIso = new Date().toISOString();

    if (editingId) {
      let updatedCode = '';
      let updatedSnapshot: WageAgreement | null = null;
      setAgreements((prev) =>
        prev.map((ag) => {
          if (ag.id !== editingId) return ag;
          updatedCode = ag.agreementCode;
          updatedSnapshot = {
            ...ag,
            ...data,
            status: asDraft ? 'draft' : data.status,
            updatedAt: nowIso,
          };
          return updatedSnapshot;
        })
      );
      if (updatedSnapshot) {
        void pushAgreementToCloud(updatedSnapshot);
      }
      if (updatedCode) {
        appendEvent(
          editingId,
          updatedCode,
          'agreement_updated',
          settings.role,
          `Updated terms for ${updatedCode} (${data.workerName} ↔ ${data.employerName}).`
        );
      }
      setCreatingMode(false);
      setEditingAgreement(undefined);
      setPrefillTranscript(undefined);
      setSelectedAgreementId(editingId);
      return;
    }

    const newId = generateId('ag');
    const code = generateAgreementCode();
    const created: WageAgreement = {
      ...data,
      id: newId,
      agreementCode: code,
      payments: [],
      reminders: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setAgreements((prev) => [created, ...prev]);
    void pushAgreementToCloud(created);
    appendEvent(
      newId,
      code,
      'agreement_created',
      settings.role,
      `Created ${asDraft ? 'draft ' : ''}agreement ${code} for ${created.workerName} ↔ ${created.employerName} (${formatINR(created.wageAmount * created.workingUnits)}).`
    );

    setCreatingMode(false);
    setEditingAgreement(undefined);
    setPrefillTranscript(undefined);
    setSelectedAgreementId(newId);
  };

  const handleConfirmWorker = (id: string) => {
    const nowIso = new Date().toISOString();
    let code = '';
    let becomesBoth = false;
    let isDemo = false;
    let updatedSnapshot: WageAgreement | null = null;

    setAgreements((prev) =>
      prev.map((ag) => {
        if (ag.id !== id) return ag;
        code = ag.agreementCode;
        isDemo = Boolean(ag.isDemo);
        const both = Boolean(ag.employerConfirmedAt);
        becomesBoth = both;
        updatedSnapshot = {
          ...ag,
          workerConfirmedAt: nowIso,
          status: both ? 'confirmed_by_both' : 'confirmed_by_worker',
          updatedAt: nowIso,
        };
        return updatedSnapshot;
      })
    );

    if (updatedSnapshot) void pushAgreementToCloud(updatedSnapshot);

    if (code) {
      appendEvent(
        id,
        code,
        becomesBoth ? 'both_confirmed' : 'worker_confirmed',
        'worker',
        becomesBoth
          ? `Worker confirmed ${code} — agreement is now confirmed by both parties.`
          : `Worker confirmed ${code}. Awaiting independent employer confirmation.`,
        isDemo
      );
    }
  };

  const handleConfirmEmployer = (id: string) => {
    const nowIso = new Date().toISOString();
    let code = '';
    let becomesBoth = false;
    let isDemo = false;
    let updatedSnapshot: WageAgreement | null = null;

    setAgreements((prev) =>
      prev.map((ag) => {
        if (ag.id !== id) return ag;
        code = ag.agreementCode;
        isDemo = Boolean(ag.isDemo);
        const both = Boolean(ag.workerConfirmedAt);
        becomesBoth = both;
        updatedSnapshot = {
          ...ag,
          employerConfirmedAt: nowIso,
          status: both ? 'confirmed_by_both' : 'confirmed_by_employer',
          updatedAt: nowIso,
        };
        return updatedSnapshot;
      })
    );

    if (updatedSnapshot) void pushAgreementToCloud(updatedSnapshot);

    if (code) {
      appendEvent(
        id,
        code,
        becomesBoth ? 'both_confirmed' : 'employer_confirmed',
        'employer',
        becomesBoth
          ? `Employer confirmed ${code} — agreement is now confirmed by both parties.`
          : `Employer confirmed ${code}. Awaiting independent worker confirmation.`,
        isDemo
      );
    }
  };

  const handleRequestModification = (id: string, note: string) => {
    const nowIso = new Date().toISOString();
    let code = '';
    let updatedSnapshot: WageAgreement | null = null;
    setAgreements((prev) =>
      prev.map((ag) => {
        if (ag.id !== id) return ag;
        code = ag.agreementCode;
        updatedSnapshot = {
          ...ag,
          status: 'modification_requested',
          modificationNote: note,
          workerConfirmedAt: undefined,
          employerConfirmedAt: undefined,
          updatedAt: nowIso,
        };
        return updatedSnapshot;
      })
    );
    if (updatedSnapshot) void pushAgreementToCloud(updatedSnapshot);
    if (code) {
      appendEvent(
        id,
        code,
        'modification_requested',
        settings.role,
        `Modification requested on ${code}: "${note}". Confirmations reset pending review.`
      );
    }
  };

  const handleCancelAgreement = (id: string) => {
    const nowIso = new Date().toISOString();
    let code = '';
    let updatedSnapshot: WageAgreement | null = null;
    setAgreements((prev) =>
      prev.map((ag) => {
        if (ag.id !== id) return ag;
        code = ag.agreementCode;
        updatedSnapshot = {
          ...ag,
          status: 'cancelled',
          cancelledAt: nowIso,
          updatedAt: nowIso,
        };
        return updatedSnapshot;
      })
    );
    if (updatedSnapshot) void pushAgreementToCloud(updatedSnapshot);
    if (code) {
      appendEvent(
        id,
        code,
        'agreement_cancelled',
        settings.role,
        `Agreement ${code} was marked cancelled.`
      );
    }
  };

  const handleDeleteAgreement = (id: string) => {
    const target = agreements.find((a) => a.id === id);
    setAgreements((prev) => prev.filter((a) => a.id !== id));
    setActivities((prev) => prev.filter((a) => a.agreementId !== id));
    if (selectedAgreementId === id) setSelectedAgreementId(null);
    if (target && !target.isDemo) {
      void removeAgreementFromCloud(id);
    }
  };

  const handleRecordPayment = (
    id: string,
    amount: number,
    date: string,
    method: PaymentMethod,
    notes: string
  ) => {
    const nowIso = new Date().toISOString();
    const entryId = generateId('pay');
    let code = '';
    let isFull = false;
    let isDemo = false;
    let updatedSnapshot: WageAgreement | null = null;
    const newEntry: WageAgreement['payments'][number] = {
      id: entryId,
      amount,
      date,
      method,
      notes,
      recordedAt: nowIso,
      recordedBy: settings.role,
    };

    setAgreements((prev) =>
      prev.map((ag) => {
        if (ag.id !== id) return ag;
        code = ag.agreementCode;
        isDemo = Boolean(ag.isDemo);
        const existingPaid = ag.payments.reduce((acc, p) => acc + p.amount, 0);
        const expected = ag.wageAmount * ag.workingUnits;
        isFull = existingPaid + amount >= expected;
        updatedSnapshot = {
          ...ag,
          payments: [...ag.payments, newEntry],
          updatedAt: nowIso,
        };
        return updatedSnapshot;
      })
    );

    if (updatedSnapshot) {
      void pushAgreementToCloud(updatedSnapshot);
      void pushPaymentToSql(id, newEntry, isDemo);
    }

    if (code) {
      appendEvent(
        id,
        code,
        isFull ? 'payment_received' : 'partial_payment',
        settings.role,
        `${isFull ? 'Full' : 'Partial'} payment of ${formatINR(amount)} (${method.toUpperCase()}) recorded for ${code}.`,
        isDemo
      );
    }
  };

  const handleSaveReminder = (
    id: string,
    tone: ReminderEntry['tone'],
    lang: Language,
    message: string,
    channel: ReminderEntry['channel']
  ) => {
    const nowIso = new Date().toISOString();
    let code = '';
    let isDemo = false;

    setAgreements((prev) =>
      prev.map((ag) => {
        if (ag.id !== id) return ag;
        code = ag.agreementCode;
        isDemo = Boolean(ag.isDemo);
        return {
          ...ag,
          reminders: [
            {
              id: generateId('rem'),
              agreementId: id,
              tone,
              language: lang,
              message,
              channel,
              createdAt: nowIso,
            },
            ...ag.reminders,
          ],
          updatedAt: nowIso,
        };
      })
    );

    if (code) {
      appendEvent(
        id,
        code,
        'reminder_created',
        settings.role,
        `Reminder (${tone.replace('_', ' ')}) created for ${code} via ${channel.replace('_', ' ')}.`,
        isDemo
      );
    }
  };

  const handleSaveComplaintDraft = (
    id: string,
    workerDetails: string,
    generatedText: string
  ) => {
    const nowIso = new Date().toISOString();
    let code = '';
    let isDemo = false;

    setAgreements((prev) =>
      prev.map((ag) => {
        if (ag.id !== id) return ag;
        code = ag.agreementCode;
        isDemo = Boolean(ag.isDemo);
        return {
          ...ag,
          complaintDraft: {
            id: ag.complaintDraft?.id || generateId('cmp'),
            agreementId: id,
            workerReportedDetails: workerDetails,
            generatedText,
            updatedAt: nowIso,
          },
          updatedAt: nowIso,
        };
      })
    );

    if (code) {
      appendEvent(
        id,
        code,
        'complaint_draft_generated',
        settings.role,
        `Complaint assistance draft saved for ${code}.`,
        isDemo
      );
    }
  };

  const handleExportBackup = () => {
    const json = exportBackupJson({ settings, agreements, activities });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vaada-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (jsonText: string) => {
    const parsed = JSON.parse(jsonText) as VaadaBackupPayload;
    if (parsed.app !== 'VAADA' || !Array.isArray(parsed.agreements)) {
      throw new Error('Invalid Vaada backup');
    }
    setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings, onboarded: true });
    setAgreements(parsed.agreements);
    setActivities(Array.isArray(parsed.activities) ? parsed.activities : []);
  };

  const handleWipeAllData = () => {
    setAgreements([]);
    setActivities([]);
    setSelectedAgreementId(null);
    setSettings((s) => ({ ...s, demoModeActive: false }));
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-blue-900 mx-auto" />
          <p className="font-display font-semibold text-slate-900">Loading VAADA…</p>
        </div>
      </div>
    );
  }

  if (!settings.onboarded) {
    return (
      <MotionConfig reducedMotion="user">
        <WelcomeScreen
          language={settings.language}
          role={settings.role}
          accessibilityMode={settings.accessibilityMode}
          onChangeLanguage={(language) => setSettings((s) => ({ ...s, language }))}
          onChangeRole={(role) => setSettings((s) => ({ ...s, role }))}
          onToggleAccessibility={() =>
            setSettings((s) => ({ ...s, accessibilityMode: !s.accessibilityMode }))
          }
          onStartWorkspace={handleStartWorkspace}
        />
      </MotionConfig>
    );
  }

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'agreements', label: t.nav.agreements, icon: FileText },
    { id: 'payments', label: t.nav.payments, icon: IndianRupee },
    { id: 'income', label: t.nav.income, icon: TrendingUp },
    { id: 'vault3d', label: '3D Vault', icon: Box },
    { id: 'map', label: 'Site Map', icon: MapPin },
    { id: 'ai', label: 'AI Studio', icon: Sparkles },
    { id: 'activity', label: t.nav.activity, icon: Activity },
  ];

  return (
    <MotionConfig reducedMotion="user">
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-20 md:pb-8 relative overflow-x-clip">
      {/* Google Maps Platform Quota Exceeded Banner (Case A Demo Key Guard) */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Desktop 3-Zone Top Bar & Mobile Compact Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand wordmark only */}
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            onClick={() => {
              setCreatingMode(false);
              setEditingAgreement(undefined);
              setPrefillTranscript(undefined);
              setActiveTab('dashboard');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <ShieldCheck className="w-5 h-5 text-blue-900" aria-hidden="true" />
            <span>VAADA</span>
          </motion.button>

          {/* Zone 2: Single-line text nav links (Desktop) */}
          <nav className="hidden md:flex items-center gap-4 lg:gap-5 text-xs lg:text-sm font-medium text-slate-600 overflow-x-auto">
            {navItems.map((item) => {
              const active = !creatingMode && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCreatingMode(false);
                    setEditingAgreement(undefined);
                    setPrefillTranscript(undefined);
                    setActiveTab(item.id);
                  }}
                  className={`relative py-2 transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-blue-900 font-semibold' : 'hover:text-slate-950'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="desktopNavUnderline"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-x-0 -bottom-[1px] h-0.5 bg-blue-900 rounded-full"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => {
                setEditingAgreement(undefined);
                setPrefillTranscript(undefined);
                setCreatingMode(true);
              }}
              className="min-h-[40px] px-3.5 sm:px-4 py-2 rounded-xl bg-blue-900 hover:bg-blue-950 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>{t.nav.newAgreement}</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Secondary Workspace Context Bar (below header, unobtrusive) */}
      <div className="bg-white border-b border-slate-200 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3 text-slate-600">
            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, onboarded: false }))}
              className="hover:text-blue-900 font-medium underline-offset-2 hover:underline"
            >
              Welcome Guide
            </button>
            <span aria-hidden="true">·</span>
            <span>
              Role:{' '}
              <strong className="text-slate-900">
                {settings.role === 'worker' ? 'Worker' : 'Employer'}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {user ? (
              <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1">
                <span className="font-medium text-slate-800 max-w-[130px] truncate">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="text-slate-600 hover:text-red-700 inline-flex items-center gap-1 font-medium"
                  title="Sign out"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="px-2.5 py-1 rounded-lg border border-blue-900/30 bg-blue-50 hover:bg-blue-100 text-blue-900 font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{signingIn ? 'Signing in…' : 'Google Sign-In'}</span>
              </button>
            )}
            {authError && (
              <span className="text-red-700 text-[11px] font-medium">{authError}</span>
            )}

            <label className="sr-only" htmlFor="quick-lang">
              Language
            </label>
            <select
              id="quick-lang"
              value={settings.language}
              onChange={(e) =>
                setSettings((s) => ({ ...s, language: e.target.value as Language }))
              }
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="kn">ಕನ್ನಡ</option>
            </select>

            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({ ...s, accessibilityMode: !s.accessibilityMode }))
              }
              className={`px-2.5 py-1 rounded-lg border text-xs font-medium inline-flex items-center gap-1 ${
                settings.accessibilityMode
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">High Contrast</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <AnimatePresence mode="wait">
          {creatingMode ? (
            <motion.div
              key="creator"
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <AgreementCreator
                language={settings.language}
                role={settings.role}
                initialAgreement={editingAgreement}
                initialTranscript={prefillTranscript}
                onSaveAgreement={handleSaveAgreement}
                onCancel={() => {
                  setCreatingMode(false);
                  setEditingAgreement(undefined);
                  setPrefillTranscript(undefined);
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              key={activeTab}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              {activeTab === 'dashboard' && (
                <DashboardView
                  agreements={agreements}
                  activities={activities}
                  language={settings.language}
                  role={settings.role}
                  demoModeActive={settings.demoModeActive}
                  onCreateNew={() => {
                    setEditingAgreement(undefined);
                    setPrefillTranscript(undefined);
                    setCreatingMode(true);
                  }}
                  onOpenAgreement={(ag) => setSelectedAgreementId(ag.id)}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                  onClearDemo={handleClearDemo}
                  onLoadDemo={handleLoadDemo}
                />
              )}

              {activeTab === 'agreements' && (
                <AgreementsListView
                  agreements={agreements}
                  language={settings.language}
                  onOpenAgreement={(ag) => setSelectedAgreementId(ag.id)}
                  onCreateNew={() => {
                    setEditingAgreement(undefined);
                    setPrefillTranscript(undefined);
                    setCreatingMode(true);
                  }}
                />
              )}

              {activeTab === 'payments' && (
                <PaymentsRemindersView
                  agreements={agreements}
                  language={settings.language}
                  onOpenAgreement={(ag) => setSelectedAgreementId(ag.id)}
                  onRecordPayment={handleRecordPayment}
                  onSaveReminder={handleSaveReminder}
                />
              )}

              {activeTab === 'income' && (
                <IncomeDisputeView
                  agreements={agreements}
                  language={settings.language}
                  onOpenAgreement={(ag) => setSelectedAgreementId(ag.id)}
                />
              )}

              {activeTab === 'vault3d' && (
                <Vaada3DScene
                  agreements={agreements}
                  language={settings.language}
                  onSelectAgreement={(ag) => setSelectedAgreementId(ag.id)}
                />
              )}

              {activeTab === 'map' && (
                <WorksiteMapView
                  agreements={agreements}
                  language={settings.language}
                  onOpenAgreement={(ag) => setSelectedAgreementId(ag.id)}
                />
              )}

              {activeTab === 'ai' && (
                <AiStudioSuite
                  language={settings.language}
                  role={settings.role}
                  agreements={agreements}
                  onPrefillAgreementFromTranscript={(transcriptText) => {
                    setEditingAgreement(undefined);
                    setPrefillTranscript(transcriptText);
                    setCreatingMode(true);
                  }}
                />
              )}

              {activeTab === 'activity' && (
                <ActivitySettingsView
                  activities={activities}
                  settings={settings}
                  isOnline={isOnline}
                  onChangeLanguage={(language: Language) =>
                    setSettings((s) => ({ ...s, language }))
                  }
                  onChangeRole={(role: UserRole) => setSettings((s) => ({ ...s, role }))}
                  onToggleAccessibility={() =>
                    setSettings((s) => ({ ...s, accessibilityMode: !s.accessibilityMode }))
                  }
                  onExportBackup={handleExportBackup}
                  onImportBackup={handleImportBackup}
                  onLoadDemo={handleLoadDemo}
                  onClearDemo={handleClearDemo}
                  onWipeAllData={handleWipeAllData}
                />
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Fixed Bottom Thumb-Zone Tab Bar (<= 15% mobile viewport height) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe no-print"
      >
        <div className="flex items-center overflow-x-auto h-16 px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = !creatingMode && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCreatingMode(false);
                  setEditingAgreement(undefined);
                  setPrefillTranscript(undefined);
                  setActiveTab(item.id);
                }}
                className={`relative h-full min-w-[68px] flex-1 shrink-0 flex flex-col items-center justify-center gap-1 px-1.5 ${
                  active ? 'text-blue-900 font-semibold' : 'text-slate-500'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobileNavIndicator"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute top-0 inset-x-3 h-0.5 bg-blue-900 rounded-b-full"
                  />
                )}
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="text-[10px] leading-none truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Digital Agreement & Dual Confirmation Modal */}
      <AnimatePresence>
        {selectedAgreement && (
          <AgreementDetailModal
            agreement={selectedAgreement}
            activities={activities}
            language={settings.language}
            role={settings.role}
            onClose={() => setSelectedAgreementId(null)}
            onConfirmWorker={handleConfirmWorker}
            onConfirmEmployer={handleConfirmEmployer}
            onRequestModification={handleRequestModification}
            onCancelAgreement={handleCancelAgreement}
            onEditAgreement={(ag) => {
              setSelectedAgreementId(null);
              setEditingAgreement(ag);
              setCreatingMode(true);
            }}
            onDeleteAgreement={handleDeleteAgreement}
            onRecordPayment={handleRecordPayment}
            onSaveReminder={handleSaveReminder}
            onSaveComplaintDraft={handleSaveComplaintDraft}
          />
        )}
      </AnimatePresence>
    </div>
    </MotionConfig>
  );
}
