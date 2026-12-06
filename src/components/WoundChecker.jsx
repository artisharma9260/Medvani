// src/components/WoundChecker.jsx
// Guided wound check: answer a few questions -> wound type, urgency, tetanus/rabies/infection concerns, first aid.
// An optional photo hint (experimental, on the phone) can only raise the urgency. The answers decide the advice.
import React, { useEffect, useMemo, useState } from 'react';
import { Bandage, Phone, AlertTriangle, Camera, RotateCcw, CheckCircle2, Ban, UserRoundCheck } from 'lucide-react';
import { getMedicalID } from '../db/schema';
import { CAUSES, LOCATIONS, QUESTIONS, TETANUS, WATCH_SIGNS } from '../data/wound';
import { assessWound } from '../services/woundEngine';
import { loadSymptomModel, parseHistory, buildContextTags, evaluateMedicine } from '../services/symptomEngine';
import { analyseWoundPhoto, isWoundPhotoModelCached, loadWoundPhotoMeta } from '../services/woundPhoto';

const URGENCY = {
  emergency: { cls: 'wd-emergency', en: 'EMERGENCY: call 108 / 112 now', hi: 'इमरजेंसी: अभी 108 / 112 पर कॉल करें' },
  see_doctor_today: { cls: 'wd-today', en: 'See a doctor today', hi: 'आज ही डॉक्टर को दिखाएं' },
  see_doctor_soon: { cls: 'wd-soon', en: 'See a doctor within 1-2 days', hi: '1-2 दिन में डॉक्टर को दिखाएं' },
  home_care: { cls: 'wd-home', en: 'Home care is usually enough', hi: 'आमतौर पर घर पर देखभाल काफ़ी है' },
};
const MED_STATUS = {
  ok: { cls: 'med-ok', icon: CheckCircle2, en: 'Generally OK', hi: 'आमतौर पर ठीक' },
  ask_doctor: { cls: 'med-ask', icon: UserRoundCheck, en: 'Ask doctor/pharmacist first', hi: 'पहले डॉक्टर/फार्मासिस्ट से पूछें' },
  avoid: { cls: 'med-avoid', icon: Ban, en: 'Avoid for you', hi: 'आपके लिए न लें' },
};
const PHOTO_LABELS = {
  abrasion: 'खरोंच / Scrape (abrasion)', bruise: 'नील / Bruise', burn: 'जलना / Burn', cut_laceration: 'कट / Cut or laceration',
  diabetic_ulcer: 'डायबिटीज़ वाला पैर का घाव / Diabetic-type foot ulcer', pressure_ulcer: 'दबाव से बना घाव / Pressure sore (bedsore)',
  venous_ulcer: 'नसों की वजह से पैर का घाव / Venous leg ulcer', surgical_wound: 'ऑपरेशन का घाव / Surgical wound', normal_skin: 'सामान्य त्वचा / Normal skin',
};
const CAUSE_TO_LABEL = { cut: 'cut_laceration', scrape: 'abrasion', burn: 'burn', bruise: 'bruise' };
const SKIN_CAUSES = ['cut', 'scrape', 'burn', 'puncture', 'stab', 'animal_bite'];

