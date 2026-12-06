# 🛡️ MedVani 2.0 — Complete Project Explanation Guide

> **Use this document to answer any question your supervisor asks.** Every section maps to a likely question.

---

## 1. What is MedVani?

**MedVani** (Med = Medical, Vani = Voice/वाणी) is an **offline-first Progressive Web App (PWA)** that provides **emergency medical audio guidance** and a **medicine prescription parser** — designed specifically for **Indian users** in areas with poor/no internet connectivity.

### The Problem It Solves
In critical Indian medical emergencies (road accidents, heart attacks, snakebites), **internet is often unavailable**. Bystanders and family members **panic and don't know first-aid**. MedVani solves this by:
- Speaking step-by-step emergency instructions **in local languages** (Hindi, English, Marathi, Telugu)
- Working **100% offline** — no server, no cloud, no internet dependency
- Letting users create a **scannable Medical ID** (QR code) so first responders can instantly see blood group, allergies, medications

---

## 2. What are the Core Features? (4 Modules)

| # | Feature | Tab Name | What It Does |
|---|---------|----------|--------------|
| 1 | **Emergency Voice Player** | 🔊 Voice Guide | Reads aloud step-by-step first-aid instructions using the browser's Text-to-Speech API. Covers fractures, CPR, burns, snakebites, seizures, etc. Has **Detailed** and **Rapid** modes. Includes a **105 BPM CPR metronome**. |
| 2 | **Medical ID + QR Code** | 👤 Medical ID | User fills their profile (name, blood group, allergies, emergency contact, medications). Stored in **IndexedDB**. Generates a **pure SVG QR code** scannable by any phone — even offline. Also has **SOS dispatch** via WhatsApp/SMS with GPS location. |
| 3 | **Medicine/Prescription Scanner** | 📷 Medicine OCR | Upload a photo of a medicine strip or prescription → **Tesseract.js (WebAssembly)** runs OCR entirely in-browser → parses dosage (1-0-1), timing (after food), strength (500mg) → shows a **visual dosage timeline** (morning/afternoon/night) with **Hindi explanation**. Also has preset demo samples for presentations. |
| 4 | **Hospital Directory & Helplines** | 📞 Helplines | Lists national emergency helplines (112, 108, 102) with **one-tap dialing**. Shows nearby 24x7 hospitals with ICU beds, phone, and Google Maps directions. |

---

## 3. Tech Stack — What Technologies Are Used & Why?

| Technology | Role | Why This Choice? |
|------------|------|-----------------|
| **React 19** | Frontend UI framework | Component-based architecture, efficient re-rendering, large ecosystem |
| **Vite 6** | Build tool & dev server | Extremely fast HMR (Hot Module Replacement), faster than Webpack |
| **IndexedDB** | Client-side database | W3C standard, works 100% offline, stores structured data (medical profiles, scan history) in the browser |
| **Web Speech API** | Text-to-Speech engine | Built into every modern browser, needs zero external libraries, supports Hindi/Marathi/Telugu voices |
| **Tesseract.js** | OCR (Optical Character Recognition) | Runs **WebAssembly** in the browser thread — no data sent to any server. Parses text from medicine packaging images |
| **Lucide React** | Icon library | Lightweight, tree-shakable SVG icons |
| **Service Worker + manifest.json** | PWA (Progressive Web App) | Enables app installation on phone home screen, offline caching with cache-first strategy |
| **Docker + Nginx** | Production deployment | Multi-stage Docker build; Nginx serves static files with gzip compression and security headers |
| **GitHub Actions** | CI/CD pipeline | Auto-deploys to GitHub Pages on every push to `main` |

---

## 4. Architecture — How Does It All Fit Together?

```mermaid
graph TD
    A["User Opens MedVani"] --> B["Language Selector Screen"]
    B -->|"Picks Hindi/English/Marathi/Telugu"| C["Main App with 4 Tabs"]
    
    C --> D["🔊 Emergency Voice Player"]
    C --> E["👤 Medical ID Form"]
    C --> F["📷 Medicine OCR Scanner"]
    C --> G["📞 Hospital Directory"]
    
    D -->|"Web Speech API"| H["Browser TTS Engine"]
    E -->|"Save/Load"| I["IndexedDB - medical_id store"]
    E -->|"Generate"| J["Pure JS SVG QR Code"]
    F -->|"Image Upload"| K["Tesseract.js WASM Worker"]
    K -->|"Extracted Text"| L["Regex Pattern Parser"]
    F -->|"Save Scan"| M["IndexedDB - scanned_prescriptions store"]
    
    N["Service Worker - sw.js"] -->|"Cache-First Strategy"| O["Offline Capability"]
```

