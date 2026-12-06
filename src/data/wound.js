// src/data/wound.js
// Content for the guided Wound Check (English + Hindi).
// NOTE: written from standard first-aid guidance, NOT reviewed by a doctor. Have it reviewed before real use.

export const CAUSES = [
  { id: 'cut', icon: '🔪', en: 'Cut (knife, glass, blade)', hi: 'कट (चाकू, काँच, ब्लेड)', typeEn: 'Cut / laceration', typeHi: 'कट / चीरा' },
  { id: 'scrape', icon: '🩹', en: 'Scrape or graze (fall, road)', hi: 'खरोंच (गिरने, सड़क से)', typeEn: 'Scrape / abrasion', typeHi: 'खरोंच' },
  { id: 'burn', icon: '🔥', en: 'Burn or scald (fire, hot liquid, steam)', hi: 'जलना (आग, गर्म तरल, भाप)', typeEn: 'Burn / scald', typeHi: 'जलना' },
  { id: 'burn_special', icon: '⚡', en: 'Chemical or electric burn', hi: 'केमिकल या बिजली से जलना', typeEn: 'Chemical / electrical burn', typeHi: 'केमिकल / बिजली से जलना' },
  { id: 'bruise', icon: '🟣', en: 'Bruise or swelling (a blow, skin not broken)', hi: 'नील / सूजन (चोट, त्वचा नहीं कटी)', typeEn: 'Bruise / blunt injury', typeHi: 'नील / अंदरूनी चोट' },
  { id: 'puncture', icon: '📍', en: 'Puncture (nail, needle, thorn)', hi: 'चुभना (कील, सुई, काँटा)', typeEn: 'Puncture wound', typeHi: 'चुभने का घाव' },
  { id: 'stab', icon: '🗡️', en: 'Stab or deep penetrating wound', hi: 'छुरा / गहरा घाव', typeEn: 'Stab / penetrating wound', typeHi: 'छुरा / गहरा घाव' },
  { id: 'animal_bite', icon: '🐕', en: 'Animal bite or scratch (dog, cat, monkey)', hi: 'जानवर का काटना / नाखून (कुत्ता, बिल्ली, बंदर)', typeEn: 'Animal bite / scratch', typeHi: 'जानवर का काटना / खरोंच' },
  { id: 'snakebite', icon: '🐍', en: 'Snakebite', hi: 'साँप का काटना', typeEn: 'Snakebite', typeHi: 'साँप का काटना' },
];

export const LOCATIONS = [
  { id: 'other', en: 'Arm, leg, back or elsewhere', hi: 'बाँह, पैर, पीठ या कहीं और' },
  { id: 'hand_foot_joint', en: 'Hand, foot, fingers or over a joint', hi: 'हाथ, पैर, उँगलियाँ या जोड़' },
  { id: 'face_eyes', en: 'Face, head or eyes', hi: 'चेहरा, सिर या आँखें' },
  { id: 'genitals', en: 'Private parts', hi: 'गुप्तांग' },
  { id: 'neck_chest_abdomen', en: 'Neck, chest or belly', hi: 'गर्दन, सीना या पेट' },
];

