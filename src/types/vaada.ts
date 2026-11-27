export type Language = 'en' | 'hi' | 'kn';

export type UserRole = 'worker' | 'employer';

export type WorkCategory =
  | 'construction'
  | 'domestic'
  | 'driver'
  | 'agriculture'
  | 'painting'
  | 'plumbing_electrical'
  | 'delivery'
  | 'other';

export type WageType = 'daily' | 'hourly';

export type PaymentFrequency = 'daily' | 'weekly' | 'upon_completion' | 'monthly';

export type PaymentMethod = 'cash' | 'upi' | 'bank_transfer';

export type AgreementStatus =
  | 'draft'
  | 'pending_worker'
  | 'pending_employer'
  | 'confirmed_by_worker'
  | 'confirmed_by_employer'
  | 'confirmed_by_both'
  | 'modification_requested'
  | 'cancelled';

export type ComputedPaymentStatus =
  | 'upcoming'
  | 'due'
  | 'overdue'
  | 'partially_paid'
  | 'paid';

export type WageProtectionStatus =
  | 'awaiting_confirmation'
  | 'confirmed'
  | 'payment_upcoming'
  | 'payment_overdue'
  | 'partial_payment'
  | 'payment_completed';

export interface PaymentEntry {
  id: string;
  amount: number;
  date: string; // YYYY-MM-DD
  method: PaymentMethod;
  notes: string;
  recordedAt: string; // ISO
  recordedBy: UserRole;
}

export interface ReminderEntry {
  id: string;
  agreementId: string;
  tone: 'friendly' | 'due_today' | 'overdue' | 'follow_up';
  language: Language;
  message: string;
  channel: 'simulated_whatsapp' | 'simulated_sms' | 'copied' | 'voice_played';
  createdAt: string; // ISO
}

export interface ActivityEvent {
  id: string;
  agreementId: string;
  agreementCode: string;
  type:
    | 'agreement_created'
    | 'worker_confirmed'
    | 'employer_confirmed'
    | 'both_confirmed'
    | 'modification_requested'
    | 'agreement_cancelled'
    | 'agreement_updated'
    | 'payment_received'
    | 'partial_payment'
    | 'reminder_created'
    | 'complaint_draft_generated';
  actor: UserRole | 'system';
  summary: string;
  timestamp: string; // ISO
  isDemo?: boolean;
}

export interface ComplaintDraft {
  id: string;
  agreementId: string;
  workerReportedDetails: string;
  generatedText: string;
  updatedAt: string;
}

export interface WageAgreement {
  id: string; // Internal UUID
  agreementCode: string; // e.g., VDA-2026-1042
  workerName: string;
  employerName: string;
  workCategory: WorkCategory;
  workDescription: string;
  wageAmount: number;
  wageType: WageType;
  workingUnits: number; // days if daily, hours if hourly
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  paymentFrequency: PaymentFrequency;
  paymentDueDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  location?: string;
  additionalConditions?: string;

  status: AgreementStatus;
  workerConfirmedAt?: string;
  employerConfirmedAt?: string;
  modificationNote?: string;
  cancelledAt?: string;
  workCompletedAt?: string;

  payments: PaymentEntry[];
  reminders: ReminderEntry[];
  complaintDraft?: ComplaintDraft;

  voiceTranscript?: string;
  createdAt: string;
  updatedAt: string;
  createdByRole: UserRole;
  isDemo?: boolean;
}

export interface AppSettings {
  language: Language;
  role: UserRole;
  accessibilityMode: boolean;
  onboarded: boolean;
  demoModeActive: boolean;
  userDisplayName?: string;
}

export interface ClarityCheckResult {
  isComplete: boolean;
  missingFields: Array<{
    field: string;
    labelKey: string;
    severity: 'required' | 'recommended';
  }>;
  warnings: string[];
  scoreLabel: 'clear' | 'needs_details';
}

export interface VaadaBackupPayload {
  app: 'VAADA';
  version: string;
  exportedAt: string;
  settings: AppSettings;
  agreements: WageAgreement[];
  activities: ActivityEvent[];
}