---

## 5. Key File Structure Explained

```
medvani/
├── index.html                          # Entry point, registers Service Worker
├── public/
│   ├── manifest.json                   # PWA config (app name, icons, theme)
│   └── sw.js                           # Service Worker for offline caching
├── src/
│   ├── main.jsx                        # React root — wraps App in LanguageProvider
│   ├── App.jsx                         # Main layout — tab routing, SOS modal
│   ├── App.css                         # All styling (29KB, single CSS file)
│   ├── components/
│   │   ├── LanguageSelector.jsx        # First-time language picker screen
│   │   ├── Navbar.jsx                  # Top bar + tab navigation + SOS button
│   │   ├── EmergencyVoicePlayer.jsx    # Module 1: TTS voice player
│   │   ├── MedicalIDForm.jsx           # Module 2: Profile + QR + SOS dispatch
│   │   ├── MedicineScanner.jsx         # Module 3: OCR scanner + dosage timeline
│   │   ├── HospitalDirectory.jsx       # Module 4: Helplines + hospitals
│   │   └── SupervisorPitchModal.jsx    # Presentation summary modal
│   ├── services/
│   │   ├── speechService.js            # TextToSpeechEngine class (Web Speech API)
│   │   └── ocrService.js               # Tesseract worker + regex parser + presets
│   ├── db/
│   │   └── schema.js                   # IndexedDB init, CRUD for profiles & scans
│   ├── config/
│   │   └── emergencyConfig.js          # All emergency procedures, helplines, hospitals (4-lang)
│   ├── i18n/
│   │   ├── translations.js             # 521 lines of UI text in en/hi/mr/te
│   │   └── LanguageContext.jsx         # React Context for global language state
│   └── utils/
│       └── qrCode.js                   # Pure JS QR code SVG generator (no library)
├── Dockerfile                          # Multi-stage: Node build → Nginx serve
├── docker-compose.yml                  # Single service, port 8080:80
├── nginx.conf                          # Gzip, SPA routing, security headers
└── .github/workflows/deploy.yml        # Auto-deploy to GitHub Pages on push
```

---

## 6. How Does Each Feature Work Internally?

### 6.1 Emergency Voice Player ([EmergencyVoicePlayer.jsx](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/components/EmergencyVoicePlayer.jsx))

- **Data Source**: All emergency procedures are stored in [emergencyConfig.js](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/config/emergencyConfig.js) — a ~34KB file with procedures like Fracture, CPR, Burns, Snakebite, Seizure, Choking, etc. Each procedure has `title`, `rapidInstruction`, `steps[]`, and `warnings[]` in 4 languages.
- **TTS Engine**: [speechService.js](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/services/speechService.js) wraps the browser's `window.speechSynthesis` API. It tries to pick a **feminine voice** (using name heuristics like "Priya", "Lekha", "Google Hindi Female").
- **Two Modes**:
  - **गहन (Detailed)**: Speaks full steps at rate `0.95` — for calm situations
  - **त्वरित (Rapid)**: Speaks only the rapid instruction at rate `1.2` — for true emergencies
- **CPR Metronome**: When CPR is selected, a `setInterval` at 285ms (~105 BPM) creates a visual beat indicator to help maintain correct chest compression rhythm.
- **Search & Filter**: Users can search procedures by name and filter by category (Trauma, Cardiovascular, Bites, etc.)

### 6.2 Medical ID + QR Code ([MedicalIDForm.jsx](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/components/MedicalIDForm.jsx))

- **Data Stored**: Name, blood group, emergency contacts (primary + secondary), chronic conditions, allergies, medications, organ donor status, ABHA health ID
- **Persistence**: Saved in **IndexedDB** (`medvani_local_db` → `medical_id` object store) via [schema.js](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/db/schema.js). Data survives browser refresh, tab close, even device restart.
- **QR Code**: Generated using a **pure JavaScript** implementation in [qrCode.js](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/utils/qrCode.js) — no external QR library. It builds a QR matrix with finder patterns and timing patterns, encodes patient data as a JSON payload, and renders it as inline SVG.
- **SOS Dispatch**: Composes an emergency message with patient data + GPS coordinates → sends via:
  - **WhatsApp** (`https://wa.me/?text=...`)
  - **SMS** (`sms:number?body=...`)
