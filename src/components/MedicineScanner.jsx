// src/components/MedicineScanner.jsx
import React, { useState, useEffect } from 'react';
import { processPrescriptionImage, warmUpOcr, getSchedule, searchMedicines, parseDoseText, SAMPLE_PRESCRIPTIONS } from '../services/ocrService';
import { loadSymptomModel, checkMedicineSafety } from '../services/symptomEngine';
import { saveScanResult, getSavedScans, getMedicalID } from '../db/schema';
import { ttsEngine } from '../services/speechService';
import { Camera, FileText, CheckCircle, Volume2, Sparkles, Clock, AlertCircle, History, ChevronRight, Search } from 'lucide-react';

// A result can come from a scan (parsed.items), a demo sample or older saved scans (top-level fields only)
const itemsOf = (parsed) => {
  if (!parsed) return [];
  if (Array.isArray(parsed.items)) return parsed.items;
  return parsed.medicine
    ? [{ medicine: parsed.medicine, strength: parsed.strength, dosage: parsed.dosage, timing: parsed.timing, duration: parsed.duration, instructionHi: parsed.instructionHi, generics: [], inDictionary: false }]
    : [];
};

export default function MedicineScanner() {
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [ocrResult, setOcrResult] = useState(null);
  const [savedScans, setSavedScans] = useState([]);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [safety, setSafety] = useState([]);
  const [statusText, setStatusText] = useState('');
  const [typed, setTyped] = useState('');
  const [manualItems, setManualItems] = useState([]);   // medicines the person adds by typing (handwritten prescriptions)

  useEffect(() => {
    loadHistory();
    warmUpOcr(); // load the offline OCR engine in the background
  }, []);

  const loadHistory = async () => {
    const history = await getSavedScans();
    setSavedScans(history);
  };

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImage(URL.createObjectURL(file));
      runScan(file);
    }
  };

  // Compare EVERY medicine found with the user's Medical ID (allergies, conditions, current medicines)
  useEffect(() => {
    let cancelled = false;
    setSafety([]);
    const items = itemsOf(ocrResult && ocrResult.parsed);
    if (items.length === 0) return undefined;
    (async () => {
      try {
        const [model, medicalId] = await Promise.all([loadSymptomModel(), getMedicalID().catch(() => null)]);
        let profile = {};
        try { profile = JSON.parse(localStorage.getItem('medvani_symptom_profile') || '{}'); } catch { /* ignore */ }
        const hasHistory = !!(medicalId && (medicalId.allergies || medicalId.chronicConditions || medicalId.medications));
        const results = items.map((it) => ({
          ...checkMedicineSafety(model, it.medicine, { medicalId, age: profile.age, pregnant: profile.sex === 'female' && profile.pregnant }),
          hasHistory,
        }));
        if (!cancelled) setSafety(results);
      } catch {
        if (!cancelled) setSafety([]);
      }
    })();
    return () => { cancelled = true; };
  }, [ocrResult]);

  const handleSelectPresetSample = async (sample) => {
    setImage(null);
    setErrorMsg('');
    setLoading(true);
    setProgress(30);

    setTimeout(async () => {
      setProgress(70);
      setTimeout(async () => {
        setProgress(100);
        const result = {
          rawText: sample.simulatedText,
          parsed: sample.presetParsed,
          isDemo: true
        };
        setOcrResult(result);
        setLoading(false);
        await saveScanResult(result);
        loadHistory();
      }, 300);
    }, 400);
  };

  const runScan = async (file) => {
    setManualItems([]);
    setLoading(true);
    setProgress(10);
    setOcrResult(null);
    setErrorMsg('');

    try {
      const result = await processPrescriptionImage(file, (prog, text) => {
        setProgress(prog);
        if (text) setStatusText(text);
      });
      setOcrResult(result);
      // Only keep scans where something useful was understood
      if (result.parsed.recognised) {
        await saveScanResult(result);
        loadHistory();
      }
    } catch (err) {
      if (err && err.code === 'NO_TEXT') {
        setErrorMsg('फोटो में पढ़ने लायक छपी हुई लिखावट नहीं मिली। साफ रोशनी में, पास से, सीधी फोटो लें। हाथ से लिखी पर्ची यह नहीं पढ़ सकता: दवाओं के नाम नीचे जोड़ें। (No readable printed text found. Retake the photo in good light, close and straight. Handwriting cannot be read: type the medicine name below.)');
      } else {
        setErrorMsg('स्कैनर अभी चालू नहीं हो पाया। कृपया ऐप को एक बार इंटरनेट से खोलकर दोबारा कोशिश करें। (The offline scanner could not start. Open the app once with internet, then try again.)');
      }
    } finally {
      setLoading(false);
    }
  };

  // Handwritten or unreadable prescription: build the medicine list by typing, one medicine at a time
  const handlePickTyped = (entry) => {
    setErrorMsg('');
    setTyped('');
    setManualItems((cur) => (cur.some((m) => m.entry.name === entry.name) ? cur : [...cur, { entry, doseText: '' }]));
  };
  const setDoseFor = (name, doseText) => setManualItems((cur) => cur.map((m) => (m.entry.name === name ? { ...m, doseText } : m)));
  const removeManual = (name) => setManualItems((cur) => cur.filter((m) => m.entry.name !== name));

  // the typed list becomes the result, so every medicine gets the same safety check as a scan
  useEffect(() => {
    if (manualItems.length === 0) return;
    const items = manualItems.map(({ entry, doseText }) => ({
      medicine: entry.name, generics: entry.generics, cls: entry.cls, isBrand: entry.isBrand, inDictionary: true,
      strength: null, dosage: parseDoseText(doseText), timing: null, duration: null, instructionHi: '',
    }));
    setOcrResult({
      rawText: `(typed) ${items.map((i) => i.medicine).join(', ')}`,
      manual: true,
      parsed: {
        items, expiry: null, medicine: items[0].medicine, dosage: items[0].dosage, timing: null, strength: null, duration: null,
        instructionHi: '', recognised: true, found: { medicine: true, dosage: !!items[0].dosage, timing: false, strength: false, duration: false },
      },
    });
  }, [manualItems]);

  const handleVoiceReadout = () => {
    const items = itemsOf(ocrResult && ocrResult.parsed);
    if (items.length === 0) return;
    setIsSpeaking(true);
    const textToSpeak = [
      ...items.map((it) => [it.medicine, it.dosage ? `खुराक: ${it.dosage}` : null, it.timing ? `समय: ${it.timing}` : null].filter(Boolean).join('। ')),
      'दवा लेने से पहले डॉक्टर या फार्मासिस्ट से जांच ज़रूर करें।',
    ].join('। ');
    ttsEngine.speak(textToSpeak, textToSpeak, () => {
      setIsSpeaking(false);
    });
  };

  const renderDosageSchedule = (dosageStr) => {
    const schedule = getSchedule(dosageStr);

    if (!schedule) {
      return (
        <div className="dosage-timeline">
          <h5 className="timeline-title">⏰ दैनिक खुराक समयरेखा (Daily Dosage Schedule):</h5>
          <p className="ocr-note">खुराक का समय पर्ची से पढ़ा नहीं जा सका। डॉक्टर या दवा के पत्ते पर लिखे अनुसार लें। (Dose times were not found on the label. Follow your doctor or the label.)</p>
        </div>
      );
    }

    const slots = [
      { key: 'morning', icon: '☀️', name: 'सुबह (Morning)', time: '08:00 AM', count: schedule.morning },
      { key: 'afternoon', icon: '🌤️', name: 'दोपहर (Afternoon)', time: '02:00 PM', count: schedule.afternoon },
      { key: 'night', icon: '🌙', name: 'रात (Night)', time: '09:00 PM', count: schedule.night },
    ];

    return (
      <div className="dosage-timeline">
        <h5 className="timeline-title">⏰ दैनिक खुराक समयरेखा (Daily Dosage Schedule):</h5>
        <div className="timeline-grid">
          {slots.map((slot) => (
            <div key={slot.key} className={`time-slot ${slot.count > 0 ? 'active-slot' : ''}`}>
              <span className="slot-icon">{slot.icon}</span>
              <div className="slot-name">{slot.name}</div>
              <div className="slot-time">{slot.time}</div>
              <div className="pill-status">{slot.count > 0 ? `💊 ${slot.count} ${slot.count === 1 ? 'dose' : 'doses'}` : '❌ No dose'}</div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const NOT_FOUND = 'नहीं मिला (Not detected)';

  return (
    <div className="ocr-scanner-card">
      <div className="section-header">
        <div className="section-title-wrap">
          <Camera className="section-icon" />
          <div>
            <h2>3. दवा पर्ची स्कैनर (Offline Medicine Packaging & OCR Parser)</h2>
            <p className="subtitle">On-device Tesseract (WebAssembly) OCR for Indian medicine labels, works offline</p>
          </div>
        </div>
      </div>

      {/* Preset Prescription Samples for Presentation */}
      <div className="preset-samples-bar">
        <div className="preset-label">
          <Sparkles size={16} />
          <span>प्रेजेंटेशन के लिए नमूना पर्ची चुनें (Demo Preset Prescriptions):</span>
        </div>
        <div className="sample-buttons">
          {SAMPLE_PRESCRIPTIONS.map((sample) => (
            <button
              key={sample.id}
              className="preset-sample-btn"
              onClick={() => handleSelectPresetSample(sample)}
            >
              <strong>{sample.title}</strong>
              <span>{sample.sub}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="scanner-layout">
        {/* Upload or Capture Box */}
        <div className="upload-box">
          <div className="dropzone">
            <Camera size={36} className="camera-icon" />
            <h3>दवा की फोटो अपलोड करें या खींचें</h3>
            <p>Upload prescription image or camera snapshot</p>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImageUpload}
              className="file-input"
            />
          </div>

          <p className="ocr-note">हाथ से लिखी पर्ची यह ऐप नहीं पढ़ सकता, सिर्फ़ छपी हुई लिखावट। उसके लिए नीचे दवाओं के नाम खुद जोड़ें। (Handwriting cannot be read. Printed labels, strips and typed prescriptions work best. For handwriting, add the medicine names yourself below.)</p>

          {(errorMsg || (ocrResult && !ocrResult.manual && !ocrResult.isDemo && ocrResult.parsed && !ocrResult.parsed.recognised)) && (
            <div className="hw-callout" role="status">
              ✍️ <strong>पढ़ नहीं पाया (शायद हाथ की लिखावट)।</strong> फोटो देखकर नीचे हर दवा का नाम जोड़ें: ऐप फिर भी हर दवा की सुरक्षा जाँच करेगा।<br />
              Could not read it (maybe handwriting). Look at your photo and add each medicine below. The app will still check each one against your Medical ID.
            </div>
          )}

          <div className="typed-box">
            <label htmlFor="typed-med"><Search size={14} /> दवा का नाम टाइप करके जोड़ें (Add a medicine by typing its name)</label>
            <input id="typed-med" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="e.g. Dolo, Azithral, Pan 40" autoComplete="off" />
            {searchMedicines(typed).length > 0 && (
              <div className="typed-suggestions">
                {searchMedicines(typed).map((m) => (
                  <button key={m.name} onClick={() => handlePickTyped(m)}>+ {m.name}{m.generics.length ? <span> · {m.generics.join(' + ')}</span> : null}</button>
                ))}
              </div>
            )}
            {manualItems.length > 0 && (
              <div className="manual-list">
                {manualItems.map(({ entry, doseText }) => (
                  <div key={entry.name} className="manual-row">
                    <strong>{entry.name}</strong>
                    <input value={doseText} onChange={(e) => setDoseFor(entry.name, e.target.value)} placeholder="Dose e.g. 1-0-1 / BD" aria-label={`Dose for ${entry.name}`} />
                    <button onClick={() => removeManual(entry.name)} aria-label={`Remove ${entry.name}`}>✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {image && (
            <div className="image-preview">
              <img src={image} alt="Uploaded packaging" />
            </div>
          )}

          {errorMsg && !loading && (
            <div className="ocr-error-box" role="alert">{errorMsg}</div>
          )}

          {loading && (
            <div className="progress-container">
              <div className="progress-status">
                <strong>स्कैन हो रहा है (Offline OCR Scanning...): {progress}%</strong>
                {statusText && <div className="scan-status">{statusText}</div>}
              </div>
              <div className="progress-bar-track">
                <div className="progress-bar-fill" style={{ width: `${progress}%` }}></div>
              </div>
            </div>
          )}
        </div>

        {/* OCR Result and Schedule */}
        <div className="ocr-result-panel">
          {ocrResult ? (
            <div className="parsed-card">
              <div className="parsed-header">
                <div>
                  <span className="parsed-badge">
                    {ocrResult.isDemo
                      ? '🧪 Demo sample (not a real scan)'
                      : ocrResult.manual
                        ? '⌨️ Typed medicine name'
                        : ocrResult.parsed.recognised
                          ? `✅ ${itemsOf(ocrResult.parsed).length} medicine${itemsOf(ocrResult.parsed).length > 1 ? 's' : ''} found`
                          : '⚠️ Could not understand this label'}
                  </span>
                  {!ocrResult.parsed.recognised && <h3>{NOT_FOUND}</h3>}
                </div>
                {ocrResult.parsed.recognised && (
                  <button className="voice-readout-btn" onClick={handleVoiceReadout}>
                    <Volume2 size={16} />
                    <span>{isSpeaking ? 'बोल रहा है...' : 'खुराक की आवाज़ सुनें (Voice Readout)'}</span>
                  </button>
                )}
              </div>

              {typeof ocrResult.confidence === 'number' && ocrResult.confidence < 60 && (
                <p className="ocr-note">⚠️ स्कैन की सटीकता कम है ({ocrResult.confidence}%)। नीचे का नतीजा ध्यान से जाँचें और बेहतर रोशनी में दोबारा फोटो लें। (Low scan confidence. Check the result carefully and retake the photo in better light.)</p>
              )}

              {ocrResult.parsed.expiry && ocrResult.parsed.expiry.unreadable && !itemsOf(ocrResult.parsed).some((i) => i.dosage) && (
                <div className="expiry-box unsure" role="note">
                  📅 एक्सपायरी तारीख साफ़ पढ़ी नहीं गई — पैक पर खुद देखें। (The expiry date could not be read clearly. Check the date printed on the pack yourself.)
                </div>
              )}
              {ocrResult.parsed.expiry && !ocrResult.parsed.expiry.unreadable && (
                <div className={`expiry-box ${ocrResult.parsed.expiry.expired ? 'expired' : ''} ${ocrResult.parsed.expiry.uncertain ? 'unsure' : ''}`} role={ocrResult.parsed.expiry.expired ? 'alert' : 'note'}>
                  {ocrResult.parsed.expiry.expired
                    ? <>⛔ <strong>एक्सपायर हो चुकी ({ocrResult.parsed.expiry.text}) — इस्तेमाल न करें।</strong><br />This medicine expired in {ocrResult.parsed.expiry.text}. Do not use it.</>
                    : <>📅 Expiry: <strong>{ocrResult.parsed.expiry.text}</strong> (not expired).</>}
                  {ocrResult.parsed.expiry.uncertain && <><br />⚠️ तारीख धुंधली थी, इसलिए ठीक से पढ़ने के लिए पैक पर खुद जाँचें। (The print was unclear. Please check the date on the pack yourself.)</>}
                  {!ocrResult.parsed.expiry.uncertain && !ocrResult.parsed.expiry.expired && <> Please also check the date on the pack yourself.</>}
                </div>
              )}

              {itemsOf(ocrResult.parsed).map((it, idx) => {
                const sf = safety[idx];
                const single = itemsOf(ocrResult.parsed).length === 1;
                const sched = getSchedule(it.dosage);
                return (
                  <div key={`${it.medicine}-${idx}`} className="med-item">
                    <h3 className="med-item-name">{idx + 1}. {it.medicine}</h3>
                    {(it.composition || (it.generics && it.generics.length > 0)) && (
                      <p className="med-generic">
                        Contains: {it.composition
                          ? it.composition.map((c) => `${c.generic}${c.strength ? ` ${c.strength}` : ''}`).join(' + ')
                          : it.generics.join(' + ')}
                      </p>
                    )}
                    {it.fuzzy && <p className="ocr-note">The text looked slightly unclear, so this name was matched to the closest known medicine. Check the spelling on your pack.</p>}
                    {it.inDictionary === false && <p className="ocr-note">⚠️ This name is not in the offline medicine list, or the text was unclear (it may be misread). Check the spelling on your prescription or pack, and ask a pharmacist.</p>}

                    <div className="parsed-details-grid">
                      <div className="detail-item"><span className="item-label">खुराक (Dosage):</span><strong className="item-value">{it.dosage || NOT_FOUND}</strong></div>
                      <div className="detail-item"><span className="item-label">समय (Timing):</span><strong className="item-value">{it.timing || NOT_FOUND}</strong></div>
                      <div className="detail-item"><span className="item-label">मात्रा (Strength):</span><strong className="item-value">{it.strength || NOT_FOUND}</strong></div>
                      <div className="detail-item"><span className="item-label">अवधि (Duration):</span><strong className="item-value">{it.duration || NOT_FOUND}</strong></div>
                    </div>

                    {sf && (
                      <div className={`safety-box safety-${sf.level}`} role={sf.level === 'alert' ? 'alert' : 'note'}>
                        <strong>
                          {sf.level === 'alert' && '🚫 सुरक्षा चेतावनी (Safety alert)'}
                          {sf.level === 'caution' && '⚠️ सावधानी (Caution)'}
                          {sf.level === 'ok' && '✅ कोई टकराव नहीं (No conflict found)'}
                          {sf.level === 'unknown' && 'ℹ️ सूची में नहीं (Not in safety list)'}
                        </strong>
                        {sf.messages.map((m, i) => (
                          <p key={i}>{m.en}<br /><span className="hi-line">{m.hi}</span></p>
                        ))}
                        {!sf.hasHistory && sf.level !== 'unknown' && (
                          <p className="hi-line">Fill the Medical ID tab (allergies, conditions) so this check can protect you better.</p>
                        )}
                      </div>
                    )}

                    {it.instructionHi && (
                      <div className="instruction-hi-box">
                        <strong>💡 हिंदी निर्देश:</strong>
                        <p>{it.instructionHi}</p>
                      </div>
                    )}

                    {single && it.dosage && renderDosageSchedule(it.dosage)}
                    {!single && sched && (
                      <p className="slot-line">☀️ सुबह {sched.morning} · 🌤️ दोपहर {sched.afternoon} · 🌙 रात {sched.night}</p>
                    )}
                  </div>
                );
              })}

              <p className="ocr-note verify-note">⚠️ दवा लेने से पहले डॉक्टर या फार्मासिस्ट से जांच ज़रूर करें। (Always confirm with your doctor or pharmacist before taking any medicine.)</p>

              <details className="raw-text-details">
                <summary>📋 Raw OCR Text Inspector</summary>
                <pre>{ocrResult.rawText}</pre>
              </details>
            </div>
          ) : (
            <div className="empty-ocr">
              <FileText size={32} />
              <p>ऊपर से कोई भी नमूना पर्ची चुनें या अपनी दवा की फोटो अपलोड करें।</p>
            </div>
          )}

          {/* History Log */}
          {savedScans.length > 0 && (
            <div className="scans-history-box">
              <h4><History size={16} /> पिछले स्कैन इतिहास (Saved IndexedDB Scans):</h4>
              <div className="history-list">
                {savedScans.slice(-3).reverse().map((scan) => (
                  <div key={scan.id} className="history-item" onClick={() => setOcrResult(scan)}>
                    <div>
                      <strong>{scan.parsed.medicine || 'Unknown medicine'}</strong>{itemsOf(scan.parsed).length > 1 ? ` +${itemsOf(scan.parsed).length - 1} more` : ` (${scan.parsed.dosage || '—'})`}
                      <div className="history-time">{scan.date} - {scan.timestamp}</div>
                    </div>
                    <ChevronRight size={16} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}