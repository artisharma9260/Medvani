// src/App.jsx
import React, { useState, useEffect } from 'react';
import { useLang } from './i18n/LanguageContext';
import { ttsEngine } from './services/speechService';
import Navbar from './components/Navbar';
import EmergencyVoicePlayer from './components/EmergencyVoicePlayer';
import MedicalIDForm from './components/MedicalIDForm';
import MedicineScanner from './components/MedicineScanner';
import HospitalDirectory from './components/HospitalDirectory';
import SymptomChecker from './components/SymptomChecker';
import WoundChecker from './components/WoundChecker';
import SupervisorPitchModal from './components/SupervisorPitchModal';
import LanguageSelector from './components/LanguageSelector';
import { AlertTriangle, Phone, X, HeartPulse } from 'lucide-react';
import './App.css';

export default function App() {
  const { translate, showSelector, langCode } = useLang();
  const [activeTab, setActiveTab] = useState('audio');
  const [showPitchModal, setShowPitchModal] = useState(false);
  const [showSosModal, setShowSosModal] = useState(false);
  const [showDisclaimer, setShowDisclaimer] = useState(() => {
    try { return localStorage.getItem('medvani_disclaimer_seen') !== '1'; } catch { return true; }
  });

  const dismissDisclaimer = () => {
    try { localStorage.setItem('medvani_disclaimer_seen', '1'); } catch { /* storage unavailable */ }
    setShowDisclaimer(false);
  };

  // Sync TTS engine language whenever langCode changes
  useEffect(() => {
    ttsEngine.setLanguage(langCode);
  }, [langCode]);

  if (showSelector) {
    return <LanguageSelector />;
  }

  return (
    <div className="app-container">
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onOpenPitch={() => setShowPitchModal(true)}
        onQuickSOS={() => setShowSosModal(true)}
      />

      {showDisclaimer && (
        <div className="disclaimer-banner" role="note">
          <AlertTriangle size={16} />
          <span>{translate('disclaimerText')}</span>
          <button onClick={dismissDisclaimer}>{translate('disclaimerDismiss')}</button>
        </div>
      )}

      <main className="main-content">
        {activeTab === 'audio' && <EmergencyVoicePlayer />}
        {activeTab === 'medical-id' && <MedicalIDForm />}
        {activeTab === 'ocr' && <MedicineScanner />}
        {activeTab === 'hospitals' && <HospitalDirectory />}
        {activeTab === 'symptoms' && <SymptomChecker />}
        {activeTab === 'wound' && <WoundChecker />}
      </main>

      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <HeartPulse size={16} className="footer-icon" />
            <span>{translate('footerBrand')}</span>
          </div>
          <p className="footer-note">{translate('footerNote')}</p>
        </div>
      </footer>

      {showPitchModal && <SupervisorPitchModal onClose={() => setShowPitchModal(false)} />}

      {showSosModal && (
        <div className="modal-overlay" onClick={() => setShowSosModal(false)}>
          <div className="modal-content sos-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title">
                <AlertTriangle className="sos-alert-icon" size={22} />
                <div>
                  <h3>{translate('sosModalTitle')}</h3>
                  <p>{translate('sosModalSub')}</p>
                </div>
              </div>
              <button className="close-btn" onClick={() => setShowSosModal(false)}><X size={18} /></button>
            </div>

            <div className="modal-body">
              <div className="sos-dial-grid">
                <a href="tel:112" className="sos-dial-card emergency-112">
                  <span className="sos-number">112</span>
                  <div className="sos-label">
                    <strong>National Emergency</strong>
                    <span>Police / Ambulance / Fire</span>
                  </div>
                  <Phone className="dial-icon" />
                </a>
                <a href="tel:108" className="sos-dial-card emergency-108">
                  <span className="sos-number">108</span>
                  <div className="sos-label">
                    <strong>Free Ambulance</strong>
                    <span>Emergency Medical Service</span>
                  </div>
                  <Phone className="dial-icon" />
                </a>
                <a href="tel:102" className="sos-dial-card emergency-102">
                  <span className="sos-number">102</span>
                  <div className="sos-label">
                    <strong>Pregnancy Ambulance</strong>
                    <span>Maternal & Infant Emergency</span>
                  </div>
                  <Phone className="dial-icon" />
                </a>
              </div>
            </div>

            <div className="modal-footer">
              <button className="close-sos-btn" onClick={() => setShowSosModal(false)}>
                {translate('closeBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}