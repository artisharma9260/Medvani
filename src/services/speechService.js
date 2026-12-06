// src/services/speechService.js
import { LANGUAGES } from '../i18n/translations';

class TextToSpeechEngine {
  constructor() {
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.selectedVoice = null;
    this.isRapidMode = false;
    this.langCode = 'hi'; // default
    this.listeners = new Set();
    this.initVoice();
  }

  // Set language from app language code (en/hi/mr/te)
  setLanguage(langCode) {
    this.langCode = langCode;
    this.initVoice();
  }

  getTtsLang() {
    const lang = LANGUAGES.find((l) => l.code === this.langCode);
    return lang ? lang.ttsLang : 'hi-IN';
  }

  // Load a feminine voice for the selected language
  initVoice() {
    if (!this.synth) return;

    const loadVoices = () => {
      const voices = this.synth.getVoices();
      const ttsLang = this.getTtsLang();

      // Try to find a female voice first (name heuristics)
      const feminineKeywords = ['female', 'woman', 'priya', 'lekha', 'heera', 'heami',
        'veena', 'kalpana', 'zira', 'google hindi female', 'google',
        'meera', 'aditi', 'sunita', 'sangita'];

      // 1. Female voice in target language
      let pick = voices.find((v) =>
        v.lang === ttsLang &&
        feminineKeywords.some((kw) => v.name.toLowerCase().includes(kw))
      );

      // 2. Any voice in target language
      if (!pick) {
        pick = voices.find((v) => v.lang === ttsLang);
      }

      // 3. Base language match (e.g. 'hi' for hi-IN)
      if (!pick) {
        const base = ttsLang.split('-')[0];
        pick = voices.find((v) => v.lang.startsWith(base));
      }

      // 4. English Indian female fallback
      if (!pick) {
        pick = voices.find((v) =>
          (v.lang === 'en-IN' || v.lang === 'en-US') &&
          feminineKeywords.some((kw) => v.name.toLowerCase().includes(kw))
        );
      }

      // 5. Any voice
      if (!pick && voices.length > 0) {
        pick = voices[0];
      }

      this.selectedVoice = pick || null;
      this.listeners.forEach((cb) => cb());
    };

    loadVoices();
    if (this.synth.onvoiceschanged !== undefined) {
      this.synth.onvoiceschanged = loadVoices;
    }
  }

  // Lets the UI react when the voice list finishes loading or the language changes
  subscribe(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  // 'local'        -> a voice for this language is installed on the phone (works offline)
  // 'online-only'  -> the voice for this language needs internet
  // 'none'         -> no matching voice was found
  // 'unsupported'  -> this browser has no speech support
  getVoiceStatus() {
    if (!this.synth) return 'unsupported';
    const voice = this.selectedVoice;
    if (!voice) return 'none';
    const wanted = this.getTtsLang().split('-')[0].toLowerCase();
    if (!voice.lang.toLowerCase().startsWith(wanted)) return 'none';
    return voice.localService ? 'local' : 'online-only';
  }

  setMode(rapid) {
    this.isRapidMode = rapid;
  }

  speak(fullText, rapidText = null, onEnd = null) {
    if (!this.synth) {
      console.warn('Web Speech API not supported.');
      if (onEnd) onEnd();
      return;
    }

    this.synth.cancel();

    const textToSpeak = this.isRapidMode && rapidText ? rapidText : fullText;
    const utterance = new SpeechSynthesisUtterance(textToSpeak);

    utterance.lang = this.getTtsLang();
    utterance.rate = this.isRapidMode ? 1.2 : 0.95;
    // Slightly higher pitch for a feminine sound
    utterance.pitch = 1.25;
    utterance.volume = 1;

    if (this.selectedVoice) {
      utterance.voice = this.selectedVoice;
    }

    utterance.onend = () => { if (onEnd) onEnd(); };
    utterance.onerror = () => { if (onEnd) onEnd(); };

    this.synth.speak(utterance);
  }

  stop() {
    if (this.synth) this.synth.cancel();
  }

  isSpeaking() {
    return this.synth ? this.synth.speaking : false;
  }
}

export const ttsEngine = new TextToSpeechEngine();