// yes/no questions; `causes` limits where the question is shown (omitted = all)
export const QUESTIONS = [
  { id: 'heavyBleeding', en: 'Is the bleeding heavy, spurting, or not stopping after 10 minutes of firm pressure?', hi: 'क्या खून बहुत तेज़ है, फुहार जैसा है, या 10 मिनट दबाने पर भी नहीं रुक रहा?', causes: ['cut', 'scrape', 'puncture', 'stab', 'animal_bite'] },
  { id: 'deep', en: 'Is the wound deep or gaping? (yellow fat, muscle or bone visible, or the edges will not stay together)', hi: 'क्या घाव गहरा या खुला है? (पीली चर्बी, माँस या हड्डी दिख रही है, या किनारे जुड़ नहीं रहे)', causes: ['cut', 'scrape', 'puncture', 'animal_bite'] },
  { id: 'whiteOrCharred', en: 'Is any burnt skin white, leathery, brown or black, or numb?', hi: 'क्या जली त्वचा सफ़ेद, चमड़े जैसी, भूरी, काली या सुन्न है?', causes: ['burn'] },
  { id: 'blisters', en: 'Are there blisters?', hi: 'क्या छाले पड़े हैं?', causes: ['burn'] },
  { id: 'largerThanPalm', en: "Is the injured area bigger than the person's palm?", hi: 'क्या घायल हिस्सा व्यक्ति की हथेली से बड़ा है?', causes: ['scrape', 'burn', 'bruise'] },
  { id: 'foreignObject', en: 'Is there dirt, glass, gravel or an object stuck in the wound?', hi: 'क्या घाव में मिट्टी, काँच, कंकड़ या कोई चीज़ फँसी है?', causes: ['cut', 'scrape', 'puncture'] },
  { id: 'dirtyCause', en: 'Was it caused by a rusty or dirty object, soil, or farm/animal waste?', hi: 'क्या यह जंग लगी या गंदी चीज़, मिट्टी या खेत/जानवर की गंदगी से हुआ?', causes: ['cut', 'scrape', 'puncture', 'burn'] },
  { id: 'numbness', en: 'Is there numbness, tingling, or can a finger/toe/limb not be moved properly?', hi: 'क्या सुन्नपन, झनझनाहट है, या उँगली/पैर/अंग ठीक से नहीं हिल रहा?', causes: ['cut', 'puncture', 'stab', 'bruise', 'animal_bite'] },
  { id: 'cannotUse', en: 'Can the person not put weight on it or use it, or does the limb look bent or out of shape?', hi: 'क्या व्यक्ति उस पर वज़न नहीं डाल पा रहा / उसे इस्तेमाल नहीं कर पा रहा, या अंग मुड़ा/बेढंगा दिख रहा है?', causes: ['bruise'] },
  { id: 'redSpreading', en: 'Is the skin around it getting more red, warm, swollen or painful over time?', hi: 'क्या आसपास की त्वचा समय के साथ ज़्यादा लाल, गर्म, सूजी या दर्दभरी हो रही है?', causes: ['cut', 'scrape', 'burn', 'puncture', 'animal_bite'] },
  { id: 'pus', en: 'Is there pus or a bad smell?', hi: 'क्या मवाद या बदबू है?', causes: ['cut', 'scrape', 'burn', 'puncture', 'animal_bite'] },
  { id: 'redStreaks', en: 'Are there red streaks going away from the wound?', hi: 'क्या घाव से दूर जाती लाल लकीरें दिख रही हैं?', causes: ['cut', 'scrape', 'burn', 'puncture', 'animal_bite'] },
  { id: 'fever', en: 'Does the person have a fever or chills?', hi: 'क्या व्यक्ति को बुखार या कंपकंपी है?', causes: ['cut', 'scrape', 'burn', 'puncture', 'animal_bite', 'stab'] },
];

export const TETANUS = [
  { id: 'recent', en: 'Within the last 5 years', hi: 'पिछले 5 साल में' },
  { id: 'mid', en: '5 to 10 years ago', hi: '5 से 10 साल पहले' },
  { id: 'old', en: 'More than 10 years ago', hi: '10 साल से ज़्यादा पहले' },
  { id: 'unsure', en: 'Never, or not sure', hi: 'कभी नहीं लगा, या याद नहीं' },
];