- **Demo Autofill**: A "⚡ Demo Fill" button instantly populates the form with sample Indian patient data for presentation purposes.

### 6.3 Medicine Scanner / OCR ([MedicineScanner.jsx](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/components/MedicineScanner.jsx))

- **How OCR Works**: Uses **Tesseract.js** which compiles the Tesseract C++ OCR engine to **WebAssembly**. A web worker runs entirely in the browser — **no image data leaves the device**.
- **Parsing Pipeline** (in [ocrService.js](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/services/ocrService.js)):
  1. Image uploaded → Tesseract extracts raw text
  2. Regex patterns match Indian prescription conventions:
     - Dosage: `1-0-1`, `1-1-1`, `0-0-1` etc.
     - Timing: `after food`, `before food`, `empty stomach`, `खाना खाने के बाद`
     - Strength: `500mg`, `250ml`
     - Medicine names: Paracetamol, Amoxicillin, Pan-40, Dolo 650, etc.
  3. Generates a Hindi instruction string automatically
- **Dosage Timeline**: Visual morning ☀️ / afternoon 🌤️ / night 🌙 schedule based on the dosage code (e.g., 1-0-1 = morning & night)
- **Voice Readout**: After parsing, user can tap to hear dosage instructions spoken aloud in Hindi
- **Preset Samples**: 3 built-in demo prescriptions (Paracetamol, Amoxicillin, Pan-40) for presentations when no real medicine packaging is available
- **Scan History**: Saved in IndexedDB (`scanned_prescriptions` store), last 3 scans shown

### 6.4 Hospital Directory ([HospitalDirectory.jsx](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/components/HospitalDirectory.jsx))

- **Helplines**: National emergency numbers (112, 108, 102, 1800-599-0019 etc.) with one-tap `tel:` links
- **Hospital Data**: Sample Delhi-NCR hospitals stored in [emergencyConfig.js](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/config/emergencyConfig.js) with name, address, phone, type (Government/Trauma/Cardiac), ICU bed info, distance
- **Search + Filter**: Search by hospital name/address, filter by type
- **Actions**: One-tap call and Google Maps directions

---

## 7. How Does Offline Capability Work? (PWA Architecture)

Three layers make it work offline:

| Layer | File | What It Does |
|-------|------|-------------|
| **Service Worker** | [sw.js](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/public/sw.js) | Intercepts all HTTP requests. Uses **cache-first** strategy: if asset is in cache → serve instantly; if not → fetch from network and cache the response. On HTML requests when offline → serves cached `index.html`. |
| **Web App Manifest** | [manifest.json](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/public/manifest.json) | Tells the browser this is installable. Sets app name, theme color, display mode (`standalone`), and icons. User gets "Add to Home Screen" prompt. |
| **IndexedDB** | [schema.js](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/db/schema.js) | All user data (medical profile, scan history) is stored in the browser's local database — **never needs a server**. |

> [!IMPORTANT]
> The key differentiator: MedVani has **zero backend server**. Everything runs client-side. No Firebase, no REST API, no cloud database.

---

## 8. Multilingual System — How Does i18n Work?

- **4 Languages**: English, Hindi (हिंदी), Marathi (मराठी), Telugu (తెలుగు)
- **Implementation**: [translations.js](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/i18n/translations.js) contains **521 lines** of key-value UI translations
- **Context API**: [LanguageContext.jsx](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/i18n/LanguageContext.jsx) provides a React Context with:
  - `translate(key)` → returns the text in the currently selected language
  - `selectLanguage(code)` → switches language and persists to `localStorage`
  - `langCode` → current language code (en/hi/mr/te)
- **First Visit**: User sees a full-screen language picker ([LanguageSelector.jsx](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/src/components/LanguageSelector.jsx)). Choice is saved in `localStorage` key `medvani_language`.
- **TTS Language Sync**: When language changes, the speech engine re-selects a matching voice using `ttsLang` (e.g., `hi-IN`, `mr-IN`)

---

## 9. Deployment & DevOps

### Local Development
```bash
npm install        # Install dependencies
npm run dev        # Start Vite dev server with HMR
```

