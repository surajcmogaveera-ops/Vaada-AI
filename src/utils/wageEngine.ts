import {
  WageAgreement,
  ComputedPaymentStatus,
  WageProtectionStatus,
  ClarityCheckResult,
  Language,
} from '../types/vaada';
import { translations } from '../i18n/translations';

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDaysISO(baseISO: string, daysToAdd: number): string {
  const d = new Date(baseISO + 'T00:00:00');
  if (Number.isNaN(d.getTime())) return getTodayISO();
  d.setDate(d.getDate() + daysToAdd);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Deterministic wage computation — never lets AI invent numbers.
 */
export function computeExpectedWages(
  wageAmount: number,
  workingUnits: number
): number {
  const rate = Number.isFinite(wageAmount) && wageAmount > 0 ? wageAmount : 0;
  const units = Number.isFinite(workingUnits) && workingUnits > 0 ? workingUnits : 0;
  return Math.round(rate * units);
}

/**
 * Prevents double counting by summing unique verified payment entry IDs.
 */
export function computePaidAmount(agreement: Pick<WageAgreement, 'payments'>): number {
  const seen = new Set<string>();
  let total = 0;
  for (const p of agreement.payments || []) {
    if (!p || !p.id || seen.has(p.id)) continue;
    seen.add(p.id);
    if (Number.isFinite(p.amount) && p.amount > 0) {
      total += p.amount;
    }
  }
  return Math.round(total);
}

export function computeRemainingBalance(agreement: WageAgreement): number {
  const expected = computeExpectedWages(agreement.wageAmount, agreement.workingUnits);
  const paid = computePaidAmount(agreement);
  return Math.max(0, expected - paid);
}

export function computePaymentStatus(
  agreement: WageAgreement,
  todayISO: string = getTodayISO()
): ComputedPaymentStatus {
  const expected = computeExpectedWages(agreement.wageAmount, agreement.workingUnits);
  const paid = computePaidAmount(agreement);

  if (expected > 0 && paid >= expected) {
    return 'paid';
  }
  if (paid > 0 && paid < expected) {
    if (agreement.paymentDueDate && agreement.paymentDueDate < todayISO) {
      return 'overdue';
    }
    return 'partially_paid';
  }
  if (!agreement.paymentDueDate) {
    return 'upcoming';
  }
  if (agreement.paymentDueDate < todayISO) {
    return 'overdue';
  }
  if (agreement.paymentDueDate === todayISO) {
    return 'due';
  }
  return 'upcoming';
}

export function computeWageProtectionStatus(
  agreement: WageAgreement,
  todayISO: string = getTodayISO()
): WageProtectionStatus {
  const payStatus = computePaymentStatus(agreement, todayISO);
  if (payStatus === 'paid') return 'payment_completed';
  if (payStatus === 'overdue') return 'payment_overdue';
  if (payStatus === 'partially_paid') return 'partial_payment';

  if (agreement.status !== 'confirmed_by_both') {
    return 'awaiting_confirmation';
  }
  if (payStatus === 'due' || payStatus === 'upcoming') {
    return 'payment_upcoming';
  }
  return 'confirmed';
}

/**
 * Innovation A — Wage Clarity Engine
 * Translates structured terms into simple, plain-language explanation in EN/HI/KN.
 */
export function generateWageClaritySummary(
  draft: Partial<WageAgreement>,
  lang: Language
): string {
  const t = translations[lang];
  const worker = draft.workerName?.trim() || (lang === 'hi' ? 'कामगार' : lang === 'kn' ? 'ಕಾರ್ಮಿಕ' : 'The worker');
  const employer = draft.employerName?.trim() || (lang === 'hi' ? 'नियोक्ता' : lang === 'kn' ? 'ಉದ್ಯೋಗದಾತ' : 'the employer');
  const category = draft.workCategory ? t.categories[draft.workCategory] : t.categories.other;
  const desc = draft.workDescription?.trim() || category;
  const units = draft.workingUnits || 0;
  const rate = draft.wageAmount || 0;
  const total = computeExpectedWages(rate, units);
  const freq = draft.paymentFrequency ? t.frequencies[draft.paymentFrequency] : t.frequencies.weekly;
  const method = draft.paymentMethod ? t.methods[draft.paymentMethod] : t.methods.cash;
  const due = draft.paymentDueDate || '—';

  if (lang === 'hi') {
    const unitLabel = draft.wageType === 'hourly' ? 'घंटे' : 'दिन';
    const rateLabel = draft.wageType === 'hourly' ? 'प्रति घंटा' : 'प्रति दिन';
    return `${worker}, ${employer} के साथ "${desc}" का काम ${units} ${unitLabel} करेंगे। वेतन दर ${formatINR(rate)} ${rateLabel} है। कुल अनुमानित वेतन ${formatINR(total)} है। भुगतान ${freq} (${method}) से होगा, देय तारीख ${due} है।`;
  }

  if (lang === 'kn') {
    const unitLabel = draft.wageType === 'hourly' ? 'ಗಂಟೆಗಳು' : 'ದಿನಗಳು';
    const rateLabel = draft.wageType === 'hourly' ? 'ಪ್ರತಿ ಗಂಟೆಗೆ' : 'ಪ್ರತಿ ದಿನಕ್ಕೆ';
    return `${worker} ಅವರು ${employer} ಅವರೊಂದಿಗೆ "${desc}" ಕೆಲಸವನ್ನು ${units} ${unitLabel} ಮಾಡುತ್ತಾರೆ. ಕೂಲಿ ದರ ${formatINR(rate)} ${rateLabel}. ಒಟ್ಟು ನಿರೀಕ್ಷಿತ ಕೂಲಿ ${formatINR(total)}. ಪಾವತಿ ${freq} (${method}) ಮೂಲಕ, ಅಂತಿಮ ದಿನಾಂಕ ${due}.`;
  }

  const unitLabel = draft.wageType === 'hourly' ? 'hours' : 'days';
  const rateLabel = draft.wageType === 'hourly' ? 'hourly' : 'daily';
  return `${worker} will work for ${employer} on "${desc}" for ${units} ${unitLabel}. The ${rateLabel} wage is ${formatINR(rate)}, with expected total wages of ${formatINR(total)}. Payment is scheduled ${freq.toLowerCase()} via ${method}, due on ${due}.`;
}

/**
 * Innovation B — Agreement Clarity Check
 */
export function runAgreementClarityCheck(
  draft: Partial<WageAgreement>,
  lang: Language
): ClarityCheckResult {
  const missingFields: ClarityCheckResult['missingFields'] = [];
  const warnings: string[] = [];

  if (!draft.workerName?.trim()) {
    missingFields.push({ field: 'workerName', labelKey: 'workerName', severity: 'required' });
  }
  if (!draft.employerName?.trim()) {
    missingFields.push({ field: 'employerName', labelKey: 'employerName', severity: 'required' });
  }
  if (!draft.wageAmount || draft.wageAmount <= 0) {
    missingFields.push({ field: 'wageAmount', labelKey: 'wageAmount', severity: 'required' });
  }
  if (!draft.workingUnits || draft.workingUnits <= 0) {
    missingFields.push({ field: 'workingUnits', labelKey: 'workingDays', severity: 'required' });
  }
  if (!draft.startDate) {
    missingFields.push({ field: 'startDate', labelKey: 'startDate', severity: 'required' });
  }
  if (!draft.paymentDueDate) {
    missingFields.push({ field: 'paymentDueDate', labelKey: 'paymentDueDate', severity: 'required' });
  }
  if (!draft.paymentFrequency) {
    missingFields.push({ field: 'paymentFrequency', labelKey: 'paymentFrequency', severity: 'required' });
  }
  if (!draft.location?.trim()) {
    missingFields.push({ field: 'location', labelKey: 'location', severity: 'recommended' });
  }

  if (draft.startDate && draft.endDate && draft.endDate < draft.startDate) {
    warnings.push(
      lang === 'hi'
        ? 'समाप्ति तारीख शुरू होने की तारीख से पहले नहीं हो सकती।'
        : lang === 'kn'
        ? 'ಮುಕ್ತಾಯ ದಿನಾಂಕ ಪ್ರಾರಂಭ ದಿನಾಂಕಕ್ಕಿಂತ ಮುಂಚೆ ಇರಬಾರದು.'
        : 'End date cannot be earlier than the start date.'
    );
  }

  if (draft.startDate && draft.paymentDueDate && draft.paymentDueDate < draft.startDate) {
    warnings.push(
      lang === 'hi'
        ? 'भुगतान की तारीख काम शुरू होने की तारीख से पहले की है।'
        : lang === 'kn'
        ? 'ಪಾವತಿ ದಿನಾಂಕ ಕೆಲಸ ಪ್ರಾರಂಭವಾಗುವ ದಿನಾಂಕಕ್ಕಿಂತ ಮುಂಚೆ ಇದೆ.'
        : 'Payment due date is set before the work start date.'
    );
  }

  if (draft.status && draft.status !== 'confirmed_by_both') {
    warnings.push(
      lang === 'hi'
        ? 'दोनों पक्षों की अलग-अलग पुष्टि अभी बाकी है।'
        : lang === 'kn'
        ? 'ಇಬ್ಬರ ಪ್ರತ್ಯೇಕ ದೃಢೀಕರಣ ಇನ್ನೂ ಬಾಕಿ ಇದೆ.'
        : 'Independent confirmation from both worker and employer is still pending.'
    );
  }

  const requiredMissing = missingFields.filter((m) => m.severity === 'required');
  return {
    isComplete: requiredMissing.length === 0 && warnings.filter((w) => !w.includes('pending') && !w.includes('बाकी') && !w.includes('ಬಾಕಿ')).length === 0,
    missingFields,
    warnings,
    scoreLabel: requiredMissing.length === 0 ? 'clear' : 'needs_details',
  };
}

/**
 * Innovation G — Smart Reminder Composer
 */
export function composeReminderMessage(
  agreement: WageAgreement,
  tone: 'friendly' | 'due_today' | 'overdue' | 'follow_up',
  lang: Language
): string {
  const remaining = computeRemainingBalance(agreement);
  const due = agreement.paymentDueDate;
  const code = agreement.agreementCode;
  const worker = agreement.workerName;
  const employer = agreement.employerName;
  const desc = agreement.workDescription || translations[lang].categories[agreement.workCategory];

  if (lang === 'hi') {
    if (tone === 'friendly') {
      return `नमस्ते ${employer} जी, यह समझौता ${code} (${desc}) के लिए एक विनम्र स्मरण है। कामगार ${worker} का ${formatINR(remaining)} का भुगतान ${due} को देय है। धन्यवाद — वादा रिकॉर्ड।`;
    }
    if (tone === 'due_today') {
      return `नमस्ते ${employer} जी, समझौता ${code} (${desc}) के तहत ${worker} के ${formatINR(remaining)} आज (${due}) देय हैं। कृपया भुगतान कर दें। धन्यवाद।`;
    }
    if (tone === 'overdue') {
      return `नमस्ते ${employer} जी, समझौता ${code} के तहत ${worker} का ${formatINR(remaining)} का भुगतान ${due} को देय था और अब बकाया है। कृपया जल्द भुगतान करें और तारीख बताएं।`;
    }
    return `नमस्ते ${employer} जी, समझौता ${code} (${worker}) की बकाया राशि ${formatINR(remaining)} के बारे में पुनः निवेदन है। कृपया भुगतान की स्थिति साझा करें।`;
  }

  if (lang === 'kn') {
    if (tone === 'friendly') {
      return `ನಮಸ್ಕಾರ ${employer} ಅವರೆ, ಒಪ್ಪಂದ ${code} (${desc}) ಕುರಿತು ಸೌಜನ್ಯದ ಜ್ಞಾಪನೆ. ${worker} ಅವರ ${formatINR(remaining)} ಕೂಲಿ ${due} ರಂದು ಪಾವತಿಗೆ ನಿಗದಿಯಾಗಿದೆ. ಧನ್ಯವಾದಗಳು.`;
    }
    if (tone === 'due_today') {
      return `ನಮಸ್ಕಾರ ${employer} ಅವರೆ, ಒಪ್ಪಂದ ${code} (${desc}) ಅಡಿಯಲ್ಲಿ ${worker} ಅವರ ${formatINR(remaining)} ಇಂದು (${due}) ಪಾವತಿಸಬೇಕಾಗಿದೆ. ದಯವಿಟ್ಟು ಪಾವತಿ ಮಾಡಿ.`;
    }
    if (tone === 'overdue') {
      return `ನಮಸ್ಕಾರ ${employer} ಅವರೆ, ಒಪ್ಪಂದ ${code} ಅಡಿಯಲ್ಲಿ ${worker} ಅವರ ${formatINR(remaining)} ಕೂಲಿ ${due} ರಂದು ಬಾಕಿಯಾಗಿದ್ದು ವಿಳಂಬವಾಗಿದೆ. ದಯವಿಟ್ಟು ಶೀಘ್ರ ಪಾವತಿ ಮಾಡಿ.`;
    }
    return `ನಮಸ್ಕಾರ ${employer} ಅವರೆ, ಒಪ್ಪಂದ ${code} (${worker}) ಬಾಕಿ ಮೊತ್ತ ${formatINR(remaining)} ಕುರಿತು ಮರು ಜ್ಞಾಪನೆ. ದಯವಿಟ್ಟು ಪಾವತಿ ವಿವರ ತಿಳಿಸಿ.`;
  }

  if (tone === 'friendly') {
    return `Hello ${employer}, polite reminder regarding Vaada Agreement ${code} (${desc}) with ${worker}. Payment of ${formatINR(remaining)} is scheduled for ${due}. Thank you.`;
  }
  if (tone === 'due_today') {
    return `Hello ${employer}, payment of ${formatINR(remaining)} for ${worker} under Agreement ${code} (${desc}) is due today (${due}). Please confirm once settled.`;
  }
  if (tone === 'overdue') {
    return `Hello ${employer}, payment of ${formatINR(remaining)} for ${worker} under Agreement ${code} (${desc}) was due on ${due} and is now overdue. Kindly process the balance at the earliest.`;
  }
  return `Hello ${employer}, following up on Agreement ${code} regarding the remaining balance of ${formatINR(remaining)} for ${worker} (due ${due}). Please share an update on when payment will be made.`;
}

/**
 * Innovation H — Dispute Pack / Complaint Assistance Generator
 * Strictly factual from stored records — never invents facts or claims legal filing.
 */
export function generateComplaintDraftText(
  agreement: WageAgreement,
  workerReportedDetails: string
): string {
  const expected = computeExpectedWages(agreement.wageAmount, agreement.workingUnits);
  const paid = computePaidAmount(agreement);
  const outstanding = Math.max(0, expected - paid);
  const paymentLines =
    agreement.payments.length > 0
      ? agreement.payments
          .map(
            (p, idx) =>
              `  ${idx + 1}. ${p.date}: ${formatINR(p.amount)} via ${p.method.toUpperCase()}${p.notes ? ` (${p.notes})` : ''}`
          )
          .join('\n')
      : '  No payments recorded to date.';

  return [
    'WAGE PAYMENT ASSISTANCE DRAFT (RECORD SUMMARY — NOT LEGAL ADVICE)',
    '==================================================================',
    `Agreement ID: ${agreement.agreementCode}`,
    `Created On: ${new Date(agreement.createdAt).toLocaleString('en-IN')}`,
    `Current Agreement Status: ${agreement.status.replace(/_/g, ' ').toUpperCase()}`,
    '',
    '1. PARTIES INVOLVED',
    `   Worker Name: ${agreement.workerName}`,
    `   Employer / Contractor Name: ${agreement.employerName}`,
    `   Work Location: ${agreement.location || 'Not specified'}`,
    '',
    '2. AGREED WORK & WAGE TERMS',
    `   Work Description: ${agreement.workDescription} (${agreement.workCategory})`,
    `   Agreed Rate: ${formatINR(agreement.wageAmount)} (${agreement.wageType})`,
    `   Duration / Units: ${agreement.workingUnits} ${agreement.wageType === 'hourly' ? 'hours' : 'days'}`,
    `   Work Period: ${agreement.startDate} to ${agreement.endDate}`,
    `   Payment Frequency & Method: ${agreement.paymentFrequency} via ${agreement.paymentMethod}`,
    `   Agreed Payment Due Date: ${agreement.paymentDueDate}`,
    '',
    '3. CONFIRMATION TIMESTAMPS',
    `   Worker Confirmed: ${agreement.workerConfirmedAt ? new Date(agreement.workerConfirmedAt).toLocaleString('en-IN') : 'Pending'}`,
    `   Employer Confirmed: ${agreement.employerConfirmedAt ? new Date(agreement.employerConfirmedAt).toLocaleString('en-IN') : 'Pending'}`,
    '',
    '4. PAYMENT SUMMARY',
    `   Total Expected Wages: ${formatINR(expected)}`,
    `   Total Paid Recorded: ${formatINR(paid)}`,
    `   Remaining Balance Outstanding: ${formatINR(outstanding)}`,
    '   Recorded Payments:',
    paymentLines,
    '',
    '5. WORKER-REPORTED DETAILS',
    `   ${workerReportedDetails.trim() || 'Payment remains unpaid past the agreed due date despite reminders.'}`,
    '',
    'NOTICE: This document was generated from locally stored Vaada user records to assist in organizing wage facts for discussion, mediation, or submission to a labour helpdesk. It does not constitute formal legal advice and has not been filed with any authority.',
  ].join('\n');
}
