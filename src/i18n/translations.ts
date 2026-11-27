import { Language, WorkCategory, WageType, PaymentFrequency, PaymentMethod, AgreementStatus, ComputedPaymentStatus, WageProtectionStatus } from '../types/vaada';

export interface TranslationBundle {
  brand: string;
  tagline: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  chooseLanguage: string;
  chooseRole: string;
  workerRole: string;
  workerRoleDesc: string;
  employerRole: string;
  employerRoleDesc: string;
  listenGuide: string;
  stopListening: string;
  startWorkspace: string;
  tryDemo: string;
  demoBannerTitle: string;
  demoBannerDesc: string;
  clearDemoBtn: string;
  accessibilityLabel: string;
  nav: {
    dashboard: string;
    agreements: string;
    payments: string;
    income: string;
    activity: string;
    newAgreement: string;
  };
  metrics: {
    totalAgreements: string;
    activeAgreements: string;
    awaitingConfirmation: string;
    confirmedAgreements: string;
    upcomingPayments: string;
    overduePayments: string;
    paidWages: string;
    outstandingWages: string;
  };
  creator: {
    title: string;
    voiceTab: string;
    guidedTab: string;
    manualTab: string;
    tapToSpeak: string;
    listeningNow: string;
    voiceNotSupported: string;
    voicePlaceholder: string;
    parseTranscript: string;
    aiFallbackNotice: string;
    workerName: string;
    employerName: string;
    workCategory: string;
    workDescription: string;
    wageAmount: string;
    wageType: string;
    workingDays: string;
    workingHours: string;
    startDate: string;
    endDate: string;
    paymentFrequency: string;
    paymentDueDate: string;
    paymentMethod: string;
    location: string;
    additionalConditions: string;
    clarityEngineTitle: string;
    clarityCheckTitle: string;
    playSummary: string;
    saveDraft: string;
    createAndSend: string;
  };
  categories: Record<WorkCategory, string>;
  wageTypes: Record<WageType, string>;
  frequencies: Record<PaymentFrequency, string>;
  methods: Record<PaymentMethod, string>;
  statuses: Record<AgreementStatus, string>;
  paymentStatuses: Record<ComputedPaymentStatus, string>;
  protectionStatuses: Record<WageProtectionStatus, string>;
  actions: {
    confirmWorker: string;
    confirmEmployer: string;
    requestModification: string;
    cancelAgreement: string;
    logPayment: string;
    sendReminder: string;
    generateDispute: string;
    share: string;
    print: string;
    download: string;
    close: string;
    edit: string;
    delete: string;
    exportBackup: string;
    importBackup: string;
    downloadCsv: string;
  };
  guideScript: string;
}

