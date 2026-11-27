import {
  ActivityEvent,
  AppSettings,
  VaadaBackupPayload,
  WageAgreement,
} from '../types/vaada';
import { addDaysISO, computeExpectedWages, computePaidAmount, getTodayISO } from './wageEngine';

const DB_NAME = 'vaada_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'vaada_state';
const LS_FALLBACK_KEY = 'vaada_local_state_v1';

export interface VaadaPersistedState {
  settings: AppSettings;
  agreements: WageAgreement[];
  activities: ActivityEvent[];
}

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'en',
  role: 'worker',
  accessibilityMode: false,
  onboarded: false,
  demoModeActive: false,
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export async function loadPersistedState(): Promise<VaadaPersistedState> {
  try {
    const db = await openDB();
    const result = await new Promise<VaadaPersistedState | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get('root');
      req.onsuccess = () => resolve(req.result as VaadaPersistedState | undefined);
      req.onerror = () => reject(req.error);
    });
    if (result && result.settings) {
      return result;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as VaadaPersistedState;
      if (parsed && parsed.settings) return parsed;
    }
  } catch {
    // Ignore parse error
  }

  return {
    settings: DEFAULT_SETTINGS,
    agreements: [],
    activities: [],
  };
}

export async function savePersistedState(state: VaadaPersistedState): Promise<void> {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }

  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, 'root');
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // LocalStorage already saved above
  }
}

