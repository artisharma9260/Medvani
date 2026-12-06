// src/components/LanguageSelector.jsx
import React from 'react';
import { LANGUAGES } from '../i18n/translations';
import { useLang } from '../i18n/LanguageContext';
import { Shield } from 'lucide-react';

export default function LanguageSelector() {
  const { selectLanguage } = useLang();

  return (
    <div className="lang-overlay">
      <div className="lang-card">
        {/* Logo */}
        <div className="lang-logo">
          <div className="lang-logo-icon">
            <Shield size={28} />
          </div>
          <h1 className="lang-app-name">MedVani</h1>
        </div>

        <h2 className="lang-title">Welcome / स्वागत / स्वागत / స్వాగతం</h2>
        <p className="lang-subtitle">
          Choose your language to continue<br />
          अपनी भाषा चुनें • आपली भाषा निवडा • మీ భాష ఎంచుకోండి
        </p>

        {/* Language Cards */}
        <div className="lang-grid">
          {LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              className="lang-option-btn"
              onClick={() => selectLanguage(lang.code)}
            >
              <span className="lang-flag">{lang.flag}</span>
              <span className="lang-native">{lang.nativeLabel}</span>
              <span className="lang-english">{lang.label}</span>
            </button>
          ))}
        </div>

        <p className="lang-note">
          You can change this anytime from the navigation bar.
        </p>
      </div>
    </div>
  );
}