export const FIRST_AID = {
  cut: [
    { en: 'Press firmly on the cut with a clean cloth for 10 minutes without lifting. Raise the injured part if you can.', hi: 'साफ़ कपड़े से कट को 10 मिनट तक बिना हटाए कसकर दबाएं। हो सके तो घायल हिस्सा ऊपर रखें।' },
    { en: 'When the bleeding stops, rinse gently under clean running water. Do not scrub deep into the wound.', hi: 'खून रुकने पर साफ़ बहते पानी से धीरे से धोएं। घाव के अंदर रगड़ें नहीं।' },
    { en: 'Cover with a clean dressing. Do not put turmeric, toothpaste, ghee, coffee powder or soil on it.', hi: 'साफ़ पट्टी से ढकें। हल्दी, टूथपेस्ट, घी, कॉफ़ी पाउडर या मिट्टी न लगाएं।' },
  ],
  scrape: [
    { en: 'Rinse with clean running water and gently remove loose dirt. Wash around it with soap.', hi: 'साफ़ बहते पानी से धोएं और ढीली मिट्टी हटाएं। आसपास साबुन से धोएं।' },
    { en: 'Cover with a clean, non-sticky dressing and change it daily.', hi: 'साफ़ पट्टी से ढकें और रोज़ बदलें।' },
    { en: 'Do not put turmeric, toothpaste, ghee or soil on it.', hi: 'हल्दी, टूथपेस्ट, घी या मिट्टी न लगाएं।' },
  ],
  burn: [
    { en: 'Cool the burn under cool (not ice-cold) running water for 20 minutes as soon as possible.', hi: 'जलने के तुरंत बाद 20 मिनट तक ठंडे (बर्फ़ जैसे नहीं) बहते पानी में रखें।' },
    { en: 'Take off rings, bangles and tight clothing near it before it swells (do not pull off stuck cloth).', hi: 'सूजन से पहले आसपास की अंगूठी, चूड़ियाँ और तंग कपड़े उतार दें (चिपका कपड़ा न खींचें)।' },
    { en: 'Do not burst blisters. Do not apply ice, toothpaste, butter, ghee or powder. Cover loosely with a clean non-fluffy cloth.', hi: 'छाले न फोड़ें। बर्फ़, टूथपेस्ट, मक्खन, घी या पाउडर न लगाएं। साफ़ बिना रोएँ वाले कपड़े से ढीला ढकें।' },
  ],
  burn_special: [
    { en: 'Call 108/112 now. For a chemical burn, remove contaminated clothing and rinse with plenty of running water for at least 20 minutes.', hi: 'अभी 108/112 पर कॉल करें। केमिकल बर्न में दूषित कपड़े उतारें और कम से कम 20 मिनट खूब बहते पानी से धोएं।' },
    { en: 'For an electric burn, do NOT touch the person until the power is switched off. Then check breathing and call for help.', hi: 'बिजली के झटके में बिजली बंद होने तक व्यक्ति को न छुएं। फिर साँस जाँचें और मदद बुलाएं।' },
  ],
  bruise: [
    { en: 'Rest the part. Apply a cold pack wrapped in cloth for 10-15 minutes, several times on the first day.', hi: 'उस हिस्से को आराम दें। पहले दिन कपड़े में लिपटी ठंडी सिकाई 10-15 मिनट, कई बार करें।' },
    { en: 'Keep it raised if possible. Do not massage hard.', hi: 'हो सके तो ऊपर रखें। ज़ोर से मालिश न करें।' },
  ],
  puncture: [
    { en: 'Let it bleed a little, then wash well with soap and running water for several minutes.', hi: 'थोड़ा खून बहने दें, फिर साबुन और बहते पानी से कई मिनट अच्छे से धोएं।' },
    { en: 'Do not pull out a large or deep object. Cover with a clean dressing.', hi: 'बड़ी या गहरी चीज़ को खींचकर न निकालें। साफ़ पट्टी से ढकें।' },
  ],
  stab: [
    { en: 'Call 108/112 now. Do NOT pull out the object. Press firmly around it (not on it) with clean cloth.', hi: 'अभी 108/112 पर कॉल करें। चीज़ को न निकालें। उसके आसपास (उस पर नहीं) साफ़ कपड़े से कसकर दबाएं।' },
    { en: 'Keep the person lying down and calm. Give nothing to eat or drink.', hi: 'व्यक्ति को लिटाकर शांत रखें। कुछ खाने-पीने को न दें।' },
  ],
  animal_bite: [
    { en: 'Wash the wound at once with soap and running water for 15 minutes. Then apply an antiseptic.', hi: 'तुरंत साबुन और बहते पानी से घाव को 15 मिनट धोएं। फिर एंटीसेप्टिक लगाएं।' },
    { en: 'Do not stitch, tightly bandage or put chilli, turmeric or oil on it.', hi: 'टाँके न लगवाएं, कसकर पट्टी न बाँधें, मिर्च, हल्दी या तेल न लगाएं।' },
    { en: 'Go to a hospital today for anti-rabies vaccine. Do not wait to see if the animal falls sick.', hi: 'आज ही अस्पताल जाकर रेबीज़ का टीका लगवाएं। जानवर के बीमार होने का इंतज़ार न करें।' },
  ],
  snakebite: [
    { en: 'Call 108/112 now. Keep the person calm and still, with the bitten limb lower than the heart or level with it.', hi: 'अभी 108/112 पर कॉल करें। व्यक्ति को शांत और स्थिर रखें, काटा हुआ अंग दिल से नीचे या बराबर रखें।' },
    { en: 'Do not cut, suck, tie tightly or apply anything. Remove rings and watches. Open the Voice Guide: Snakebite.', hi: 'काटें नहीं, चूसें नहीं, कसकर न बाँधें, कुछ न लगाएं। अंगूठी, घड़ी उतार दें। Voice Guide में "Snakebite" खोलें।' },
  ],
};

// shown for every non-emergency result
export const WATCH_SIGNS = {
  en: 'Go to a doctor if you see: redness spreading, more swelling or pain after a day, pus or a bad smell, fever, red streaks, numbness, or the wound is not healing after a week.',
  hi: 'डॉक्टर के पास जाएं अगर दिखे: फैलती लाली, एक दिन बाद ज़्यादा सूजन या दर्द, मवाद या बदबू, बुखार, लाल लकीरें, सुन्नपन, या एक हफ़्ते में घाव न भरे।',
};
