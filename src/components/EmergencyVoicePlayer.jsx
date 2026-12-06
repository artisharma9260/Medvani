// src/components/EmergencyVoicePlayer.jsx
import React, { useState, useEffect, useRef } from 'react';
import { ttsEngine } from '../services/speechService';
import { cprMetronome } from '../services/cprMetronome';
import { EMERGENCY_PROCEDURES } from '../config/emergencyConfig';
import { useLang } from '../i18n/LanguageContext';
import { Volume2, Square, Zap, BookOpen, Search, ShieldAlert, Play, CheckCircle, Activity } from 'lucide-react';

export default function EmergencyVoicePlayer() {
  const { langCode, translate } = useLang();
  const [activeProcedure, setActiveProcedure] = useState(EMERGENCY_PROCEDURES[1]);
  const [isRapid, setIsRapid] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [cprBeatActive, setCprBeatActive] = useState(false);
  const [metronomeRunning, setMetronomeRunning] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState(ttsEngine.getVoiceStatus());
  const beatFlashRef = useRef(null);

  // Build dynamic category list in current language
  const allCategories = ['All', ...new Set(EMERGENCY_PROCEDURES.map((p) => p.category[langCode] || p.category.en))];

  const filteredProcedures = EMERGENCY_PROCEDURES.filter((proc) => {
    const title = proc.title[langCode] || proc.title.en;
    const cat = proc.category[langCode] || proc.category.en;
    const matchesSearch = title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCat = selectedCategory === 'All' || cat === selectedCategory;
    return matchesSearch && matchesCat;
  });

  const getLang = (obj) => obj[langCode] || obj.en;

  const handleModeToggle = (rapidState) => {
    setIsRapid(rapidState);
    ttsEngine.setMode(rapidState);
  };

  const handlePlayVoice = (procedure) => {
    setActiveProcedure(procedure);
    setIsPlaying(true);
    stopCprMetronome();

    const rapid = getLang(procedure.rapidInstruction);
    const stepsText = (procedure.steps[langCode] || procedure.steps.en).join('. ');
    const full = `${getLang(procedure.title)}. ${rapid}. ${stepsText}`;

    ttsEngine.speak(full, rapid, () => setIsPlaying(false));

    if (procedure.id === 'cpr') startCprMetronome();
  };

  const startCprMetronome = () => {
    const bpm = activeCprBpm();
    cprMetronome.start(bpm, () => {
      setCprBeatActive(true);
      clearTimeout(beatFlashRef.current);
      beatFlashRef.current = setTimeout(() => setCprBeatActive(false), 150);
    });
    setMetronomeRunning(true);
  };

  const stopCprMetronome = () => {
    cprMetronome.stop();
    clearTimeout(beatFlashRef.current);
    setCprBeatActive(false);
    setMetronomeRunning(false);
  };

  const activeCprBpm = () => {
    const cpr = EMERGENCY_PROCEDURES.find((p) => p.id === 'cpr');
    return (cpr && cpr.bpm) || 105;
  };

  const handleStop = () => {
    ttsEngine.stop();
    stopCprMetronome();
    setIsPlaying(false);
  };

  useEffect(() => {
    return () => { stopCprMetronome(); ttsEngine.stop(); };
  }, []);

  // Keep the "voice may need internet" notice in sync with the installed voices
  useEffect(() => {
    const update = () => setVoiceStatus(ttsEngine.getVoiceStatus());
    update();
    return ttsEngine.subscribe(update);
  }, [langCode]);

  return (
    <div className="voice-player-card">
      <div className="section-header">
        <div className="section-title-wrap">
          <Volume2 className="section-icon" />
          <div>
            <h2>{translate('voiceGuideTitle')}</h2>
            <p className="subtitle">{translate('voiceGuideSubtitle')}</p>
          </div>
        </div>

        <div className="mode-toggle-group">
          <button className={`mode-btn ${!isRapid ? 'active-detailed' : ''}`} onClick={() => handleModeToggle(false)}>
            <BookOpen size={15} />
            <span>{translate('detailedMode')}</span>
          </button>
          <button className={`mode-btn ${isRapid ? 'active-rapid' : ''}`} onClick={() => handleModeToggle(true)}>
            <Zap size={15} />
            <span>{translate('rapidMode')}</span>
          </button>
        </div>
      </div>

      <div className={`mode-banner ${isRapid ? 'rapid-banner' : 'detailed-banner'}`}>
        {isRapid ? translate('rapidModeActive') : translate('detailedModeActive')}
      </div>

      {voiceStatus !== 'local' && (
        <div className="voice-warning" role="status">
          🔇 {translate('voiceOfflineWarning')}
        </div>
      )}

      <div className="filter-bar">
        <div className="search-input-wrap">
          <Search size={15} className="search-icon" />
          <input
            type="text"
            placeholder={translate('searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="category-pills">
          {allCategories.map((cat) => (
            <button key={cat} className={`cat-pill ${selectedCategory === cat ? 'active' : ''}`} onClick={() => setSelectedCategory(cat)}>
              {cat === 'All' ? translate('allTypes') : cat}
            </button>
          ))}
        </div>
      </div>

      <div className="procedure-grid">
        {/* Procedure List */}
        <div className="procedure-list">
          <h4 className="list-title">{translate('procedureListTitle')} ({filteredProcedures.length})</h4>
          {filteredProcedures.map((proc) => {
            const isSelected = activeProcedure?.id === proc.id;
            return (
              <div key={proc.id} className={`procedure-item ${isSelected ? 'selected' : ''}`} onClick={() => setActiveProcedure(proc)}>
                <div className="proc-info">
                  <span className="proc-icon">{proc.icon}</span>
                  <div>
                    <h4 className="proc-title">{getLang(proc.title)}</h4>
                    <span className="proc-sub">{getLang(proc.category)}</span>
                  </div>
                </div>
                <button
                  className={`play-btn ${isPlaying && isSelected ? 'playing' : ''}`}
                  onClick={(e) => { e.stopPropagation(); isPlaying && isSelected ? handleStop() : handlePlayVoice(proc); }}
                >
                  {isPlaying && isSelected ? <><Square size={13} /><span>{translate('stopBtn')}</span></> : <><Play size={13} /><span>{translate('playBtn')}</span></>}
                </button>
              </div>
            );
          })}
        </div>

        {/* Detail Card */}
        <div className="procedure-detail-card">
          {activeProcedure ? (
            <>
              <div className="detail-header">
                <span className="detail-icon">{activeProcedure.icon}</span>
                <div>
                  <span className="category-tag">{getLang(activeProcedure.category)}</span>
                  <h3>{getLang(activeProcedure.title)}</h3>
                </div>
              </div>

              <button
                className={`voice-trigger-btn ${isPlaying ? 'speaking' : ''}`}
                onClick={() => isPlaying ? handleStop() : handlePlayVoice(activeProcedure)}
              >
                {isPlaying ? <><Square size={16} /><span>{translate('stopVoiceBtn')}</span></> : <><Volume2 size={16} /><span>{translate('playVoiceBtn')} ({isRapid ? translate('rapidMode') : translate('detailedMode')})</span></>}
              </button>

              {/* CPR Metronome */}
              {activeProcedure.id === 'cpr' && (
                <div className={`cpr-metronome-box ${cprBeatActive ? 'pulse-beat' : ''}`}>
                  <div className="cpr-info">
                    <Activity className={`cpr-pulse-icon ${cprBeatActive ? 'beat' : ''}`} />
                    <div>
                      <strong>{translate('cprBpmTitle')}</strong>
                      <p>{translate('cprBpmSub')}</p>
                    </div>
                  </div>
                  <div className={`beat-visualizer ${cprBeatActive ? 'active-flash' : ''}`}>
                    {cprBeatActive ? translate('pushNow') : 'READY'}
                  </div>
                  <button
                    className="metronome-only-btn"
                    onClick={() => (metronomeRunning ? stopCprMetronome() : startCprMetronome())}
                  >
                    {metronomeRunning ? translate('metronomeStop') : translate('metronomeStart')}
                  </button>
                </div>
              )}

              <div className="rapid-instruction-box">
                <strong>⚡ {translate('rapidActionLabel')}:</strong>
                <p>{getLang(activeProcedure.rapidInstruction)}</p>
              </div>

              {activeProcedure.steps && (
                <div className="steps-container">
                  <h4>📝 {translate('stepsLabel')}:</h4>
                  <ul className="steps-list">
                    {(activeProcedure.steps[langCode] || activeProcedure.steps.en).map((step, idx) => (
                      <li key={idx}>
                        <CheckCircle size={14} className="step-check" />
                        <span>{step}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {activeProcedure.warnings && (
                <div className="warning-box">
                  <div className="warning-header">
                    <ShieldAlert size={16} />
                    <strong>{translate('warningsLabel')}:</strong>
                  </div>
                  <ul>
                    {(activeProcedure.warnings[langCode] || activeProcedure.warnings.en).map((w, i) => (
                      <li key={i}>⚠️ {w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : (
            <div className="empty-selection"><p>Select a procedure from the list.</p></div>
          )}
        </div>
      </div>
    </div>
  );
}