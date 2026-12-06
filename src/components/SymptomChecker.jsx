// src/components/SymptomChecker.jsx
// Offline symptom checker: likely condition type + urgency + safe medicine options
// filtered by the user's Medical ID history. Guidance only, not a diagnosis.
import React, { useEffect, useMemo, useState } from 'react';
import { Stethoscope, Search, X, AlertTriangle, Phone, CheckCircle2, Ban, UserRoundCheck } from 'lucide-react';
import { getMedicalID } from '../db/schema';
import { loadSymptomModel, assessSymptoms, parseHistory } from '../services/symptomEngine';

const URGENCY = {
  emergency: { cls: 'urg-emergency', en: 'Emergency', hi: 'इमरजेंसी' },
  see_doctor: { cls: 'urg-doctor', en: 'See a doctor', hi: 'डॉक्टर को दिखाएं' },
  home_care: { cls: 'urg-home', en: 'Home care', hi: 'घर पर देखभाल' },
};

const MED_STATUS = {
  ok: { cls: 'med-ok', icon: CheckCircle2, en: 'Generally OK', hi: 'आमतौर पर ठीक' },
  ask_doctor: { cls: 'med-ask', icon: UserRoundCheck, en: 'Ask doctor/pharmacist first', hi: 'पहले डॉक्टर/फार्मासिस्ट से पूछें' },
  avoid: { cls: 'med-avoid', icon: Ban, en: 'Avoid for you', hi: 'आपके लिए न लें' },
};

const loadProfile = () => {
  try { return JSON.parse(localStorage.getItem('medvani_symptom_profile') || '{}'); } catch { return {}; }
};