export const translations: Record<Language, TranslationBundle> = {
  en: {
    brand: 'VAADA',
    tagline: 'Turning Spoken Promises into Trusted Proof',
    welcomeTitle: 'Simple, trustworthy wage records for every work promise.',
    welcomeSubtitle:
      'Speak or type your work terms in English, Hindi, or Kannada. Both worker and employer confirm independently, track payments, and keep proof saved offline on your device.',
    chooseLanguage: 'Choose your language',
    chooseRole: 'How are you using Vaada today?',
    workerRole: 'I am a Worker',
    workerRoleDesc: 'Record daily or hourly wages, confirm work terms, track pending pay, and export proof.',
    employerRole: 'I am an Employer',
    employerRoleDesc: 'Set clear work expectations, confirm agreements, log partial or full payments cleanly.',
    listenGuide: 'Listen to Voice Guide',
    stopListening: 'Stop Audio',
    startWorkspace: 'Open My Workspace',
    tryDemo: 'Explore Demo Scenarios',
    demoBannerTitle: 'Demo Mode Active — Sample Scenarios Loaded',
    demoBannerDesc: 'These sample records show real workflows. Your own agreements are always stored separately.',
    clearDemoBtn: 'Clear Demo Data',
    accessibilityLabel: 'Large Text & High Contrast',
    nav: {
      dashboard: 'Dashboard',
      agreements: 'Agreements',
      payments: 'Payments',
      income: 'Income',
      activity: 'Activity',
      newAgreement: 'New Agreement',
    },
    metrics: {
      totalAgreements: 'Total Agreements',
      activeAgreements: 'Active Work',
      awaitingConfirmation: 'Awaiting Confirmation',
      confirmedAgreements: 'Confirmed by Both',
      upcomingPayments: 'Upcoming Payments',
      overduePayments: 'Overdue Payments',
      paidWages: 'Paid Wages',
      outstandingWages: 'Outstanding Wages',
    },
    creator: {
      title: 'Create Wage Agreement',
      voiceTab: 'Speak (Voice)',
      guidedTab: 'Guided Steps',
      manualTab: 'Full Form',
      tapToSpeak: 'Tap to Speak Terms',
      listeningNow: 'Listening… Speak naturally',
      voiceNotSupported:
        'Live microphone speech recognition is not supported in this browser. Type or paste your spoken terms below — Vaada will still extract wage details automatically.',
      voicePlaceholder:
        'Example: "Ramesh will work as construction helper for 6 days at 600 rupees daily starting tomorrow, pay every Saturday by UPI."',
      parseTranscript: 'Extract Details from Text',
      aiFallbackNotice:
        'External AI API key not configured (₹0 offline mode active). Using Vaada’s built-in deterministic multilingual parser.',
      workerName: 'Worker Full Name',
      employerName: 'Employer / Contractor Name',
      workCategory: 'Work Category',
      workDescription: 'Work Description',
      wageAmount: 'Wage Rate (₹)',
      wageType: 'Wage Rate Type',
      workingDays: 'Working Days',
      workingHours: 'Working Hours',
      startDate: 'Start Date',
      endDate: 'End Date',
      paymentFrequency: 'Payment Frequency',
      paymentDueDate: 'Payment Due Date',
      paymentMethod: 'Payment Method',
      location: 'Work Location (Optional)',
      additionalConditions: 'Additional Conditions (Optional)',
      clarityEngineTitle: 'Wage Clarity Summary',
      clarityCheckTitle: 'Agreement Clarity Check',
      playSummary: 'Listen to Summary',
      saveDraft: 'Save as Draft',
      createAndSend: 'Create Agreement for Confirmation',
    },
    categories: {
      construction: 'Construction & Masonry',
      domestic: 'Domestic & Care Work',
      driver: 'Driving & Transport',
      agriculture: 'Agricultural Labour',
      painting: 'Painting & Finishing',
      plumbing_electrical: 'Plumbing & Electrical',
      delivery: 'Delivery & Loading',
      other: 'Other Skilled / Daily Work',
    },
    wageTypes: {
      daily: 'Daily Wage',
      hourly: 'Hourly Rate',
    },
    frequencies: {
      daily: 'Daily',
      weekly: 'Weekly (e.g. Saturday)',
      upon_completion: 'Upon Work Completion',
      monthly: 'Monthly',
    },
    methods: {
      cash: 'Cash',
      upi: 'UPI',
      bank_transfer: 'Bank Transfer',
    },
    statuses: {
      draft: 'Draft',
      pending_worker: 'Pending Worker Confirmation',
      pending_employer: 'Pending Employer Confirmation',
      confirmed_by_worker: 'Confirmed by Worker',
      confirmed_by_employer: 'Confirmed by Employer',
      confirmed_by_both: 'Confirmed by Both',
      modification_requested: 'Modification Requested',
      cancelled: 'Cancelled',
    },
    paymentStatuses: {
      upcoming: 'Upcoming',
      due: 'Due Today',
      overdue: 'Overdue',
      partially_paid: 'Partially Paid',
      paid: 'Paid in Full',
    },
    protectionStatuses: {
      awaiting_confirmation: 'Awaiting Dual Confirmation',
      confirmed: 'Confirmed & Protected Record',
      payment_upcoming: 'Payment Scheduled',
      payment_overdue: 'Payment Overdue — Action Available',
      partial_payment: 'Partial Payment Logged',
      payment_completed: 'Payment Completed',
    },
    actions: {
      confirmWorker: 'Confirm as Worker',
      confirmEmployer: 'Confirm as Employer',
      requestModification: 'Request Change',
      cancelAgreement: 'Cancel Agreement',
      logPayment: 'Record Payment',
      sendReminder: 'Compose Reminder',
      generateDispute: 'Dispute Assistance',
      share: 'Share',
      print: 'Print',
      download: 'Download',
      close: 'Close',
      edit: 'Edit Terms',
      delete: 'Delete',
      exportBackup: 'Export JSON Backup',
      importBackup: 'Restore Backup',
      downloadCsv: 'Download CSV Record',
    },
    guideScript:
      'Welcome to Vaada. Vaada turns spoken work promises into clear digital records. Choose whether you are a worker or an employer, speak or type the daily wage and work days, and both sides confirm independently. Everything stays saved safely on your device.',
  },
  hi: {
    brand: 'वादा (VAADA)',
    tagline: 'ज़ुबानी वादे को भरोसेमंद सबूत में बदलें',
    welcomeTitle: 'हर काम के वादे का साफ़ और भरोसेमंद हिसाब।',
    welcomeSubtitle:
      'अंग्रेज़ी, हिंदी या कन्नड़ में काम की शर्तें बोलें या लिखें। कामगार और नियोक्ता अलग-अलग पुष्टि करें, भुगतान ट्रैक करें और सबूत अपने फोन में सुरक्षित रखें।',
    chooseLanguage: 'अपनी भाषा चुनें',
    chooseRole: 'आप वादा का उपयोग किस रूप में कर रहे हैं?',
    workerRole: 'मैं कामगार हूँ',
    workerRoleDesc: 'रोज़ की मज़दूरी दर्ज करें, शर्तों की पुष्टि करें, बकाया भुगतान देखें और रसीद डाउनलोड करें।',
    employerRole: 'मैं नियोक्ता / ठेकेदार हूँ',
    employerRoleDesc: 'काम की शर्तें स्पष्ट रखें, समझौते की पुष्टि करें और आंशिक या पूरा भुगतान दर्ज करें।',
    listenGuide: 'आवाज़ में जानकारी सुनें',
    stopListening: 'आवाज़ रोकें',
    startWorkspace: 'मेरा कार्यक्षेत्र खोलें',
    tryDemo: 'डेमो उदाहरण देखें',
    demoBannerTitle: 'डेमो मोड चालू है — नमूना रिकॉर्ड दिखाए जा रहे हैं',
    demoBannerDesc: 'ये उदाहरण ऐप को समझने के लिए हैं। आपके अपने समझौते अलग से सुरक्षित रहते हैं।',
    clearDemoBtn: 'डेमो डेटा हटाएं',
    accessibilityLabel: 'बड़ा टेक्स्ट और उच्च कंट्रास्ट',
    nav: {
      dashboard: 'डैशबोर्ड',
      agreements: 'समझौते',
      payments: 'भुगतान',
      income: 'आय रिकॉर्ड',
      activity: 'गतिविधि',
      newAgreement: 'नया समझौता',
    },
    metrics: {
      totalAgreements: 'कुल समझौते',
      activeAgreements: 'सक्रिय काम',
      awaitingConfirmation: 'पुष्टि बाकी',
      confirmedAgreements: 'दोनों द्वारा पुष्ट',
      upcomingPayments: 'आगामी भुगतान',
      overduePayments: 'बकाया (देरी से)',
      paidWages: 'मिला हुआ वेतन',
      outstandingWages: 'बाकी बकाया राशि',
    },
    creator: {
      title: 'मज़दूरी समझौता बनाएं',
      voiceTab: 'बोलकर (आवाज़)',
      guidedTab: 'आसान चरण',
      manualTab: 'पूरा फ़ॉर्म',
      tapToSpeak: 'बोलने के लिए दबाएं',
      listeningNow: 'सुन रहे हैं… सहजता से बोलें',
      voiceNotSupported:
        'इस ब्राउज़र में लाइव माइक पहचान उपलब्ध नहीं है। नीचे अपनी बात टाइप करें — वादा अपने आप वेतन विवरण निकाल लेगा।',
      voicePlaceholder:
        'उदाहरण: "रमेश 6 दिन निर्माण सहायक का काम करेगा, 600 रुपये रोज़, शनिवार को UPI से भुगतान।"',
      parseTranscript: 'टेक्स्ट से विवरण भरें',
      aiFallbackNotice:
        'बाहरी AI API कुंजी सेट नहीं है (₹0 ऑफ़लाइन मोड चालू)। वादा का अंतर्निहित स्थानीय पार्सर उपयोग हो रहा है।',
      workerName: 'कामगार का पूरा नाम',
      employerName: 'नियोक्ता / ठेकेदार का नाम',
      workCategory: 'काम की श्रेणी',
      workDescription: 'काम का विवरण',
      wageAmount: 'वेतन दर (₹)',
      wageType: 'वेतन का प्रकार',
      workingDays: 'काम के दिन',
      workingHours: 'काम के घंटे',
      startDate: 'शुरू करने की तारीख',
      endDate: 'समाप्ति की तारीख',
      paymentFrequency: 'भुगतान कब होगा',
      paymentDueDate: 'भुगतान की अंतिम तारीख',
      paymentMethod: 'भुगतान का माध्यम',
      location: 'काम की जगह (वैकल्पिक)',
      additionalConditions: 'अतिरिक्त शर्तें (वैकल्पिक)',
      clarityEngineTitle: 'वेतन स्पष्टता सारांश',
      clarityCheckTitle: 'समझौता जांच',
      playSummary: 'सारांश सुनें',
      saveDraft: 'ड्राफ्ट सहेजें',
      createAndSend: 'पुष्टि के लिए समझौता बनाएं',
    },
    categories: {
      construction: 'निर्माण व राजमिस्त्री',
      domestic: 'घरेलू व देखभाल कार्य',
      driver: 'ड्राइविंग व वाहन',
      agriculture: 'खेती व मजदूरी',
      painting: 'पेंटिंग व सफेदी',
      plumbing_electrical: 'प्लंबिंग व बिजली',
      delivery: 'डिलीवरी व लोडिंग',
      other: 'अन्य दैनिक कार्य',
    },
    wageTypes: {
      daily: 'दैनिक मज़दूरी',
      hourly: 'प्रति घंटा दर',
    },
    frequencies: {
      daily: 'रोज़ाना',
      weekly: 'साप्ताहिक (जैसे शनिवार)',
      upon_completion: 'काम पूरा होने पर',
      monthly: 'मासिक',
    },
    methods: {
      cash: 'नकद (Cash)',
      upi: 'यूपीआई (UPI)',
      bank_transfer: 'बैंक ट्रांसफर',
    },
    statuses: {
      draft: 'ड्राफ्ट',
      pending_worker: 'कामगार की पुष्टि बाकी',
      pending_employer: 'नियोक्ता की पुष्टि बाकी',
      confirmed_by_worker: 'कामगार द्वारा पुष्ट',
      confirmed_by_employer: 'नियोक्ता द्वारा पुष्ट',
      confirmed_by_both: 'दोनों द्वारा पुष्ट',
      modification_requested: 'बदलाव का अनुरोध',
      cancelled: 'रद्द',
    },
    paymentStatuses: {
      upcoming: 'आगामी',
      due: 'आज देय',
      overdue: 'बकाया (देरी)',
      partially_paid: 'आंशिक भुगतान',
      paid: 'पूरा भुगतान हुआ',
    },
    protectionStatuses: {
      awaiting_confirmation: 'दोनों की पुष्टि की प्रतीक्षा',
      confirmed: 'पुष्ट और सुरक्षित रिकॉर्ड',
      payment_upcoming: 'भुगतान निर्धारित',
      payment_overdue: 'भुगतान में देरी — सहायता उपलब्ध',
      partial_payment: 'आंशिक भुगतान दर्ज',
      payment_completed: 'भुगतान पूर्ण',
    },
    actions: {
      confirmWorker: 'कामगार के रूप में पुष्टि करें',
      confirmEmployer: 'नियोक्ता के रूप में पुष्टि करें',
      requestModification: 'बदलाव मांगें',
      cancelAgreement: 'समझौता रद्द करें',
      logPayment: 'भुगतान दर्ज करें',
      sendReminder: 'रिमाइंडर बनाएं',
      generateDispute: 'शिकायत सहायता ड्राफ्ट',
      share: 'साझा करें',
      print: 'प्रिंट करें',
      download: 'डाउनलोड',
      close: 'बंद करें',
      edit: 'बदलाव करें',
      delete: 'हटाएं',
      exportBackup: 'JSON बैकअप लें',
      importBackup: 'बैकअप वापस लाएं',
      downloadCsv: 'CSV रिकॉर्ड डाउनलोड',
    },
    guideScript:
      'वादा में आपका स्वागत है। वादा ज़ुबानी काम के वादों को स्पष्ट डिजिटल रिकॉर्ड में बदलता है। अपनी भूमिका चुनें, रोज़ की मज़दूरी और दिन बोलें या लिखें, और दोनों पक्ष अलग-अलग पुष्टि करें। सारा डेटा आपके डिवाइस में सुरक्षित रहता है।',
  },
  kn: {
    brand: 'ವಾದ (VAADA)',
    tagline: 'ಮಾತಿನ ಭರವಸೆಯನ್ನು ನಂಬಿಕೆಯ ದಾಖಲೆಯಾಗಿ ಬದಲಿಸಿ',
    welcomeTitle: 'ಪ್ರತಿ ಕೆಲಸದ ಭರವಸೆಗೂ ಸ್ಪಷ್ಟ ಮತ್ತು ನಂಬಿಕಸ್ತ ಕೂಲಿ ದಾಖಲೆ.',
    welcomeSubtitle:
      'ಇಂಗ್ಲಿಷ್, ಹಿಂದಿ ಅಥವಾ ಕನ್ನಡದಲ್ಲಿ ಕೆಲಸದ ವಿವರಗಳನ್ನು ಮಾತನಾಡಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ. ಕಾರ್ಮಿಕರು ಮತ್ತು ಉದ್ಯೋಗದಾತರು ಪ್ರತ್ಯೇಕವಾಗಿ ದೃಢೀಕರಿಸಿ, ಪಾವತಿ ಟ್ರ್ಯಾಕ್ ಮಾಡಿ ಮತ್ತು ದಾಖಲೆಯನ್ನು ನಿಮ್ಮ ಸಾಧನದಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿಡಿ.',
    chooseLanguage: 'ನಿಮ್ಮ ಭಾಷೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ',
    chooseRole: 'ನೀವು ವಾದವನ್ನು ಹೇಗೆ ಬಳಸುತ್ತಿದ್ದೀರಿ?',
    workerRole: 'ನಾನು ಕಾರ್ಮಿಕ',
    workerRoleDesc: 'ದಿನಗೂಲಿ ಅಥವಾ ಗಂಟೆ ದರ ದಾಖಲಿಸಿ, ನಿಯಮ ದೃಢೀಕರಿಸಿ, ಬಾಕಿ ಹಣ ನೋಡಿ ಮತ್ತು ದಾಖಲೆ ಪಡೆಯಿರಿ.',
    employerRole: 'ನಾನು ಉದ್ಯೋಗದಾತ',
    employerRoleDesc: 'ಕೆಲಸದ ವಿವರ ಸ್ಪಷ್ಟಪಡಿಸಿ, ಒಪ್ಪಂದ ದೃಢೀಕರಿಸಿ ಮತ್ತು ಭಾಗಶಃ ಅಥವಾ ಪೂರ್ಣ ಪಾವತಿ ದಾಖಲಿಸಿ.',
    listenGuide: 'ಧ್ವನಿ ಮಾರ್ಗದರ್ಶಿ ಕೇಳಿ',
    stopListening: 'ಧ್ವನಿ ನಿಲ್ಲಿಸಿ',
    startWorkspace: 'ನನ್ನ ಕಾರ್ಯಕ್ಷೇತ್ರ ತೆರೆಯಿರಿ',
    tryDemo: 'ಡೆಮೊ ಉದಾಹರಣೆ ನೋಡಿ',
    demoBannerTitle: 'ಡೆಮೊ ಮೋಡ್ ಸಕ್ರಿಯವಾಗಿದೆ — ಮಾದರಿ ದಾಖಲೆಗಳು',
    demoBannerDesc: 'ಇವು ಉದಾಹರಣೆ ದಾಖಲೆಗಳು ಮಾತ್ರ. ನಿಮ್ಮ ಸ್ವಂತ ಒಪ್ಪಂದಗಳು ಪ್ರತ್ಯೇಕವಾಗಿ ಉಳಿಯುತ್ತವೆ.',
    clearDemoBtn: 'ಡೆಮೊ ಡೇಟಾ ಅಳಿಸಿ',
    accessibilityLabel: 'ದೊಡ್ಡ ಅಕ್ಷರ ಮತ್ತು ಹೆಚ್ಚಿನ ಕಾಂಟ್ರಾಸ್ಟ್',
    nav: {
      dashboard: 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      agreements: 'ಒಪ್ಪಂದಗಳು',
      payments: 'ಪಾವತಿಗಳು',
      income: 'ಆದಾಯ ದಾಖಲೆ',
      activity: 'ಚಟುವಟಿಕೆ',
      newAgreement: 'ಹೊಸ ಒಪ್ಪಂದ',
    },
    metrics: {
      totalAgreements: 'ಒಟ್ಟು ಒಪ್ಪಂದಗಳು',
      activeAgreements: 'ಸಕ್ರಿಯ ಕೆಲಸ',
      awaitingConfirmation: 'ದೃಢೀಕರಣ ಬಾಕಿ',
      confirmedAgreements: 'ಇಬ್ಬರಿಂದಲೂ ದೃಢೀಕೃತ',
      upcomingPayments: 'ಮುಂಬರುವ ಪಾವತಿಗಳು',
      overduePayments: 'ವಿಳಂಬ ಪಾವತಿಗಳು',
      paidWages: 'ಪಾವತಿಸಿದ ಕೂಲಿ',
      outstandingWages: 'ಬಾಕಿ ಇರುವ ಕೂಲಿ',
    },
    creator: {
      title: 'ಕೂಲಿ ಒಪ್ಪಂದ ರಚಿಸಿ',
      voiceTab: 'ಮಾತನಾಡಿ (ಧ್ವನಿ)',
      guidedTab: 'ಮಾರ್ಗದರ್ಶಿ ಹಂತಗಳು',
      manualTab: 'ಪೂರ್ಣ ಫಾರ್ಮ್',
      tapToSpeak: 'ಮಾತನಾಡಲು ಒತ್ತಿರಿ',
      listeningNow: 'ಕೇಳುತ್ತಿದೆ… ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ',
      voiceNotSupported:
        'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ನೇರ ಮೈಕ್ ಗುರುತಿಸುವಿಕೆ ಬೆಂಬಲಿತವಾಗಿಲ್ಲ. ಕೆಳಗೆ ವಿವರಗಳನ್ನು ಟೈಪ್ ಮಾಡಿ — ವಾದ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಕೂಲಿ ವಿವರಗಳನ್ನು ಪಡೆಯುತ್ತದೆ.',
      voicePlaceholder:
        'ಉದಾಹರಣೆ: "ರಮೇಶ್ 6 ದಿನ ಕಟ್ಟಡ ಸಹಾಯಕರಾಗಿ 600 ರೂಪಾಯಿ ದಿನಗೂಲಿಗೆ ಕೆಲಸ ಮಾಡುತ್ತಾರೆ, ಶನಿವಾರ UPI ಮೂಲಕ ಪಾವತಿ."',
      parseTranscript: 'ಪಠ್ಯದಿಂದ ವಿವರ ತುಂಬಿ',
      aiFallbackNotice:
        'ಬಾಹ್ಯ AI API ಕೀ ಸೆಟ್ ಆಗಿಲ್ಲ (₹0 ಆಫ್‌ಲೈನ್ ಮೋಡ್ ಸಕ್ರಿಯ). ವಾದದ ಸ್ಥಳೀಯ ಪಾರ್ಸರ್ ಬಳಸಲಾಗುತ್ತಿದೆ.',
      workerName: 'ಕಾರ್ಮಿಕರ ಪೂರ್ಣ ಹೆಸರು',
      employerName: 'ಉದ್ಯೋಗದಾತ / ಮೇಸ್ತ್ರಿ ಹೆಸರು',
      workCategory: 'ಕೆಲಸದ ವಿಭಾಗ',
      workDescription: 'ಕೆಲಸದ ವಿವರ',
      wageAmount: 'ಕೂಲಿ ದರ (₹)',
      wageType: 'ಕೂಲಿ ವಿಧಾನ',
      workingDays: 'ಕೆಲಸದ ದಿನಗಳು',
      workingHours: 'ಕೆಲಸದ ಗಂಟೆಗಳು',
      startDate: 'ಪ್ರಾರಂಭ ದಿನಾಂಕ',
      endDate: 'ಮುಕ್ತಾಯ ದಿನಾಂಕ',
      paymentFrequency: 'ಪಾವತಿ ಆವರ್ತನ',
      paymentDueDate: 'ಪಾವತಿ ಅಂತಿಮ ದಿನಾಂಕ',
      paymentMethod: 'ಪಾವತಿ ವಿಧಾನ',
      location: 'ಕೆಲಸದ ಸ್ಥಳ (ಐಚ್ಛಿಕ)',
      additionalConditions: 'ಹೆಚ್ಚುವರಿ ಷರತ್ತುಗಳು (ಐಚ್ಛಿಕ)',
      clarityEngineTitle: 'ಕೂಲಿ ಸ್ಪಷ್ಟತೆ ಸಾರಾಂಶ',
      clarityCheckTitle: 'ಒಪ್ಪಂದ ಸ್ಪಷ್ಟತೆ ಪರಿಶೀಲನೆ',
      playSummary: 'ಸಾರಾಂಶ ಕೇಳಿ',
      saveDraft: 'ಕರಡು ಉಳಿಸಿ',
      createAndSend: 'ದೃಢೀಕರಣಕ್ಕಾಗಿ ಒಪ್ಪಂದ ರಚಿಸಿ',
    },
    categories: {
      construction: 'ಕಟ್ಟಡ ನಿರ್ಮಾಣ',
      domestic: 'ಮನೆ ಮತ್ತು ಆರೈಕೆ ಕೆಲಸ',
      driver: 'ಚಾಲನೆ ಮತ್ತು ಸಾರಿಗೆ',
      agriculture: 'ಕೃಷಿ ಕೂಲಿ',
      painting: 'ಪೇಂಟಿಂಗ್ ಕೆಲಸ',
      plumbing_electrical: 'ಪ್ಲಂಬಿಂಗ್ ಮತ್ತು ಎಲೆಕ್ಟ್ರಿಕಲ್',
      delivery: 'ಡೆಲಿವರಿ ಮತ್ತು ಲೋಡಿಂಗ್',
      other: 'ಇತರೆ ದಿನಗೂಲಿ ಕೆಲಸ',
    },
    wageTypes: {
      daily: 'ದಿನಗೂಲಿ',
      hourly: 'ಗಂಟೆ ದರ',
    },
    frequencies: {
      daily: 'ಪ್ರತಿದಿನ',
      weekly: 'ವಾರಕ್ಕೊಮ್ಮೆ (ಉದಾ. ಶನಿವಾರ)',
      upon_completion: 'ಕೆಲಸ ಮುಗಿದ ನಂತರ',
      monthly: 'ತಿಂಗಳಿಗೊಮ್ಮೆ',
    },
    methods: {
      cash: 'ನಗದು (Cash)',
      upi: 'ಯುಪಿಐ (UPI)',
      bank_transfer: 'ಬ್ಯಾಂಕ್ ವರ್ಗಾವಣೆ',
    },
    statuses: {
      draft: 'ಕರಡು',
      pending_worker: 'ಕಾರ್ಮಿಕರ ದೃಢೀಕರಣ ಬಾಕಿ',
      pending_employer: 'ಉದ್ಯೋಗದಾತರ ದೃಢೀಕರಣ ಬಾಕಿ',
      confirmed_by_worker: 'ಕಾರ್ಮಿಕರಿಂದ ದೃಢೀಕೃತ',
      confirmed_by_employer: 'ಉದ್ಯೋಗದಾತರಿಂದ ದೃಢೀಕೃತ',
      confirmed_by_both: 'ಇಬ್ಬರಿಂದಲೂ ದೃಢೀಕೃತ',
      modification_requested: 'ಬದಲಾವಣೆ ಕೋರಲಾಗಿದೆ',
      cancelled: 'ರದ್ದುಗೊಂಡಿದೆ',
    },
    paymentStatuses: {
      upcoming: 'ಮುಂಬರುವ',
      due: 'ಇಂದು ಪಾವತಿ ದಿನ',
      overdue: 'ವಿಳಂಬವಾಗಿದೆ',
      partially_paid: 'ಭಾಗಶಃ ಪಾವತಿ',
      paid: 'ಪೂರ್ಣ ಪಾವತಿಯಾಗಿದೆ',
    },
    protectionStatuses: {
      awaiting_confirmation: 'ಇಬ್ಬರ ದೃಢೀಕರಣಕ್ಕಾಗಿ ಕಾಯುತ್ತಿದೆ',
      confirmed: 'ದೃಢೀಕೃತ ಮತ್ತು ಸುರಕ್ಷಿತ ದಾಖಲೆ',
      payment_upcoming: 'ಪಾವತಿ ನಿಗದಿಯಾಗಿದೆ',
      payment_overdue: 'ಪಾವತಿ ವಿಳಂಬ — ಸಹಾಯ ಲಭ್ಯವಿದೆ',
      partial_payment: 'ಭಾಗಶಃ ಪಾವತಿ ದಾಖಲಾಗಿದೆ',
      payment_completed: 'ಪಾವತಿ ಪೂರ್ಣಗೊಂಡಿದೆ',
    },
    actions: {
      confirmWorker: 'ಕಾರ್ಮಿಕರಾಗಿ ದೃಢೀಕರಿಸಿ',
      confirmEmployer: 'ಉದ್ಯೋಗದಾತರಾಗಿ ದೃಢೀಕರಿಸಿ',
      requestModification: 'ಬದಲಾವಣೆ ಕೇಳಿ',
      cancelAgreement: 'ಒಪ್ಪಂದ ರದ್ದುಮಾಡಿ',
      logPayment: 'ಪಾವತಿ ದಾಖಲಿಸಿ',
      sendReminder: 'ಜ್ಞಾಪನೆ ರಚಿಸಿ',
      generateDispute: 'ದೂರು ಸಹಾಯ ಕರಡು',
      share: 'ಹಂಚಿಕೊಳ್ಳಿ',
      print: 'ಪ್ರಿಂಟ್ ಮಾಡಿ',
      download: 'ಡೌನ್‌ಲೋಡ್',
      close: 'ಮುಚ್ಚಿ',
      edit: 'ತಿದ್ದುಪಡಿ',
      delete: 'ಅಳಿಸಿ',
      exportBackup: 'JSON ಬ್ಯಾಕಪ್ ರಫ್ತು',
      importBackup: 'ಬ್ಯಾಕಪ್ ಮರುಸ್ಥಾಪಿಸಿ',
      downloadCsv: 'CSV ದಾಖಲೆ ಡೌನ್‌ಲೋಡ್',
    },
    guideScript:
      'ವಾದಕ್ಕೆ ಸ್ವಾಗತ. ವಾದವು ಮಾತಿನ ಕೆಲಸದ ಭರವಸೆಗಳನ್ನು ಸ್ಪಷ್ಟ ಡಿಜಿಟಲ್ ದಾಖಲೆಗಳಾಗಿ ಬದಲಾಯಿಸುತ್ತದೆ. ನಿಮ್ಮ ಪಾತ್ರವನ್ನು ಆಯ್ಕೆಮಾಡಿ, ದಿನಗೂಲಿ ಮತ್ತು ಕೆಲಸದ ದಿನಗಳನ್ನು ಹೇಳಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ, ಮತ್ತು ಇಬ್ಬರೂ ಪ್ರತ್ಯೇಕವಾಗಿ ದೃಢೀಕರಿಸಿ.',
  },
};