### Docker Deployment
```bash
docker-compose up --build   # Builds & runs on port 8080
```
- **Multi-stage Dockerfile**: Stage 1 (Node 20) builds the Vite production bundle; Stage 2 (Nginx Alpine) serves the static `dist/` folder
- **Nginx config**: Gzip compression, 30-day cache for static assets, SPA routing fallback, security headers (X-Frame-Options, XSS protection)

### CI/CD — GitHub Pages
- [deploy.yml](file:///c:/Users/aarav/OneDrive/Desktop/MedVani/medvani/.github/workflows/deploy.yml) triggers on push to `main` → builds → deploys to GitHub Pages automatically

---

## 10. Likely Supervisor Questions & Answers

### Q: "Why offline-first? Why not just use the internet?"
> In rural India, during emergencies like accidents or natural disasters, network connectivity is frequently unavailable. 76.7% of our survey respondents preferred Hindi voice guidance. MedVani ensures zero-latency medical assistance regardless of connectivity.

### Q: "Where is the backend / database?"
> There is no backend. All data is stored in **IndexedDB** (a W3C-standard browser database). This is a deliberate design choice — it eliminates server costs, removes single points of failure, and ensures the app works during network outages or power grid failures.

### Q: "How does the OCR work without sending data to a server?"
> We use **Tesseract.js**, which compiles the Tesseract OCR engine (originally by HP/Google) into **WebAssembly (WASM)**. The entire OCR processing happens inside the browser's thread — no patient prescription data ever leaves the device. This also addresses **data privacy concerns**.

### Q: "Is this a real app or just a prototype?"
> It's a **functional MVP (Minimum Viable Product)**. It works on any modern mobile/desktop browser, can be installed as a PWA to the home screen, and has Docker + CI/CD deployment infrastructure. The emergency procedures, OCR parsing, and voice features are all fully functional.

### Q: "How is the QR code generated?"
> We wrote a **pure JavaScript QR code generator** from scratch — no external library. It creates QR finder patterns, timing patterns, and encodes patient data as JSON payload. The output is an inline SVG rendered directly in the DOM. It's scannable by any standard QR reader app.

### Q: "What survey data backs this project?"
> A 30-respondent survey found:
> - **76.7%** prefer Hindi voice instructions for emergencies
> - **33.3%** had lowest confidence in handling fractures
> - **20.0%** showed high panic index for CPR & bleeding situations
> These insights directly shaped the feature priorities and language support.

### Q: "What's the CPR metronome?"
> The AHA (American Heart Association) recommends chest compressions at **100-120 BPM**. MedVani includes a visual beat indicator pulsing at **~105 BPM** (setInterval at 285ms) to help bystanders maintain correct compression rhythm during CPR.

### Q: "What tech stack is this built with?"
> React 19 + Vite 6 (frontend), IndexedDB (data persistence), Web Speech API (TTS), Tesseract.js WebAssembly (OCR), pure JS QR generator, Service Worker (PWA/offline), Docker + Nginx (deployment), GitHub Actions (CI/CD).

### Q: "Why no TypeScript?"
> We used JavaScript for faster prototyping in the MVP phase. TypeScript type definitions (`@types/react`) are present in devDependencies for IDE IntelliSense support, but strict TS compilation wasn't prioritized for this initial version.

### Q: "Can this scale? What would you add next?"
> Possible next steps:
> - Real hospital API integration (Google Places / government NHA ABHA APIs)
> - Voice input (Speech-to-Text) for hands-free use during emergencies
> - More languages (Tamil, Bengali, Kannada)
> - Offline-cached Tesseract language data for Hindi OCR
> - Push notifications for medicine reminders
> - Integration with India's ABHA (Ayushman Bharat Health Account)

---

## 11. Key Numbers to Remember

| Metric | Value |
|--------|-------|
| Total source files | ~18 files (excluding node_modules) |
| Total components | 7 React components |
| Languages supported | 4 (English, Hindi, Marathi, Telugu) |
| Emergency procedures | 6+ (Fracture, CPR, Burns, Snakebite, Seizure, Choking) |
| External runtime dependencies | 3 (`react`, `react-dom`, `tesseract.js`, `lucide-react`) |
| Backend servers | **0** (fully client-side) |
| IndexedDB object stores | 2 (`medical_id`, `scanned_prescriptions`) |
| Survey respondents | 30 |
| Offline latency | **0 ms** (everything runs locally) |