export default function SymptomChecker() {
  const [model, setModel] = useState(null);
  const [loadError, setLoadError] = useState(false);
  const [medicalId, setMedicalId] = useState(null);
  const [selected, setSelected] = useState([]);
  const [query, setQuery] = useState('');
  const [age, setAge] = useState(loadProfile().age || '');
  const [sex, setSex] = useState(loadProfile().sex || '');
  const [pregnant, setPregnant] = useState(!!loadProfile().pregnant);
  const [assessment, setAssessment] = useState(null);

  useEffect(() => {
    loadSymptomModel().then(setModel).catch(() => setLoadError(true));
    getMedicalID().then(setMedicalId).catch(() => setMedicalId(null));
  }, []);

  useEffect(() => {
    try { localStorage.setItem('medvani_symptom_profile', JSON.stringify({ age, sex, pregnant })); } catch { /* ignore */ }
  }, [age, sex, pregnant]);

  const history = useMemo(() => (model ? parseHistory(model, medicalId) : null), [model, medicalId]);
  const hasHistory = !!(medicalId && (medicalId.allergies || medicalId.chronicConditions || medicalId.medications));

  const filtered = useMemo(() => {
    if (!model) return [];
    const q = query.trim().toLowerCase();
    return model.symptoms.filter(
      (s) => !selected.includes(s.id) && (!q || s.en.toLowerCase().includes(q) || s.hi.includes(q))
    );
  }, [model, query, selected]);

  const toggle = (id) => {
    setAssessment(null);
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  };

  const runCheck = () => {
    if (!model || selected.length === 0) return;
    setAssessment(assessSymptoms(model, { symptoms: selected, age, pregnant: sex === 'female' && pregnant, medicalId }));
  };

  const symName = (id) => model.symptoms.find((s) => s.id === id);

  if (loadError) {
    return (
      <div className="symptom-card">
        <div className="ocr-error-box" role="alert">
          लक्षण जाँच का मॉडल लोड नहीं हुआ। ऐप को एक बार इंटरनेट से खोलकर दोबारा कोशिश करें। (The symptom model could not load. Open the app once with internet and try again.)
        </div>
      </div>
    );
  }
  if (!model) return <div className="symptom-card"><p>Loading…</p></div>;

  return (
    <div className="symptom-card">
      <div className="symptom-header">
        <Stethoscope size={22} />
        <div>
          <h2>लक्षण जाँच (Symptom Checker)</h2>
          <p>Works offline. It suggests the likely type of problem and how urgent it is. It is not a diagnosis.</p>
        </div>
      </div>

      <a className="symptom-call-btn" href="tel:108"><Phone size={16} /> Emergency? Call 108 / 112</a>

      {/* Who is this for */}
      <div className="symptom-profile">
        <label>
          <span>उम्र (Age)</span>
          <input type="number" min="0" max="120" inputMode="numeric" value={age} onChange={(e) => { setAge(e.target.value); setAssessment(null); }} placeholder="years" />
        </label>
        <label>
          <span>लिंग (Sex)</span>
          <select value={sex} onChange={(e) => { setSex(e.target.value); setAssessment(null); }}>
            <option value="">—</option>
            <option value="female">Female / महिला</option>
            <option value="male">Male / पुरुष</option>
            <option value="other">Other / अन्य</option>
          </select>
        </label>
        {sex === 'female' && (
          <label className="preg-check">
            <input type="checkbox" checked={pregnant} onChange={(e) => { setPregnant(e.target.checked); setAssessment(null); }} />
            <span>गर्भवती (Pregnant)</span>
          </label>
        )}
      </div>

      <p className={`history-note ${hasHistory ? 'has-history' : ''}`}>
        {hasHistory
          ? `✅ Using your Medical ID for safer medicine suggestions${history.allergiesText ? ` (allergies: ${medicalId.allergies})` : ''}.`
          : 'ℹ️ Fill the Medical ID tab (allergies, conditions, medicines) to get safer medicine suggestions.'}
      </p>

      {/* Symptom picker */}
      <div className="symptom-search">
        <Search size={16} />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search symptom / लक्षण खोजें (e.g. fever, बुखार)" />
      </div>

      {selected.length > 0 && (
        <div className="chip-row selected-row">
          {selected.map((id) => (
            <button key={id} className="symptom-chip chip-selected" onClick={() => toggle(id)}>
              {symName(id).hi} ({symName(id).en}) <X size={12} />
            </button>
          ))}
        </div>
      )}

      <div className="chip-row">
        {filtered.slice(0, query ? 40 : 63).map((s) => (
          <button key={s.id} className="symptom-chip" onClick={() => toggle(s.id)}>
            {s.hi} <span className="chip-en">({s.en})</span>
          </button>
        ))}
        {filtered.length === 0 && <p className="ocr-note">No matching symptom.</p>}
      </div>

      <button className="symptom-run-btn" onClick={runCheck} disabled={selected.length === 0}>
        {selected.length === 0 ? 'Choose at least one symptom / कम से कम एक लक्षण चुनें' : `Check ${selected.length} symptom${selected.length > 1 ? 's' : ''} / जाँच करें`}
      </button>

      {/* Results */}
      {assessment && (
        <div className="symptom-results">
          {assessment.emergency && (
            <div className="emergency-banner" role="alert">
              <AlertTriangle size={22} />
              <div>
                <strong>🚨 इमरजेंसी के संकेत — अभी 108 / 112 पर कॉल करें</strong>
                <p>Serious warning signs: {assessment.redFlagSymptoms.map((id) => symName(id).en).join(', ')}. Do not wait. Call an ambulance or go to the nearest hospital now.</p>
                <a className="symptom-call-btn" href="tel:108"><Phone size={16} /> Call 108</a>
              </div>
            </div>
          )}

          {!assessment.emergency && assessment.seriousPossible && (
            <div className="serious-banner" role="alert">
              ⚠️ A serious condition cannot be ruled out from these symptoms. If you feel worse, or any symptom is severe, call 108 / 112 or go to a hospital.
            </div>
          )}

          {assessment.symptomNotes.map((n) => (
            <div key={n.id} className="serious-banner" role="alert">
              ⚠️ <strong>{symName(n.id).en}:</strong> {n.en}<br /><span className="hi-line">{n.hi}</span>
            </div>
          ))}

          {assessment.noMatch && (
            <div className="nomatch-box" role="status">
              <strong>🤔 इन लक्षणों से कोई जानी-पहचानी स्थिति नहीं मिली (No good match)</strong>
              <p>These symptoms do not match the conditions this app knows well, so it will not guess. Please see a doctor. If you picked symptoms from different problems, check them one group at a time.</p>
              {assessment.outOfScopeHint && (
                <p><strong>{assessment.outOfScopeHint.en}</strong><br /><span className="hi-line">{assessment.outOfScopeHint.hi}</span></p>
              )}
            </div>
          )}

          {assessment.needMoreSymptoms && !assessment.noMatch && (
            <p className="ocr-note">Only one symptom was chosen, so this result is rough. Add every symptom you have for a better result.</p>
          )}
          {assessment.unclear && (
            <p className="ocr-note">The symptoms match several problems about equally. If they come from different problems, check them one group at a time. See a doctor if they continue.</p>
          )}

          {assessment.results.map(({ condition, probability, urgency, urgencyRaisedFor, medicines, medicinesHidden }, i) => {
            const u = URGENCY[urgency];
            return (
              <div key={condition.id} className={`condition-card ${i === 0 ? 'top-match' : ''}`}>
                <div className="condition-head">
                  <div>
                    <h3>{condition.hi} <span className="chip-en">({condition.en})</span></h3>
                    <span className="match-pct">Match: {Math.round(probability * 100)}%</span>
                  </div>
                  <span className={`urgency-badge ${u.cls}`}>{u.hi} · {u.en}</span>
                </div>

                {urgencyRaisedFor === 'vulnerable' && (
                  <p className="ocr-note">Because of age or pregnancy, a doctor visit is advised even for a mild problem.</p>
                )}

                <p className="cond-advice"><strong>What to do:</strong> {condition.advice.en}<br /><span className="hi-line">{condition.advice.hi}</span></p>
                <p className="cond-advice"><strong>See a doctor if:</strong> {condition.see_doctor_if.en}<br /><span className="hi-line">{condition.see_doctor_if.hi}</span></p>

                {medicinesHidden && (
                  <p className="ocr-note">No medicine is suggested for the symptoms you chose. Medicines are only listed for the symptoms they treat (for example paracetamol for fever or pain). Follow the advice above.</p>
                )}

                {medicines.length > 0 && (
                  <div className="med-list">
                    <h4>💊 Medicine options (over the counter)</h4>
                    {medicines.map(({ id, med, status, reasons, matched }) => {
                      const st = MED_STATUS[status];
                      const Icon = st.icon;
                      return (
                        <div key={id} className={`med-row ${st.cls}`}>
                          <div className="med-top">
                            <strong>{med.hi} <span className="chip-en">({med.en})</span></strong>
                            <span className="med-status"><Icon size={14} /> {st.hi} · {st.en}</span>
                          </div>
                          <div className="med-purpose">{med.purpose.en} <span className="hi-line">/ {med.purpose.hi}</span></div>
                          <div className="med-why">Suggested because you chose: {matched.map((s) => symName(s).en).join(', ')}</div>
                          {reasons.map((r, k) => <div key={k} className="med-reason">⚠️ {r.en} / {r.hi}</div>)}
                        </div>
                      );
                    })}
                    <p className="ocr-note">Take only as written on the label. For the right amount, ask a pharmacist or doctor, especially for children, pregnancy or long-term illness.</p>
                  </div>
                )}
              </div>
            );
          })}

          <p className="ocr-note verify-note">⚠️ यह निदान नहीं है, सिर्फ़ शुरुआती मार्गदर्शन है। (This is guidance, not a diagnosis.) Symptoms that get worse or last long need a doctor.</p>
        </div>
      )}

      <details className="model-about">
        <summary>About this model</summary>
        <p>
          Naive Bayes model ({model.symptoms.length} symptoms, {model.conditions.length} condition types) running on your phone.
          It learns from simulated cases written from a medical knowledge list
          {model.meta.dataset_rows > 0 && (
            <>, and for {model.meta.dataset_conditions} of the conditions also from {model.meta.dataset_rows} rows of a public disease-symptom dataset (compiled from medical sources, not hospital patient records)</>
          )}
          . It has not been tested on real patients.
          {' '}The medicine table must be reviewed by a doctor before real-world use. Version {model.meta.version}.
        </p>
      </details>
    </div>
  );
}