export default function WoundChecker() {
  const [model, setModel] = useState(null);
  const [medicalId, setMedicalId] = useState(null);
  const [cause, setCause] = useState(null);
  const [answers, setAnswers] = useState({});
  const [location, setLocation] = useState('other');
  const [tetanus, setTetanus] = useState('');
  const [age, setAge] = useState('');
  const [diabetes, setDiabetes] = useState(false);
  const [bloodThinner, setBloodThinner] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoState, setPhotoState] = useState('idle');   // idle | running | error
  const [photoHint, setPhotoHint] = useState(null);
  const [photoMeta, setPhotoMeta] = useState(null);
  const [photoCached, setPhotoCached] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    let profile = {};
    try { profile = JSON.parse(localStorage.getItem('medvani_symptom_profile') || '{}'); } catch { /* ignore */ }
    if (profile.age) setAge(profile.age);
    Promise.all([loadSymptomModel().catch(() => null), getMedicalID().catch(() => null)]).then(([m, id]) => {
      setModel(m); setMedicalId(id);
      if (m) {
        const h = parseHistory(m, id);
        setDiabetes(h.conditions.has('diabetes'));
        setBloodThinner(h.conditions.has('bloodthinner'));
      }
    });
  }, []);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo); }, [photo]);

  const questions = useMemo(() => QUESTIONS.filter((q) => !q.causes || q.causes.includes(cause)), [cause]);
  const needsTetanus = SKIN_CAUSES.includes(cause);

  const chooseCause = (id) => { setCause(id); setAnswers({}); setResult(null); };
  const setAnswer = (id, v) => { setAnswers((cur) => ({ ...cur, [id]: v })); setResult(null); };
  const reset = () => { setPhotoFile(null); setPhotoHint(null); setPhotoState('idle'); setCause(null); setAnswers({}); setResult(null); setTetanus(''); setLocation('other'); if (photo) { URL.revokeObjectURL(photo); setPhoto(null); } };

  const runCheck = () => {
    const r = assessWound({ cause, location, tetanus: needsTetanus ? tetanus || 'unsure' : undefined, age, diabetes, bloodThinner, photoHint: photoHint && photoHint.show ? photoHint : null, ...answers });
    let medicines = [];
    if (r && model && r.medicineIds.length) {
      const tags = buildContextTags(model, { age, pregnant: false, medicalId });
      medicines = r.medicineIds.map((id) => evaluateMedicine(model, id, tags, [], ['wound_pain'])).filter((m) => m.matched.length > 0);
    }
    setResult({ ...r, medicines });
    setTimeout(() => document.getElementById('wound-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };

  const runPhotoHint = async (file) => {
    setPhotoState('running'); setPhotoHint(null);
    try {
      setPhotoHint(await analyseWoundPhoto(file));
      setPhotoState('idle');
      setPhotoCached(true);
    } catch {
      setPhotoState('error');
    }
  };

  const onPhoto = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (photo) URL.revokeObjectURL(photo);
    setPhoto(URL.createObjectURL(f)); setPhotoFile(f); setPhotoHint(null); setPhotoState('idle'); setResult(null);
    const [meta, cached] = await Promise.all([loadWoundPhotoMeta().catch(() => null), isWoundPhotoModelCached()]);
    setPhotoMeta(meta); setPhotoCached(cached);
    if (cached && meta) runPhotoHint(f);              // already on this phone: no download, works offline
  };

  return (
    <div className="symptom-card wound-card">
      <div className="symptom-header">
        <Bandage size={22} />
        <div>
          <h2>घाव जाँच (Wound Check)</h2>
          <p>Answer a few questions. It tells you the likely wound type, how urgent it is, tetanus / rabies / infection risks, and first aid. Works offline. It is not a diagnosis.</p>
        </div>
      </div>

      <a className="symptom-call-btn" href="tel:108"><Phone size={16} /> Emergency? Call 108 / 112</a>

      <h3 className="wd-step">1. क्या हुआ? (What happened?)</h3>
      <div className="cause-grid">
        {CAUSES.map((c) => (
          <button key={c.id} className={`cause-btn ${cause === c.id ? 'selected' : ''}`} onClick={() => chooseCause(c.id)}>
            <span className="cause-icon">{c.icon}</span>
            <span>{c.hi}<br /><small>{c.en}</small></span>
          </button>
        ))}
      </div>

      {cause && cause !== 'snakebite' && (
        <>
          <h3 className="wd-step">2. कुछ सवाल (A few questions)</h3>

          <div className="wd-field">
            <label htmlFor="wd-loc">कहाँ है? (Where is it?)</label>
            <select id="wd-loc" value={location} onChange={(e) => { setLocation(e.target.value); setResult(null); }}>
              {LOCATIONS.map((l) => <option key={l.id} value={l.id}>{l.hi} / {l.en}</option>)}
            </select>
          </div>

          {questions.map((q) => (
            <div key={q.id} className="wd-q">
              <p>{q.en}<br /><span className="hi-line">{q.hi}</span></p>
              <div className="yn">
                <button className={answers[q.id] === true ? 'yes on' : 'yes'} onClick={() => setAnswer(q.id, true)}>हाँ / Yes</button>
                <button className={answers[q.id] === false ? 'no on' : 'no'} onClick={() => setAnswer(q.id, false)}>नहीं / No</button>
              </div>
            </div>
          ))}

          {needsTetanus && (
            <div className="wd-field">
              <label htmlFor="wd-tet">आखिरी टिटनेस टीका कब लगा? (Last tetanus shot)</label>
              <select id="wd-tet" value={tetanus} onChange={(e) => { setTetanus(e.target.value); setResult(null); }}>
                <option value="">— choose —</option>
                {TETANUS.map((t) => <option key={t.id} value={t.id}>{t.hi} / {t.en}</option>)}
              </select>
            </div>
          )}

          <div className="symptom-profile">
            <label>
              <span>उम्र (Age)</span>
              <input type="number" min="0" max="120" inputMode="numeric" value={age} onChange={(e) => { setAge(e.target.value); setResult(null); }} placeholder="years" />
            </label>
            <label className="preg-check">
              <input type="checkbox" checked={diabetes} onChange={(e) => { setDiabetes(e.target.checked); setResult(null); }} />
              <span>डायबिटीज़ (Diabetes)</span>
            </label>
            <label className="preg-check">
              <input type="checkbox" checked={bloodThinner} onChange={(e) => { setBloodThinner(e.target.checked); setResult(null); }} />
              <span>खून पतला करने की दवा (Blood thinner)</span>
            </label>
          </div>
          <p className="history-note">{medicalId && (medicalId.chronicConditions || medicalId.medications) ? '✅ Diabetes / blood-thinner boxes were filled from your Medical ID. Change them if needed.' : 'ℹ️ Tick these if they apply. They change the advice.'}</p>

          <div className="wd-photo">
            <label className="wd-photo-btn"><Camera size={16} /> Add a photo of the wound (optional)
              <input type="file" accept="image/*" capture="environment" onChange={onPhoto} hidden />
            </label>
            {photo && <img src={photo} alt="Wound" />}
            {photo && photoMeta && photoState !== 'running' && !photoHint && (
              <button className="metronome-only-btn" onClick={() => runPhotoHint(photoFile)}>
                🔍 Get a photo hint (experimental){photoCached ? '' : ' · one-time download of about 30 MB, needs internet'}
              </button>
            )}
            {photoState === 'running' && <p className="ocr-note">Looking at the photo on your phone… the first time this can take a minute.</p>}
            {photoState === 'error' && <p className="ocr-note">The photo hint could not start. It needs a one-time download with internet. The questions above still work without it.</p>}
            {photoHint && (
              <div className="photo-hint">
                {photoHint.show ? (
                  <>
                    <strong>📷 Photo hint (experimental):</strong> {photoHint.label === 'normal_skin' ? 'no obvious wound seen' : <>looks like <strong>{PHOTO_LABELS[photoHint.label]}</strong></>} ({Math.round(photoHint.confidence * 100)}% sure)
                    {CAUSE_TO_LABEL[cause] && photoHint.group === 'acute injury' && photoHint.label !== CAUSE_TO_LABEL[cause] && (
                      <div>The photo looks more like a different kind of injury than the one you chose. Please double-check your answers.</div>
                    )}
                  </>
                ) : (
                  <><strong>📷 Photo hint:</strong> the photo is not clear enough for a reliable guess. Rely on the questions.</>
                )}
                {photoMeta && <div className="hi-line">In tests on photos it had not seen, its best guess was right about {Math.round(photoMeta.cv_accuracy * 100)}% of the time (9 types). Real phone photos can be harder. It never lowers the urgency.</div>}
              </div>
            )}
            <p className="ocr-note">The app does not diagnose from the photo. Keep it to show the doctor and to compare after a day (spreading redness, swelling).</p>
          </div>
        </>
      )}

      {cause && (
        <button className="symptom-run-btn" onClick={runCheck}>
          {cause === 'snakebite' ? 'Show what to do / क्या करें दिखाएं' : 'Check wound / घाव की जाँच करें'}
        </button>
      )}

      {result && (
        <div id="wound-result" className="symptom-results">
          <div className={`wd-banner ${URGENCY[result.urgency].cls}`} role={result.urgency === 'emergency' ? 'alert' : 'status'}>
            {result.urgency === 'emergency' && <AlertTriangle size={22} />}
            <div>
              <strong>{URGENCY[result.urgency].hi}</strong>
              <div>{URGENCY[result.urgency].en}</div>
              {result.urgency === 'emergency' && <a className="symptom-call-btn" href="tel:108"><Phone size={16} /> Call 108</a>}
            </div>
          </div>

          {photoHint && photoHint.show && photoHint.label !== 'normal_skin' && <p className="photo-hint">📷 Photo hint: looks like {PHOTO_LABELS[photoHint.label]} ({Math.round(photoHint.confidence * 100)}%). Experimental.</p>}
          <p className="wd-type"><strong>Likely wound type:</strong> {result.type.hi} ({result.type.en})</p>

          {result.reasons.length > 0 && (
            <ul className="wd-list">
              {result.reasons.map((r, i) => <li key={i}>{r.en}<br /><span className="hi-line">{r.hi}</span></li>)}
            </ul>
          )}

          {result.concerns.length > 0 && (
            <div className="serious-banner">
              <strong>⚠️ Possible concerns / संभावित जोखिम:</strong>
              <ul className="wd-list">{result.concerns.map((c, i) => <li key={i}>{c.en} · <span className="hi-line">{c.hi}</span></li>)}</ul>
            </div>
          )}

          {result.tetanus.needed && (
            <div className="serious-banner">💉 {result.tetanus.text.en}<br /><span className="hi-line">{result.tetanus.text.hi}</span></div>
          )}

          <h4 className="wd-sub">🩹 First aid / प्राथमिक उपचार</h4>
          <ol className="wd-list">
            {result.firstAid.map((s, i) => <li key={i}>{s.en}<br /><span className="hi-line">{s.hi}</span></li>)}
          </ol>
          {result.urgency !== 'emergency' && (
            <div className="serious-banner">👀 {WATCH_SIGNS.en}<br /><span className="hi-line">{WATCH_SIGNS.hi}</span></div>
          )}
          {result.redirect === 'snakebite' && <p className="ocr-note">Open the <strong>Voice Guide</strong> tab and choose <strong>Snakebite</strong> to hear the steps.</p>}

          {result.medicines.length > 0 && (
            <div className="med-list">
              <h4>💊 Medicine options (over the counter)</h4>
              {result.medicines.map(({ id, med, status, reasons }) => {
                const st = MED_STATUS[status]; const Icon = st.icon;
                return (
                  <div key={id} className={`med-row ${st.cls}`}>
                    <div className="med-top"><strong>{med.hi} <span className="chip-en">({med.en})</span></strong><span className="med-status"><Icon size={14} /> {st.hi} · {st.en}</span></div>
                    <div className="med-purpose">{med.purpose.en} <span className="hi-line">/ {med.purpose.hi}</span></div>
                    {reasons.map((r, k) => <div key={k} className="med-reason">⚠️ {r.en} / {r.hi}</div>)}
                  </div>
                );
              })}
              <p className="ocr-note">Take only as written on the label. Ask a pharmacist for the right amount, especially for children.</p>
            </div>
          )}

          <p className="ocr-note verify-note">⚠️ यह निदान नहीं है, सिर्फ़ शुरुआती मार्गदर्शन है। (This is guidance, not a diagnosis.) If the wound gets worse, or you are unsure, see a doctor.</p>
          <button className="metronome-only-btn" onClick={reset}><RotateCcw size={14} /> Start over / फिर से शुरू करें</button>
        </div>
      )}
    </div>
  );
}
