import {
  Language,
  PaymentFrequency,
  PaymentMethod,
  WageType,
  WorkCategory,
} from '../types/vaada';
import { addDaysISO, getTodayISO } from './wageEngine';

export interface ParsedVoiceAgreement {
  workerName?: string;
  employerName?: string;
  workCategory?: WorkCategory;
  workDescription?: string;
  wageAmount?: number;
  wageType?: WageType;
  workingUnits?: number;
  startDate?: string;
  endDate?: string;
  paymentFrequency?: PaymentFrequency;
  paymentDueDate?: string;
  paymentMethod?: PaymentMethod;
  location?: string;
  detectedFields: string[];
}

const SPEECH_LANG_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  kn: 'kn-IN',
};

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as unknown as Record<string, unknown>).SpeechRecognition ||
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition
  );
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

export function speakText(
  text: string,
  lang: Language,
  onStart?: () => void,
  onEnd?: () => void,
  onError?: (msg: string) => void
): void {
  if (!isSpeechSynthesisSupported()) {
    onError?.('Voice playback is not supported in this browser.');
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = SPEECH_LANG_MAP[lang];
    utterance.lang = targetLang;
    utterance.rate = 0.94;
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const exactVoice = voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
    const prefixVoice = voices.find((v) =>
      v.lang.toLowerCase().startsWith(lang.toLowerCase())
    );
    if (exactVoice) utterance.voice = exactVoice;
    else if (prefixVoice) utterance.voice = prefixVoice;

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => {
      onEnd?.();
      onError?.('Audio playback interrupted.');
    };

    window.speechSynthesis.speak(utterance);
  } catch {
    onEnd?.();
    onError?.('Unable to play voice audio in this browser.');
  }
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Deterministic, ₹0 offline multilingual parser for English, Hindi, Kannada, and Hinglish/Kanglish.
 * Extracts wage rate, duration, category, payment method, payment frequency, and names without external AI keys.
 */
export function parseSpokenAgreement(transcript: string): ParsedVoiceAgreement {
  const raw = transcript.trim();
  const lower = raw.toLowerCase();
  const result: ParsedVoiceAgreement = { detectedFields: [] };
  if (!raw) return result;

  // 1. Wage amount (e.g. "600 rupees", "₹750", "rs 500", "600 रुपये", "600 ರೂಪಾಯಿ", "per day 800")
  const wageMatch =
    raw.match(/(?:₹|rs\.?|inr)\s*(\d{2,6})/i) ||
    raw.match(/(\d{2,6})\s*(?:rupees|rupaye|rupaiye|rs|inr|रुपये|रुपए|ರೂಪಾಯಿ|ರೂ)/i) ||
    raw.match(/(?:wage|rate|pay|वेतन|मजदूरी|मज़दूरी|ಕೂಲಿ)\s*(?:is|of|:)?\s*(\d{2,6})/i);

  if (wageMatch && wageMatch[1]) {
    const val = parseInt(wageMatch[1], 10);
    if (val > 0 && val < 500000) {
      result.wageAmount = val;
      result.detectedFields.push('wageAmount');
    }
  }

  // 2. Wage type (hourly vs daily)
  if (/(hour|hourly|per hour|घंटा|घंटे|ಗಂಟೆ)/i.test(lower)) {
    result.wageType = 'hourly';
    result.detectedFields.push('wageType');
  } else if (/(day|daily|per day|रोज़|रोज|दिन|ದಿನ|ದಿನಗೂಲಿ)/i.test(lower)) {
    result.wageType = 'daily';
    result.detectedFields.push('wageType');
  }

  // 3. Working units (days or hours)
  const unitsMatch = raw.match(
    /(\d{1,3})\s*(?:days?|din|दिन|ದಿನ|ದಿನಗಳು|hours?|hrs?|ghante|घंटे|ಗಂಟೆ)/i
  );
  if (unitsMatch && unitsMatch[1]) {
    const units = parseInt(unitsMatch[1], 10);
    if (units > 0 && units <= 365) {
      result.workingUnits = units;
      result.detectedFields.push('workingUnits');
    }
  }

  // 4. Work category
  const categoryMatchers: Array<[WorkCategory, RegExp]> = [
    ['construction', /(construct|mason|helper|brick|cement|mistri|rajmistri|निर्माण|राजमिस्त्री|मिस्त्री|सहायक|ಕಟ್ಟಡ|ಮೇಸ್ತ್ರಿ)/i],
    ['painting', /(paint|painter|putty|पेंट|सफेदी|ಪೇಂಟಿಂಗ್)/i],
    ['domestic', /(domestic|househelp|maid|cook|cleaning|care|घरेलू|सफाई|खाना|ಮನೆಗೆಲಸ|ಅಡುಗೆ)/i],
    ['driver', /(driver|driving|auto|cab|truck|tractor|ड्राइवर|गाड़ी|ಚಾಲಕ|ಡ್ರೈವರ್)/i],
    ['agriculture', /(farm|agri|harvest|crop|field|खेती|फसल|ಕೃಷಿ|ಹೊಲ)/i],
    ['plumbing_electrical', /(plumb|electric|wiring|pipe|प्लंबर|बिजली|ಎಲೆಕ್ಟ್ರಿಷಿಯನ್|ಪ್ಲಂಬರ್)/i],
    ['delivery', /(deliver|load|unload|warehouse|courier|डिलीवरी|लोडिंग|ಡೆಲಿವರಿ)/i],
  ];

  for (const [cat, regex] of categoryMatchers) {
    if (regex.test(raw)) {
      result.workCategory = cat;
      result.detectedFields.push('workCategory');
      break;
    }
  }

  // 5. Payment method
  if (/(upi|gpay|phonepe|paytm|bhim|यूपीआई|ಯುಪಿಐ)/i.test(lower)) {
    result.paymentMethod = 'upi';
    result.detectedFields.push('paymentMethod');
  } else if (/(bank|neft|imps|account|बैंक|ಬ್ಯಾಂಕ್)/i.test(lower)) {
    result.paymentMethod = 'bank_transfer';
    result.detectedFields.push('paymentMethod');
  } else if (/(cash|nagad|नकद|कैश|ನಗದು)/i.test(lower)) {
    result.paymentMethod = 'cash';
    result.detectedFields.push('paymentMethod');
  }

  // 6. Payment frequency
  if (/(every\s*day|daily|रोज़ाना|रोजाना|ಪ್ರತಿದಿನ)/i.test(lower)) {
    result.paymentFrequency = 'daily';
    result.detectedFields.push('paymentFrequency');
  } else if (/(week|saturday|sunday|friday|monday|साप्ताहिक|शनिवार|रविवार|ವಾರ|ಶನಿವಾರ)/i.test(lower)) {
    result.paymentFrequency = 'weekly';
    result.detectedFields.push('paymentFrequency');
  } else if (/(month|monthly|मासिक|महीने|ತಿಂಗಳ)/i.test(lower)) {
    result.paymentFrequency = 'monthly';
    result.detectedFields.push('paymentFrequency');
  } else if (/(completion|finish|end|after work|पूरा होने|ಮುಗಿದ ನಂತರ)/i.test(lower)) {
    result.paymentFrequency = 'upon_completion';
    result.detectedFields.push('paymentFrequency');
  }

  // 7. Start date & end date heuristics
  const today = getTodayISO();
  if (/(tomorrow|kal|कल|ನಾಳೆ)/i.test(lower)) {
    result.startDate = addDaysISO(today, 1);
    result.detectedFields.push('startDate');
  } else if (/(today|aaj|आज|ಇಂದು)/i.test(lower)) {
    result.startDate = today;
    result.detectedFields.push('startDate');
  }

  if (result.startDate && result.workingUnits && result.wageType !== 'hourly') {
    result.endDate = addDaysISO(result.startDate, Math.max(0, result.workingUnits - 1));
    result.paymentDueDate = addDaysISO(result.startDate, result.workingUnits);
    result.detectedFields.push('endDate', 'paymentDueDate');
  }

  // 8. Worker name heuristic ("Ramesh will work", "Worker Ramesh", "for Ramesh")
  const workerNameMatch =
    raw.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s+(?:will|to|is)\s+work/i) ||
    raw.match(/(?:worker|name)\s*(?:is|:)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i) ||
    raw.match(/^([^\s,]+)\s+\d+\s*(?:दिन|ದಿನ)/);

  if (workerNameMatch && workerNameMatch[1]) {
    const candidate = workerNameMatch[1].trim();
    if (!/^(i|we|you|today|tomorrow|my)$/i.test(candidate)) {
      result.workerName = candidate;
      result.detectedFields.push('workerName');
    }
  }

  // 9. Employer name heuristic ("with Sharma", "employer Verma", "for contractor Rao")
  const employerMatch = raw.match(
    /(?:employer|contractor|owner|supervisor|with)\s*(?:is|:)?\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i
  );
  if (employerMatch && employerMatch[1]) {
    result.employerName = employerMatch[1].trim();
    result.detectedFields.push('employerName');
  }

  // 10. Description fallback
  if (raw.length >= 8) {
    result.workDescription = raw.slice(0, 140);
    result.detectedFields.push('workDescription');
  }

  return result;
}