export function generateAgreementCode(): string {
  const year = new Date().getFullYear();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `VDA-${year}-${num}`;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Innovation I — Realistic Demo Mode Scenarios (clearly flagged isDemo: true)
 */
export function buildDemoScenarios(): {
  agreements: WageAgreement[];
  activities: ActivityEvent[];
} {
  const today = getTodayISO();
  const nowIso = new Date().toISOString();

  const ag1: WageAgreement = {
    id: 'demo_ag_1',
    agreementCode: 'VDA-2026-1041',
    workerName: 'Ramesh Kumar',
    employerName: 'Suresh Builders',
    workCategory: 'construction',
    workDescription: 'Plastering & brick masonry support at Indiranagar site',
    wageAmount: 750,
    wageType: 'daily',
    workingUnits: 6,
    startDate: addDaysISO(today, 1),
    endDate: addDaysISO(today, 6),
    paymentFrequency: 'weekly',
    paymentDueDate: addDaysISO(today, 7),
    paymentMethod: 'upi',
    location: 'Indiranagar 2nd Stage, Bengaluru',
    additionalConditions: 'Lunch break 1 hour; safety helmet provided on site.',
    status: 'confirmed_by_worker',
    workerConfirmedAt: addDaysISO(today, -1) + 'T10:15:00.000Z',
    payments: [],
    reminders: [],
    createdAt: addDaysISO(today, -1) + 'T09:45:00.000Z',
    updatedAt: nowIso,
    createdByRole: 'worker',
    isDemo: true,
  };

  const ag2: WageAgreement = {
    id: 'demo_ag_2',
    agreementCode: 'VDA-2026-1038',
    workerName: 'Lakshmi Devi',
    employerName: 'Ananya Rao',
    workCategory: 'domestic',
    workDescription: 'Morning cooking and household upkeep',
    wageAmount: 500,
    wageType: 'daily',
    workingUnits: 12,
    startDate: addDaysISO(today, -12),
    endDate: addDaysISO(today, -1),
    paymentFrequency: 'weekly',
    paymentDueDate: today,
    paymentMethod: 'upi',
    location: 'Jayanagar 4th Block',
    status: 'confirmed_by_both',
    workerConfirmedAt: addDaysISO(today, -13) + 'T08:00:00.000Z',
    employerConfirmedAt: addDaysISO(today, -13) + 'T08:30:00.000Z',
    workCompletedAt: addDaysISO(today, -1) + 'T18:00:00.000Z',
    payments: [
      {
        id: 'demo_pay_2a',
        amount: 3000,
        date: addDaysISO(today, -6),
        method: 'upi',
        notes: 'Week 1 settlement via UPI',
        recordedAt: addDaysISO(today, -6) + 'T19:00:00.000Z',
        recordedBy: 'employer',
      },
    ],
    reminders: [],
    createdAt: addDaysISO(today, -13) + 'T07:50:00.000Z',
    updatedAt: nowIso,
    createdByRole: 'employer',
    isDemo: true,
  };

  const ag3: WageAgreement = {
    id: 'demo_ag_3',
    agreementCode: 'VDA-2026-1024',
    workerName: 'Manjunath Gowda',
    employerName: 'Kaveri Logistics',
    workCategory: 'driver',
    workDescription: 'Tempo goods transport — Peenya to Whitefield corridor',
    wageAmount: 900,
    wageType: 'daily',
    workingUnits: 5,
    startDate: addDaysISO(today, -10),
    endDate: addDaysISO(today, -6),
    paymentFrequency: 'upon_completion',
    paymentDueDate: addDaysISO(today, -4),
    paymentMethod: 'bank_transfer',
    location: 'Peenya Industrial Area',
    status: 'confirmed_by_both',
    workerConfirmedAt: addDaysISO(today, -11) + 'T09:00:00.000Z',
    employerConfirmedAt: addDaysISO(today, -11) + 'T11:20:00.000Z',
    workCompletedAt: addDaysISO(today, -6) + 'T20:00:00.000Z',
    payments: [
      {
        id: 'demo_pay_3a',
        amount: 1500,
        date: addDaysISO(today, -5),
        method: 'cash',
        notes: 'Fuel & advance cash paid',
        recordedAt: addDaysISO(today, -5) + 'T14:00:00.000Z',
        recordedBy: 'employer',
      },
    ],
    reminders: [
      {
        id: 'demo_rem_3a',
        agreementId: 'demo_ag_3',
        tone: 'overdue',
        language: 'en',
        message:
          'Hello Kaveri Logistics, payment of ₹3,000 for Manjunath Gowda under Agreement VDA-2026-1024 was due 4 days ago. Kindly settle the remaining balance.',
        channel: 'simulated_whatsapp',
        createdAt: addDaysISO(today, -2) + 'T10:00:00.000Z',
      },
    ],
    createdAt: addDaysISO(today, -11) + 'T08:40:00.000Z',
    updatedAt: nowIso,
    createdByRole: 'worker',
    isDemo: true,
  };

  const ag4: WageAgreement = {
    id: 'demo_ag_4',
    agreementCode: 'VDA-2026-1012',
    workerName: 'Imran Pasha',
    employerName: 'Mehta Interiors',
    workCategory: 'painting',
    workDescription: 'Exterior primer and 2-coat emulsion painting',
    wageAmount: 800,
    wageType: 'daily',
    workingUnits: 4,
    startDate: addDaysISO(today, -18),
    endDate: addDaysISO(today, -15),
    paymentFrequency: 'upon_completion',
    paymentDueDate: addDaysISO(today, -14),
    paymentMethod: 'upi',
    location: 'HSR Layout Sector 2',
    status: 'confirmed_by_both',
    workerConfirmedAt: addDaysISO(today, -19) + 'T09:10:00.000Z',
    employerConfirmedAt: addDaysISO(today, -19) + 'T09:45:00.000Z',
    workCompletedAt: addDaysISO(today, -15) + 'T18:30:00.000Z',
    payments: [
      {
        id: 'demo_pay_4a',
        amount: 3200,
        date: addDaysISO(today, -14),
        method: 'upi',
        notes: 'Full payment received via PhonePe',
        recordedAt: addDaysISO(today, -14) + 'T19:15:00.000Z',
        recordedBy: 'employer',
      },
    ],
    reminders: [],
    createdAt: addDaysISO(today, -19) + 'T09:00:00.000Z',
    updatedAt: nowIso,
    createdByRole: 'worker',
    isDemo: true,
  };

  const activities: ActivityEvent[] = [
    {
      id: 'demo_act_1',
      agreementId: ag1.id,
      agreementCode: ag1.agreementCode,
      type: 'worker_confirmed',
      actor: 'worker',
      summary: 'Ramesh Kumar confirmed terms for VDA-2026-1041 (₹4,500). Awaiting employer confirmation.',
      timestamp: ag1.workerConfirmedAt!,
      isDemo: true,
    },
    {
      id: 'demo_act_2',
      agreementId: ag2.id,
      agreementCode: ag2.agreementCode,
      type: 'partial_payment',
      actor: 'employer',
      summary: 'Partial payment of ₹3,000 recorded for VDA-2026-1038 (Lakshmi Devi). ₹3,000 due today.',
      timestamp: ag2.payments[0].recordedAt,
      isDemo: true,
    },
    {
      id: 'demo_act_3',
      agreementId: ag3.id,
      agreementCode: ag3.agreementCode,
      type: 'reminder_created',
      actor: 'worker',
      summary: 'Simulated overdue reminder prepared for VDA-2026-1024 (₹3,000 outstanding).',
      timestamp: ag3.reminders[0].createdAt,
      isDemo: true,
    },
    {
      id: 'demo_act_4',
      agreementId: ag4.id,
      agreementCode: ag4.agreementCode,
      type: 'payment_received',
      actor: 'employer',
      summary: 'Full wage payment of ₹3,200 completed for VDA-2026-1012 (Imran Pasha).',
      timestamp: ag4.payments[0].recordedAt,
      isDemo: true,
    },
  ];

  return { agreements: [ag1, ag2, ag3, ag4], activities };
}

export function exportBackupJson(state: VaadaPersistedState): string {
  const payload: VaadaBackupPayload = {
    app: 'VAADA',
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    settings: state.settings,
    agreements: state.agreements,
    activities: state.activities,
  };
  return JSON.stringify(payload, null, 2);
}

export function exportIncomeCsv(agreements: WageAgreement[]): string {
  const headers = [
    'Agreement ID',
    'Worker',
    'Employer',
    'Category',
    'Wage Rate (INR)',
    'Rate Type',
    'Units',
    'Expected Total (INR)',
    'Paid (INR)',
    'Outstanding (INR)',
    'Start Date',
    'End Date',
    'Payment Due Date',
    'Status',
    'Demo Record',
  ];

  const escapeCsv = (val: string | number | boolean | undefined) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = agreements.map((ag) => {
    const expected = computeExpectedWages(ag.wageAmount, ag.workingUnits);
    const paid = computePaidAmount(ag);
    const outstanding = Math.max(0, expected - paid);
    return [
      ag.agreementCode,
      ag.workerName,
      ag.employerName,
      ag.workCategory,
      ag.wageAmount,
      ag.wageType,
      ag.workingUnits,
      expected,
      paid,
      outstanding,
      ag.startDate,
      ag.endDate,
      ag.paymentDueDate,
      ag.status,
      ag.isDemo ? 'Yes' : 'No',
    ]
      .map(escapeCsv)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
