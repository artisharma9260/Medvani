// src/components/Navbar.jsx
import React from 'react';
import { Shield, Volume2, User, Camera, PhoneCall, Award, AlertTriangle, Globe, Stethoscope, Bandage } from 'lucide-react';
import { useLang } from '../i18n/LanguageContext';
import { LANGUAGES } from '../i18n/translations';

export default function Navbar({ activeTab, setActiveTab, onOpenPitch, onQuickSOS }) {
  const { translate, langCode, selectLanguage } = useLang();

  return (
    <header className="navbar-container">
      <div className="navbar-top">
        <div className="brand-logo" onClick={() => setActiveTab('audio')}>
          <div className="logo-icon-wrap">
            <Shield className="logo-icon" />
          </div>
          <div>
            <h1 className="brand-title">MedVani <span className="brand-badge">MVP 2.0</span></h1>
            <p className="brand-tagline">{translate('appTagline')}</p>
          </div>
        </div>

        <div className="navbar-actions">
          <div className="offline-badge">
            <span className="dot-indicator"></span>
            <span className="offline-text">{translate('offlineBadge')}</span>
          </div>

          {/* Language Switcher */}
          <div className="lang-switcher">
            <Globe size={14} />
            <select
              value={langCode}
              onChange={(e) => selectLanguage(e.target.value)}
              className="lang-select"
              title={translate('changeLang')}
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          <button className="pitch-btn" onClick={onOpenPitch}>
            <Award size={15} />
            <span>{translate('supervisorBrief')}</span>
          </button>

          <button className="sos-emergency-btn" onClick={onQuickSOS}>
            <AlertTriangle size={16} />
            <span>{translate('sosBtnLabel')}</span>
          </button>
        </div>
      </div>

      <nav className="nav-tabs">
        <button className={`tab-btn ${activeTab === 'audio' ? 'active' : ''}`} onClick={() => setActiveTab('audio')}>
          <Volume2 size={16} />
          <span>{translate('tab1')}</span>
        </button>
        <button className={`tab-btn ${activeTab === 'medical-id' ? 'active' : ''}`} onClick={() => setActiveTab('medical-id')}>
          <User size={16} />
          <span>{translate('tab2')}</span>
        </button>
        <button className={`tab-btn ${activeTab === 'ocr' ? 'active' : ''}`} onClick={() => setActiveTab('ocr')}>
          <Camera size={16} />
          <span>{translate('tab3')}</span>
        </button>
        <button className={`tab-btn ${activeTab === 'hospitals' ? 'active' : ''}`} onClick={() => setActiveTab('hospitals')}>
          <PhoneCall size={16} />
          <span>{translate('tab4')}</span>
        </button>
        <button className={`tab-btn ${activeTab === 'symptoms' ? 'active' : ''}`} onClick={() => setActiveTab('symptoms')}>
          <Stethoscope size={16} />
          <span>{translate('tab5')}</span>
        </button>
        <button className={`tab-btn ${activeTab === 'wound' ? 'active' : ''}`} onClick={() => setActiveTab('wound')}>
          <Bandage size={16} />
          <span>{translate('tab6')}</span>
        </button>
      </nav>
    </header>
  );
}
