// src/i18n/translations.js
// All UI text translations for Hindi, English, Marathi, Telugu

export const LANGUAGES = [
  {
    code: 'en',
    label: 'English',
    nativeLabel: 'English',
    ttsLang: 'en-IN',
    flag: '🇮🇳',
    dir: 'ltr',
  },
  {
    code: 'hi',
    label: 'Hindi',
    nativeLabel: 'हिंदी',
    ttsLang: 'hi-IN',
    flag: '🇮🇳',
    dir: 'ltr',
  },
  {
    code: 'mr',
    label: 'Marathi',
    nativeLabel: 'मराठी',
    ttsLang: 'mr-IN',
    flag: '🇮🇳',
    dir: 'ltr',
  },
  {
    code: 'te',
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    ttsLang: 'te-IN',
    flag: '🇮🇳',
    dir: 'ltr',
  },
];

export const T = {
  // ── App / Navbar ──────────────────────────────────────────────────────────
  appTagline: {
    en: 'Offline-First Emergency Audio Guidance & Medicine Visualizer',
    hi: 'ऑफ़लाइन आपातकालीन वॉयस एवं मेडिकल आईडी इंजन',
    mr: 'ऑफलाइन आपत्कालीन ऑडिओ मार्गदर्शन आणि औषध व्हिज्युअलायझर',
    te: 'ఆఫ్‌లైన్ అత్యవసర ఆడియో మార్గదర్శకత్వం మరియు మెడిసిన్ విజువలైజర్',
  },
  offlineBadge: {
    en: '100% Offline Ready (IndexedDB)',
    hi: '100% ऑफ़लाइन तैयार (IndexedDB)',
    mr: '100% ऑफलाइन तयार (IndexedDB)',
    te: '100% ఆఫ్‌లైన్ సిద్ధంగా ఉంది (IndexedDB)',
  },
  supervisorBrief: {
    en: 'Supervisor Brief',
    hi: 'पर्यवेक्षक संक्षेप',
    mr: 'पर्यवेक्षक सारांश',
    te: 'పర్యవేక్షక సారాంశం',
  },
  sosBtnLabel: {
    en: 'SOS Emergency',
    hi: 'SOS आपातकाल',
    mr: 'SOS आपत्काल',
    te: 'SOS అత్యవసరం',
  },

  // ── Tab labels ────────────────────────────────────────────────────────────
  tab1: {
    en: '1. Voice Guide (Audio First Aid)',
    hi: '1. वॉयस गाइड (Audio First Aid)',
    mr: '1. व्हॉइस गाइड (ऑडिओ प्रथमोपचार)',
    te: '1. వాయిస్ గైడ్ (ఆడియో ప్రథమ చికిత్స)',
  },
  tab2: {
    en: '2. Medical ID & QR (Emergency Profile)',
    hi: '2. मेडिकल ID & QR (आपातकालीन प्रोफ़ाइल)',
    mr: '2. मेडिकल ID & QR (आपत्कालीन प्रोफाइल)',
    te: '2. మెడికల్ ID & QR (అత్యవసర ప్రొఫైల్)',
  },
  tab3: {
    en: '3. Medicine Scanner (Prescription OCR)',
    hi: '3. पर्ची स्कैनर (Medicine OCR)',
    mr: '3. प्रिस्क्रिप्शन स्कॅनर (OCR)',
    te: '3. మెడిసిన్ స్కానర్ (Prescription OCR)',
  },
  tab4: {
    en: '4. Helplines & Hospitals',
    hi: '4. हेल्पलाइन & अस्पताल',
    mr: '4. हेल्पलाइन & रुग्णालये',
    te: '4. హెల్ప్‌లైన్లు & ఆసుపత్రులు',
  },
  tab6: {
    en: '6. Wound Check',
    hi: '6. घाव जाँच',
    mr: '6. जखम तपासणी',
    te: '6. గాయం తనిఖీ',
  },
  tab5: {
    en: '5. Symptom Checker',
    hi: '5. लक्षण जाँच',
    mr: '5. लक्षण तपासणी',
    te: '5. లక్షణాల తనిఖీ',
  },

  // ── Voice Guide ────────────────────────────────────────────────────────────
  voiceGuideTitle: {
    en: 'Voice Guide (Offline Voice Guidance Engine)',
    hi: 'वॉयस गाइड (Offline Voice Guidance Engine)',
    mr: 'व्हॉइस गाइड (ऑफलाइन व्हॉइस मार्गदर्शन)',
    te: 'వాయిస్ గైడ్ (ఆఫ్‌లైన్ వాయిస్ గైడెన్స్ ఇంజిన్)',
  },
  voiceGuideSubtitle: {
    en: 'Survey-backed priority First Aid protocols',
    hi: 'सर्वेक्षण आधारित प्राथमिकता प्राथमिक चिकित्सा प्रोटोकॉल',
    mr: 'सर्वेक्षण-आधारित प्राथमिकता प्रथमोपचार प्रोटोकॉल',
    te: 'సర్వే-ఆధారిత ప్రాధాన్యత ప్రథమ చికిత్స విధానాలు',
  },
  detailedMode: {
    en: 'Detailed Guide',
    hi: 'गहन गाइड (Detailed)',
    mr: 'सविस्तर मार्गदर्शन',
    te: 'వివరణాత్మక గైడ్',
  },
  rapidMode: {
    en: 'Rapid Action Mode',
    hi: 'त्वरित मोड (Rapid Action)',
    mr: 'जलद कृती मोड',
    te: 'శీఘ్ర చర్య మోడ్',
  },
  detailedModeActive: {
    en: 'Detailed mode active: Step-by-step instructions with full warnings will be narrated.',
    hi: 'गहन गाइड सक्रिय: विस्तृत चरण-दर-चरण निर्देश एवं सावधानियां सुनाई जाएंगी।',
    mr: 'सविस्तर मोड सक्रिय: सविस्तर पायऱ्यांचे मार्गदर्शन केले जाईल.',
    te: 'వివరణాత్మక మోడ్ సక్రియంగా ఉంది: దశల వారీ సూచనలు వినిపించబడతాయి.',
  },
  rapidModeActive: {
    en: 'Rapid mode active: Only the immediate one-line action will be spoken at fast pace.',
    hi: 'त्वरित मोड सक्रिय: केवल तुरंत करने योग्य निर्देश तेज गति में पढ़े जाएंगे।',
    mr: 'जलद मोड सक्रिय: फक्त त्वरित एक-ओळीची कृती सांगितली जाईल.',
    te: 'శీఘ్ర మోడ్ సక్రియంగా ఉంది: తక్షణ ఒక-వాక్య చర్య వేగంగా చెప్పబడుతుంది.',
  },
  searchPlaceholder: {
    en: 'Search procedures (e.g. fracture, CPR, burns)...',
    hi: 'खोजें (e.g. फ्रैक्चर, सीपीआर, जलना)...',
    mr: 'शोधा (उदा. फ्रॅक्चर, CPR, जळणे)...',
    te: 'వెతకండి (ఉదా. పగుళ్లు, CPR, కాలిన గాయాలు)...',
  },
  procedureListTitle: {
    en: 'Emergency Procedures',
    hi: 'आपातकालीन प्रक्रियाएं',
    mr: 'आपत्कालीन प्रक्रिया',
    te: 'అత్యవసర విధానాలు',
  },
  playBtn: {
    en: 'Play',
    hi: 'सुनें',
    mr: 'ऐका',
    te: 'వినండి',
  },
  stopBtn: {
    en: 'Stop',
    hi: 'रुकें',
    mr: 'थांबा',
    te: 'ఆపు',
  },
  playVoiceBtn: {
    en: 'Play Voice Instructions',
    hi: 'वॉयस निर्देश चालू करें',
    mr: 'व्हॉइस सूचना सुरू करा',
    te: 'వాయిస్ సూచనలు ప్రారంభించండి',
  },
  stopVoiceBtn: {
    en: 'Stop Voice',
    hi: 'ऑडियो बंद करें',
    mr: 'ऑडिओ थांबवा',
    te: 'వాయిస్ ఆపు',
  },
  rapidActionLabel: {
    en: 'Rapid Action',
    hi: 'त्वरित कार्यवाही',
    mr: 'त्वरित कृती',
    te: 'శీఘ్ర చర్య',
  },
  stepsLabel: {
    en: 'Step-by-Step Instructions',
    hi: 'चरण-दर-चरण निर्देश',
    mr: 'चरण-दर-चरण सूचना',
    te: 'దశల వారీ సూచనలు',
  },
  warningsLabel: {
    en: 'Critical Warnings (DO NOT DO)',
    hi: 'सावधानियां (यह न करें)',
    mr: 'महत्त्वाच्या सावधगिरी (हे करू नका)',
    te: 'నిర్ణాయక హెచ్చరికలు (ఇవి చేయవద్దు)',
  },
  cprBpmTitle: {
    en: 'CPR 105 BPM Metronome Beats',
    hi: 'CPR 105 BPM मेट्रोनोम बीट्स',
    mr: 'CPR 105 BPM मेट्रोनोम बीट्स',
    te: 'CPR 105 BPM మెట్రోనోమ్ బీట్లు',
  },
  cprBpmSub: {
    en: 'Correct chest compression rhythm (100–120/min)',
    hi: 'छाती दबाने की सही गति (100-120 प्रति मिनट)',
    mr: 'योग्य छाती दाबण्याची लय (100-120 प्रति मिनट)',
    te: 'సరైన వక్ష:స్థల సంపీడన లయ (100-120/నిమిషం)',
  },
  pushNow: {
    en: 'PUSH NOW (105 BPM)',
    hi: 'अभी दबाएं (105 BPM)',
    mr: 'आता दाबा (105 BPM)',
    te: 'ఇప్పుడు నెట్టండి (105 BPM)',
  },

  // ── Medical ID Form ───────────────────────────────────────────────────────
  medIdTitle: {
    en: 'Emergency Medical ID & QR (Emergency Profile)',
    hi: 'आपातकालीन मेडिकल ID & QR (Emergency Profile)',
    mr: 'आपत्कालीन मेडिकल ID & QR (आपत्कालीन प्रोफाइल)',
    te: 'అత్యవసర మెడికల్ ID & QR (అత్యవసర ప్రొఫైల్)',
  },
  medIdSubtitle: {
    en: '100% Offline IndexedDB Storage & Scannable QR for First Responders',
    hi: '100% Offline IndexedDB Data Storage & Scannable QR for First Responders',
    mr: '100% ऑफलाइन IndexedDB स्टोरेज आणि स्कॅन करण्यायोग्य QR',
    te: '100% ఆఫ్‌లైన్ IndexedDB స్టోరేజ్ & స్కాన్ చేయదగిన QR',
  },
  demoFill: {
    en: 'Fill Demo Data',
    hi: 'Demo Data भरें',
    mr: 'डेमो डेटा भरा',
    te: 'డెమో డేటా నింపండి',
  },
  fieldName: {
    en: 'Full Name',
    hi: 'पूरा नाम',
    mr: 'पूर्ण नाव',
    te: 'పూర్తి పేరు',
  },
  fieldBloodGroup: {
    en: 'Blood Group',
    hi: 'ब्लड ग्रुप',
    mr: 'रक्तगट',
    te: 'రక్త సమూహం',
  },
  fieldPrimaryContact: {
    en: 'Primary ICE Contact',
    hi: 'प्राथमिक आपातकालीन नंबर',
    mr: 'प्राथमिक ICE संपर्क',
    te: 'ప్రాథమిక ICE సంప్రదింపు',
  },
  fieldSecondaryContact: {
    en: 'Secondary Contact',
    hi: 'द्वितीयक संपर्क',
    mr: 'दुय्यम संपर्क',
    te: 'ద్వితీయ సంప్రదింపు',
  },
  fieldChronic: {
    en: 'Chronic Conditions (BP / Diabetes / Heart)',
    hi: 'पुरानी बीमारियां (बीपी / डायबिटीज / दिल)',
    mr: 'जुनाट आजार (BP / मधुमेह / हृदय)',
    te: 'దీర్ఘకాలిక పరిస్థితులు (BP / మధుమేహం / హృదయం)',
  },
  fieldAllergies: {
    en: 'Allergies',
    hi: 'एलर्जी',
    mr: 'ॲलर्जी',
    te: 'అలర్జీలు',
  },
  fieldMedications: {
    en: 'Current Medications',
    hi: 'वर्तमान दवाएं',
    mr: 'सध्याची औषधे',
    te: 'ప్రస్తుత మందులు',
  },
  fieldOrganDonor: {
    en: 'Organ Donor Status',
    hi: 'अंगदाता स्थिति',
    mr: 'अवयव दाता स्थिती',
    te: 'అవయవ దాత స్థితి',
  },
  fieldHealthId: {
    en: 'ABHA / Health Insurance ID',
    hi: 'ABHA / बीमा आईडी',
    mr: 'ABHA / आरोग्य ID',
    te: 'ABHA / ఆరోగ్య ID',
  },
  saveBtn: {
    en: 'Save Offline to IndexedDB',
    hi: 'ऑफ़लाइन सुरक्षित करें (IndexedDB)',
    mr: 'ऑफलाइन जतन करा (IndexedDB)',
    te: 'ఆఫ్‌లైన్‌లో సేవ్ చేయండి (IndexedDB)',
  },
  saveSuccess: {
    en: 'Medical ID saved 100% offline to IndexedDB!',
    hi: 'Medical ID को IndexedDB में 100% offline सुरक्षित किया!',
    mr: 'मेडिकल ID IndexedDB मध्ये 100% ऑफलाइन जतन केला!',
    te: 'మెడికల్ ID IndexedDB లో 100% ఆఫ్‌లైన్‌లో సేవ్ చేయబడింది!',
  },
  qrTitle: {
    en: 'Emergency QR Code',
    hi: 'आपातकालीन QR कोड',
    mr: 'आपत्कालीन QR कोड',
    te: 'అత్యవసర QR కోడ్',
  },
  qrSub: {
    en: 'First responders can scan this to access medical data offline.',
    hi: 'प्रथम प्रतिक्रियादाता कैमरा से स्कैन कर मेडिकल जानकारी देख सकते हैं।',
    mr: 'प्रथम प्रतिसाद देणारे हे स्कॅन करून वैद्यकीय माहिती पाहू शकतात.',
    te: 'మొదటి స్పందనకర్తలు స్కాన్ చేసి వైద్య డేటా చూడవచ్చు.',
  },
  sosAlertTitle: {
    en: 'SOS Emergency Alert',
    hi: 'SOS आपातकालीन अलर्ट',
    mr: 'SOS आपत्कालीन सूचना',
    te: 'SOS అత్యవసర హెచ్చరిక',
  },
  attachGps: {
    en: 'Attach GPS Location',
    hi: 'GPS लोकेशन संलग्न करें',
    mr: 'GPS स्थान जोडा',
    te: 'GPS స్థానాన్ని జోడించండి',
  },
  whatsappSos: {
    en: 'Send WhatsApp SOS',
    hi: 'WhatsApp SOS भेजें',
    mr: 'WhatsApp SOS पाठवा',
    te: 'WhatsApp SOS పంపండి',
  },
  smsSos: {
    en: 'Send SMS SOS',
    hi: 'SMS SOS भेजें',
    mr: 'SMS SOS पाठवा',
    te: 'SMS SOS పంపండి',
  },

  // ── OCR Scanner ───────────────────────────────────────────────────────────
  ocrTitle: {
    en: 'Medicine Scanner (Offline Prescription OCR Parser)',
    hi: 'दवा पर्ची स्कैनर (Offline Medicine OCR Parser)',
    mr: 'औषध स्कॅनर (ऑफलाइन प्रिस्क्रिप्शन OCR)',
    te: 'మెడిసిన్ స్కానర్ (ఆఫ్‌లైన్ ప్రిస్క్రిప్షన్ OCR)',
  },
  ocrSubtitle: {
    en: 'Tesseract WebAssembly Engine for Offline Indian Prescription Parsing',
    hi: 'Tesseract WebAssembly Engine for Offline Indian Prescription Parsing',
    mr: 'Tesseract WebAssembly इंजिन ऑफलाइन प्रिस्क्रिप्शन पार्सिंगसाठी',
    te: 'ఆఫ్‌లైన్ ప్రిస్క్రిప్షన్ పార్సింగ్ కోసం Tesseract WebAssembly ఇంజిన్',
  },
  presetLabel: {
    en: 'Choose a Demo Preset Prescription for Presentation:',
    hi: 'प्रेजेंटेशन के लिए नमूना पर्ची चुनें:',
    mr: 'सादरीकरणासाठी नमुना प्रिस्क्रिप्शन निवडा:',
    te: 'ప్రజెంటేషన్ కోసం డెమో ప్రిస్క్రిప్షన్ నమూనా ఎంచుకోండి:',
  },
  uploadLabel: {
    en: 'Upload or capture a medicine photo',
    hi: 'दवा की फोटो अपलोड करें या खींचें',
    mr: 'औषधाचा फोटो अपलोड करा किंवा काढा',
    te: 'మెడిసిన్ ఫోటో అప్‌లోడ్ చేయండి లేదా తీయండి',
  },
  scanningLabel: {
    en: 'Scanning locally with Tesseract WASM',
    hi: 'Tesseract WASM से स्कैन हो रहा है',
    mr: 'Tesseract WASM ने स्थानिकरित्या स्कॅन होत आहे',
    te: 'Tesseract WASM తో స్థానికంగా స్కాన్ అవుతోంది',
  },
  dosageLabel: {
    en: 'Dosage Frequency',
    hi: 'खुराक (Dosage Frequency)',
    mr: 'खुराक वारंवारिता',
    te: 'మోతాదు పౌనఃపున్యం',
  },
  timingLabel: {
    en: 'Timing',
    hi: 'समय (Timing)',
    mr: 'वेळ',
    te: 'సమయం',
  },
  strengthLabel: {
    en: 'Strength',
    hi: 'मात्रा (Strength)',
    mr: 'शक्ती',
    te: 'శక్తి',
  },
  durationLabel: {
    en: 'Duration',
    hi: 'अवधि (Duration)',
    mr: 'कालावधी',
    te: 'వ్యవధి',
  },
  voiceReadout: {
    en: 'Voice Readout',
    hi: 'खुराक की आवाज़ सुनें',
    mr: 'व्हॉइस वाचन',
    te: 'వాయిస్ రీడ్‌అవుట్',
  },
  speaking: {
    en: 'Speaking...',
    hi: 'बोल रहा है...',
    mr: 'बोलत आहे...',
    te: 'మాట్లాడుతోంది...',
  },
  historyTitle: {
    en: 'Saved Scan History (IndexedDB)',
    hi: 'पिछले स्कैन इतिहास (IndexedDB)',
    mr: 'जतन केलेला स्कॅन इतिहास (IndexedDB)',
    te: 'సేవ్ చేసిన స్కాన్ చరిత్ర (IndexedDB)',
  },
  emptyOcr: {
    en: 'Select a demo prescription above or upload a medicine photo.',
    hi: 'ऊपर से कोई भी नमूना पर्ची चुनें या अपनी दवा की फोटो अपलोड करें।',
    mr: 'वरून नमुना प्रिस्क्रिप्शन निवडा किंवा औषधाचा फोटो अपलोड करा.',
    te: 'పైనుండి డెమో ప్రిస్క్రిప్షన్ ఎంచుకోండి లేదా మెడిసిన్ ఫోటో అప్‌లోడ్ చేయండి.',
  },

  // ── Hospital Directory ────────────────────────────────────────────────────
  hospitalTitle: {
    en: 'Helplines & Emergency Hospitals (Offline Directory)',
    hi: 'हेल्पलाइन & आपातकालीन अस्पताल (Offline Directory)',
    mr: 'हेल्पलाइन & आपत्कालीन रुग्णालये (ऑफलाइन डायरेक्टरी)',
    te: 'హెల్ప్‌లైన్లు & అత్యవసర ఆసుపత్రులు (ఆఫ్‌లైన్ డైరెక్టరీ)',
  },
  hospitalSubtitle: {
    en: 'One-tap call dial and 24x7 Emergency Hospital Directory',
    hi: 'वन-टैप कॉल डायल एवं 24x7 आपातकालीन अस्पताल निर्देशिका',
    mr: 'एक-टॅप कॉल डायल आणि 24x7 आपत्कालीन रुग्णालय डायरेक्टरी',
    te: 'వన్-టాప్ కాల్ డయల్ మరియు 24x7 అత్యవసర ఆసుపత్రి డైరెక్టరీ',
  },
  helplineHeading: {
    en: '24x7 National Emergency Helplines',
    hi: '24x7 राष्ट्रीय हेल्पलाइन नंबर',
    mr: '24x7 राष्ट्रीय आपत्कालीन हेल्पलाइन',
    te: '24x7 జాతీయ అత్యవసర హెల్ప్‌లైన్లు',
  },
  callBtn: {
    en: 'Call',
    hi: 'कॉल करें',
    mr: 'कॉल करा',
    te: 'కాల్ చేయండి',
  },
  hospitalHeading: {
    en: 'Nearest 24x7 Emergency Hospitals & Trauma Centers',
    hi: 'निकटतम 24x7 आपातकालीन अस्पताल & ट्रॉमा सेंटर',
    mr: 'जवळचे 24x7 आपत्कालीन रुग्णालये आणि ट्रॉमा सेंटर',
    te: 'సమీప 24x7 అత్యవసర ఆసుపత్రులు & ట్రామా సెంటర్లు',
  },
  searchHospital: {
    en: 'Search hospital or area...',
    hi: 'अस्पताल या स्थान खोजें...',
    mr: 'रुग्णालय किंवा क्षेत्र शोधा...',
    te: 'ఆసుపత్రి లేదా ప్రాంతం వెతకండి...',
  },
  directionsBtn: {
    en: 'Directions (Maps)',
    hi: 'दिशा-निर्देश (Maps)',
    mr: 'दिशा (Maps)',
    te: 'దిశలు (Maps)',
  },
  allTypes: {
    en: 'All Types',
    hi: 'सभी अस्पताल',
    mr: 'सर्व प्रकार',
    te: 'అన్ని రకాలు',
  },

  // ── SOS Modal ─────────────────────────────────────────────────────────────
  sosModalTitle: {
    en: 'Emergency SOS Dial',
    hi: 'आपातकालीन SOS डायल',
    mr: 'आपत्कालीन SOS डायल',
    te: 'అత్యవసర SOS డయల్',
  },
  sosModalSub: {
    en: 'Dial immediately for emergency medical assistance',
    hi: 'तत्काल चिकित्सा सहायता के लिए डायल करें',
    mr: 'त्वरित वैद्यकीय मदतीसाठी डायल करा',
    te: 'అత్యవసర వైద్య సహాయం కోసం వెంటనే డయల్ చేయండి',
  },
  closeBtn: {
    en: 'Close',
    hi: 'बंद करें',
    mr: 'बंद करा',
    te: 'మూసివేయండి',
  },

  // ── Footer ────────────────────────────────────────────────────────────────
  footerBrand: {
    en: 'MedVani Engine — Offline-First Emergency Response & Medicine Parsing',
    hi: 'MedVani Engine — ऑफ़लाइन आपातकालीन प्रतिक्रिया और मेडिसिन पार्सिंग',
    mr: 'MedVani Engine — ऑफलाइन आपत्कालीन प्रतिसाद आणि औषध विश्लेषण',
    te: 'MedVani Engine — ఆఫ్‌లైన్ అత్యవసర ప్రతిస్పందన & మెడిసిన్ పార్సింగ్',
  },
  footerNote: {
    en: 'Designed for zero-network emergency readiness & first responders across India.',
    hi: 'शून्य-नेटवर्क आपातकाल तैयारी और भारत भर में प्रथम प्रतिक्रियादाताओं के लिए।',
    mr: 'शून्य-नेटवर्क आपत्कालीन तयारी आणि भारतातील प्रथम प्रतिसाद देणाऱ्यांसाठी.',
    te: 'సున్నా-నెట్‌వర్క్ అత్యవసర సంసిద్ధత మరియు భారతదేశంలో మొదటి స్పందనకర్తల కోసం రూపొందించబడింది.',
  },

  // ── Language Selector Screen ──────────────────────────────────────────────
  langSelectTitle: {
    en: 'Welcome to MedVani',
    hi: 'MedVani में आपका स्वागत है',
    mr: 'MedVani मध्ये आपले स्वागत आहे',
    te: 'MedVani కి స్వాగతం',
  },
  langSelectSub: {
    en: 'Please choose your preferred language to continue.',
    hi: 'कृपया जारी रखने के लिए अपनी भाषा चुनें।',
    mr: 'कृपया पुढे जाण्यासाठी आपली भाषा निवडा.',
    te: 'దయచేసి కొనసాగడానికి మీ భాషను ఎంచుకోండి.',
  },
  langContinueBtn: {
    en: 'Continue',
    hi: 'जारी रखें',
    mr: 'पुढे जा',
    te: 'కొనసాగించు',
  },
  changeLang: {
    en: 'Change Language',
    hi: 'भाषा बदलें',
    mr: 'भाषा बदला',
    te: 'భాష మార్చండి',
  },

  // ── Offline voice notice, CPR beat button, safety disclaimer ──────────────
  voiceOfflineWarning: {
    en: 'Voice for this language may not work without internet on this phone. If you hear nothing, follow the steps shown on screen.',
    hi: 'इस फ़ोन पर इस भाषा की आवाज़ बिना इंटरनेट के शायद काम न करे। अगर आवाज़ न आए, तो स्क्रीन पर दिखे चरणों का पालन करें।',
    mr: 'या फोनवर या भाषेतील आवाज इंटरनेटशिवाय कदाचित चालणार नाही. आवाज न आल्यास स्क्रीनवर दिसणाऱ्या पायऱ्या पाळा.',
    te: 'ఈ ఫోన్‌లో ఈ భాష వాయిస్ ఇంటర్నెట్ లేకుండా పని చేయకపోవచ్చు. శబ్దం రాకపోతే, స్క్రీన్‌పై చూపిన దశలను అనుసరించండి.',
  },
  metronomeStart: {
    en: 'Start beat only (sound + vibration)',
    hi: 'सिर्फ़ बीट चालू करें (आवाज़ + कंपन)',
    mr: 'फक्त बीट सुरू करा (आवाज + कंपन)',
    te: 'బీట్ మాత్రమే ప్రారంభించండి (శబ్దం + వైబ్రేషన్)',
  },
  metronomeStop: {
    en: 'Stop beat',
    hi: 'बीट बंद करें',
    mr: 'बीट बंद करा',
    te: 'బీట్ ఆపండి',
  },
  disclaimerText: {
    en: 'MedVani gives first-aid guidance only. It does not replace a doctor. In an emergency, call 112 or 108 first.',
    hi: 'MedVani केवल प्राथमिक उपचार की जानकारी देता है। यह डॉक्टर का विकल्प नहीं है। आपातकाल में पहले 112 या 108 पर कॉल करें।',
    mr: 'MedVani फक्त प्रथमोपचाराची माहिती देते. हे डॉक्टरांना पर्याय नाही. आणीबाणीत आधी 112 किंवा 108 वर कॉल करा.',
    te: 'MedVani ప్రథమ చికిత్స మార్గదర్శకత్వం మాత్రమే ఇస్తుంది. ఇది వైద్యునికి ప్రత్యామ్నాయం కాదు. అత్యవసర పరిస్థితిలో ముందుగా 112 లేదా 108 కి కాల్ చేయండి.',
  },
  disclaimerDismiss: {
    en: 'Got it',
    hi: 'ठीक है',
    mr: 'ठीक आहे',
    te: 'సరే',
  },
};

// Helper to get translated string
export function t(key, langCode) {
  const entry = T[key];
  if (!entry) return key;
  return entry[langCode] || entry['en'] || key;
}
