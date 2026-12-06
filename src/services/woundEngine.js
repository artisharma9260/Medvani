// src/services/woundEngine.js
// Guided wound check: wound type, urgency, tetanus / rabies / infection concerns, first aid.
// Rule-based and offline. It does NOT look at photos. The answers decide the advice.
// Pure functions so they can be unit tested.
import { CAUSES, FIRST_AID } from '../data/wound';

export const URGENCY_ORDER = ['home_care', 'see_doctor_soon', 'see_doctor_today', 'emergency'];

const T = (en, hi) => ({ en, hi });

/**
 * answers: { cause, location, tetanus, age, diabetes, bloodThinner, ...yes/no answers }
 * returns { type, urgency, reasons, concerns, tetanus, firstAid, redirect, noMedicine }
 */
export function assessWound(answers) {
  const a = { ...answers };
  const cause = CAUSES.find((c) => c.id === a.cause);
  if (!cause) return null;

  const reasons = [];
  let level = 0;
  const raise = (to, en, hi) => {
    const idx = URGENCY_ORDER.indexOf(to);
    if (idx > level) level = idx;
    if (en) reasons.push({ urgency: to, ...T(en, hi) });
  };

  const loc = a.location || 'other';
  const age = Number(a.age);
  const vulnerable = (Number.isFinite(age) && age > 0 && (age < 5 || age >= 65));

  // ------------------------------------------------------------- emergencies
  if (a.cause === 'snakebite') raise('emergency', 'Snakebite is always an emergency', 'साँप का काटना हमेशा इमरजेंसी है');
  if (a.cause === 'stab') raise('emergency', 'A stab or deep penetrating wound can injure organs inside', 'छुरा या गहरा घाव अंदर के अंगों को नुकसान पहुँचा सकता है');
  if (a.cause === 'burn_special') raise('emergency', 'Chemical and electric burns can be deeper than they look', 'केमिकल और बिजली के जलने का घाव दिखने से ज़्यादा गहरा हो सकता है');
  if (a.heavyBleeding) raise('emergency', 'Heavy bleeding that does not stop', 'खून जो रुक नहीं रहा');
  if (a.cause === 'burn' && a.whiteOrCharred) raise('emergency', 'White, leathery, brown, black or numb burnt skin means a deep burn', 'सफ़ेद, चमड़े जैसी, भूरी, काली या सुन्न जली त्वचा गहरे जलने का संकेत है');
  if (a.cause === 'burn' && (loc === 'face_eyes' || loc === 'genitals')) raise('emergency', 'Burns on the face, eyes or private parts need hospital care at once', 'चेहरे, आँखों या गुप्तांग का जलना तुरंत अस्पताल माँगता है');
  if (loc === 'neck_chest_abdomen' && (a.deep || a.cause === 'puncture')) raise('emergency', 'A deep wound to the neck, chest or belly can be life-threatening', 'गर्दन, सीने या पेट का गहरा घाव जानलेवा हो सकता है');
  if (a.cause === 'animal_bite' && (loc === 'face_eyes' || loc === 'neck_chest_abdomen')) raise('emergency', 'A bite to the face, neck, chest or belly needs urgent hospital care', 'चेहरे, गर्दन, सीने या पेट पर काटना तुरंत अस्पताल माँगता है');
  if (a.redStreaks && a.fever) raise('emergency', 'Red streaks with fever can mean the infection is spreading into the blood', 'लाल लकीरें और बुखार का मतलब संक्रमण खून में फैल रहा हो सकता है');

  // ------------------------------------------------------- see a doctor today
  if (a.deep) raise('see_doctor_today', 'A deep or gaping wound usually needs stitches, which work best within a few hours', 'गहरे या खुले घाव में अक्सर टाँके चाहिए, जो कुछ घंटों में सबसे अच्छे लगते हैं');
  if (a.cause === 'animal_bite') raise('see_doctor_today', 'Animal bites can carry rabies and need anti-rabies treatment the same day', 'जानवर के काटने से रेबीज़ का ख़तरा है, उसी दिन रेबीज़ का इलाज चाहिए');
  if (a.foreignObject) raise('see_doctor_today', 'Dirt, glass or an object stuck in a wound should be removed by a doctor', 'घाव में फँसी मिट्टी, काँच या चीज़ डॉक्टर से निकलवाएं');
  if (a.numbness) raise('see_doctor_today', 'Numbness or a limb that will not move can mean nerve or tendon injury', 'सुन्नपन या अंग न हिलना नस या टेंडन की चोट का संकेत हो सकता है');
  if (a.cause === 'puncture' && a.dirtyCause) raise('see_doctor_today', 'A dirty or rusty puncture is a high tetanus risk', 'गंदी या जंग लगी चीज़ से चुभना टिटनेस का बड़ा ख़तरा है');
  if (a.redSpreading || a.pus) raise('see_doctor_today', 'Spreading redness, warmth or pus are signs of infection', 'फैलती लाली, गर्माहट या मवाद संक्रमण के संकेत हैं');
  if (a.cause === 'burn' && (a.largerThanPalm || loc === 'hand_foot_joint')) raise('see_doctor_today', 'A burn bigger than a palm, or on a hand, foot or joint, needs a doctor today', 'हथेली से बड़ा जलना, या हाथ, पैर या जोड़ पर जलना आज ही डॉक्टर माँगता है');
  if (a.cause === 'bruise' && a.cannotUse) raise('see_doctor_today', 'Not being able to use or put weight on the limb can mean a broken bone', 'अंग का इस्तेमाल या उस पर वज़न न डाल पाना टूटी हड्डी का संकेत हो सकता है');
  if (loc === 'face_eyes' && a.cause !== 'burn') raise('see_doctor_today', 'Wounds on the face or near the eyes should be checked. If the eye itself is hurt or vision changes, go to a hospital at once', 'चेहरे या आँख के पास के घाव दिखवाएं। आँख में चोट या नज़र में बदलाव हो तो तुरंत अस्पताल जाएं');
  if (a.diabetes && loc === 'hand_foot_joint') raise('see_doctor_today', 'With diabetes, wounds on the hands or feet heal slowly and can get badly infected', 'डायबिटीज़ में हाथ-पैर के घाव धीरे भरते हैं और गंभीर संक्रमण हो सकता है');
  if (a.bloodThinner && a.cause !== 'bruise') raise('see_doctor_today', 'Blood-thinning medicine makes bleeding harder to stop', 'ख़ून पतला करने वाली दवा से खून रोकना मुश्किल होता है');

  // ------------------------------------------------------ see a doctor soon
  if (a.cause === 'burn' && a.blisters) raise('see_doctor_soon', 'A burn with blisters should be seen within a day or two to prevent infection', 'छाले वाला जलना संक्रमण से बचने के लिए एक-दो दिन में दिखवाएं');
  if (a.diabetes) raise('see_doctor_soon', 'With diabetes, have any wound checked within a day or two', 'डायबिटीज़ में किसी भी घाव को एक-दो दिन में दिखवाएं');
  if (a.fever && level < 1) raise('see_doctor_soon', 'Fever after an injury can mean infection', 'चोट के बाद बुखार संक्रमण का संकेत हो सकता है');

  // ---------------------------------------------------------------- tetanus
  const highRisk = a.dirtyCause || a.foreignObject || ['puncture', 'animal_bite', 'stab'].includes(a.cause) || (a.cause === 'burn' && a.blisters);
  const skin = ['cut', 'scrape', 'burn', 'puncture', 'stab', 'animal_bite'].includes(a.cause);
  let tetanus = { needed: false, text: null };
  if (skin) {
    const t = a.tetanus || 'unsure';
    if (t === 'unsure') tetanus = { needed: true, text: T('You may need a tetanus vaccine (and sometimes antibody injection). See a doctor within 48 hours, sooner for a dirty wound.', 'आपको टिटनेस का टीका (और कभी-कभी एंटीबॉडी इंजेक्शन) चाहिए हो सकता है। 48 घंटे में डॉक्टर को दिखाएं, गंदे घाव में और जल्दी।') };
    else if (t === 'old') tetanus = { needed: true, text: T('Your last tetanus shot was over 10 years ago. A booster is advised within 48 hours.', 'आखिरी टिटनेस टीका 10 साल से पुराना है। 48 घंटे में बूस्टर लगवाएं।') };
    else if (t === 'mid' && highRisk) tetanus = { needed: true, text: T('Your last tetanus shot was 5 to 10 years ago and this wound is dirty or high risk. A booster is advised within 48 hours.', 'आखिरी टिटनेस टीका 5-10 साल पहले था और यह घाव गंदा/ज़्यादा जोखिम वाला है। 48 घंटे में बूस्टर लगवाएं।') };
    if (tetanus.needed) {
      const idx = URGENCY_ORDER.indexOf('see_doctor_soon');
      if (idx > level) level = idx;
    }
  }

  // optional photo hint (experimental): it can only RAISE the urgency, never lower it
  const hint = a.photoHint;
  if (hint && hint.raiseUrgency) {
    raise('see_doctor_soon', 'The photo looks like a long-standing (chronic) wound. These need a doctor\'s care. This is only a photo hint', 'फोटो लंबे समय से न भरने वाले घाव जैसी दिखती है। इन्हें डॉक्टर की देखभाल चाहिए। यह सिर्फ़ फोटो का संकेत है');
  }

  // young children and older people: do not leave it at home care
  if (vulnerable && level === 0 && a.cause !== 'bruise') raise('see_doctor_soon', 'Children under 5 and people over 65 should have wounds checked', '5 साल से छोटे बच्चों और 65 से ऊपर के लोगों के घाव दिखवाने चाहिए');

  // -------------------------------------------------- possible complications
  const concerns = [];
  if (a.redStreaks) concerns.push(T('Possible spreading infection (blood poisoning risk)', 'फैलते संक्रमण की आशंका (खून में ज़हर का ख़तरा)'));
  else if (a.pus || a.redSpreading || (a.fever && skin)) concerns.push(T('Possible wound infection', 'घाव में संक्रमण की आशंका'));
  if (tetanus.needed) concerns.push(T('Tetanus risk', 'टिटनेस का ख़तरा'));
  if (a.cause === 'animal_bite') concerns.push(T('Rabies risk: preventable only if treated early', 'रेबीज़ का ख़तरा: जल्दी इलाज से ही बचाव'));
  if (a.numbness) concerns.push(T('Possible nerve or tendon injury', 'नस या टेंडन की चोट की आशंका'));
  if (a.cause === 'bruise' && a.cannotUse) concerns.push(T('Possible fracture', 'हड्डी टूटने की आशंका'));
  if (a.diabetes && loc === 'hand_foot_joint') concerns.push(T('Diabetic wound-healing risk', 'डायबिटीज़ में घाव न भरने का ख़तरा'));
  if (hint && hint.raiseUrgency) concerns.push(T('Photo resembles a long-standing wound (experimental hint)', 'फोटो लंबे समय के घाव जैसी दिखती है (प्रायोगिक संकेत)'));
  if (a.cause === 'burn' && a.whiteOrCharred) concerns.push(T('Possible deep (full-thickness) burn', 'गहरे जलने की आशंका'));

  const urgency = URGENCY_ORDER[level];
  return {
    type: { en: cause.typeEn, hi: cause.typeHi },
    urgency,
    reasons: reasons.filter((r) => URGENCY_ORDER.indexOf(r.urgency) === level || level === 0),
    allReasons: reasons,
    concerns,
    tetanus,
    firstAid: FIRST_AID[a.cause] || [],
    redirect: a.cause === 'snakebite' ? 'snakebite' : null,
    // minor wounds may use an over-the-counter antiseptic or paracetamol for pain; nothing for emergencies
    medicineIds: urgency === 'emergency' ? [] : (a.cause === 'cut' || a.cause === 'scrape') ? ['povidone', 'paracetamol']
      : ['burn', 'bruise', 'puncture'].includes(a.cause) ? ['paracetamol'] : [],
  };
}
