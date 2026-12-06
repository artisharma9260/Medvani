# MedVani

Offline-first, audio-guided first-aid and medicine label assistant (Progressive Web App).

## Run

```bash
npm install
npm run dev        # development
npm run build      # production build into dist/
npm run preview    # serve the production build locally
npm test           # unit tests for the medicine label parser
```

`npm run dev` and `npm run build` first copy the OCR engine (Tesseract WebAssembly
core, worker and English model) from `node_modules` into `public/tesseract/`
(see `scripts/copy-ocr-assets.mjs`). The app serves these files itself, so medicine
scanning works with no internet after the first visit.

## Symptom checker and medicine safety check

Tab 5 suggests the likely **type of problem and how urgent it is**, plus safe
over-the-counter options. The OCR scanner also checks every scanned medicine against
the user's Medical ID (allergies, conditions, current medicines).

How it works (3 layers, all on the phone, no internet):

1. **Red-flag rules** (chest pain, trouble breathing, stroke signs, heavy bleeding, ...)
   go straight to "Call 108 / 112". No ML is involved in this step.
2. **Naive Bayes model** (63 symptoms, 30 condition types) ranks the likely conditions.
   The weights are stored in `public/model/symptom_model.json` (about 47 KB).
3. **Medicine table**, filtered by age, pregnancy and Medical ID history
   (allergies such as penicillin/NSAIDs; ulcer, kidney, liver, asthma, heart, blood thinners).

Files:

- `ml/knowledge_base.json`: conditions, symptoms, medicines and safety rules. **Have a doctor
  or faculty member review this file.** It is the single place to edit medical content.
- `ml/train_model.py`: simulates cases from the knowledge base, trains the model, prints
  accuracy, and writes `public/model/symptom_model.json`.
  Retrain after editing: `pip install -r ml/requirements.txt` then `npm run train-model`.
- `src/services/symptomEngine.js`: the rules, prediction and medicine checks used by the app.

### Training data

- `ml/prepare_dataset.py` cleans the public disease-symptom dataset (Mendeley Data, described in
  arXiv 2506.13610; **check its licence and cite it in the report**) into
  `ml/data/disease_symptom_dataset_clean.csv`.
- `ml/data/mapping.json` maps the dataset's diseases and symptoms to MedVani's 30 conditions and 63 symptoms.
  Usable rows cover 17 of the 30 conditions. The other 13 (burns, cuts, appendicitis, anaphylaxis, ...) have no dataset rows
  and learn from the knowledge base only.
- Training blends the two sources: dataset rows get 25% of the weight for the conditions they cover, and only for symptoms the knowledge base approves.
- `ml/data/review_for_doctor.md` is rewritten on every training run. It lists where the dataset and the knowledge
  base disagree, for a doctor or faculty member to settle.

### Honest limits (state these in the report)

- **No real patient records were used.** The dataset is compiled from medical sources: its rows are combinations of each
  disease's symptom list, not individual patients. Some of its links look medically odd (for example migraine with stiff neck).
- Accuracy: before any tuning to this dataset, a model built from the knowledge base alone ranked the right
  condition first 66.5% and in the top 3 88.7% of the time on its 194 usable rows. **Use these numbers.**
  Afterwards the knowledge base was adjusted (a chest-infection condition was added and fever was linked to high fever,
  after looking at wrong answers and at this dataset), so the later figures the script prints are no longer independent
  and the leave-one-out figure is inflated further (sibling rows of the same disease are in the training data).
  For a fair test, ask a doctor for a few dozen realistic cases they have NOT shown you and score the model on those.
- The dataset can only calibrate symptoms the knowledge base already lists. Extra links it suggests (for example
  common cold with chest pain) are not learned; they appear in `ml/data/review_for_doctor.md` for a doctor to decide.
- Vague reports (one or two common symptoms) cannot be separated reliably. The app asks for more symptoms.
- Doses are intentionally not shown. The app tells users to follow the label or ask a pharmacist.
- It supports 30 common conditions only. Wound-photo hints are a separate, experimental part of the Wound Check tab (see below).

## Medicine scanner: what it can and cannot read

Works on **printed** text: medicine strips and boxes, pharmacy-printed or typed prescriptions.
**It cannot read handwriting.** For a handwritten prescription, the person looks at the photo and adds each medicine by typing
its name (with suggestions) and an optional dose such as 1-0-1. Every medicine on that list gets the same Medical ID safety check.

How a photo is read (all on the phone):

1. A Web Worker straightens a tilted photo and makes up to 3 cleaned versions (contrast, adaptive black-and-white
   for shadows and uneven light, inverted for dark labels).
2. Tesseract reads them in up to 6 attempts (two layout modes), stopping early when the result is clear.
   The attempts are merged, so a medicine found in any attempt is kept.
3. The parser (`src/services/medicineParser.js`) finds **every medicine** on the page (a prescription lists several),
   matches brand names with small OCR mistakes allowed (`src/data/medicines.js`, about 100 Indian brands and generics),
   and reads dose (`1-0-1`, `BD`, `TDS`), timing, duration, strength, composition and **expiry date**.
4. Every medicine is checked against the Medical ID (allergies, conditions, current medicines). An expired medicine
   shows a red warning.

Safety rules in the parser: a missing field is shown as "not detected", never guessed. A strength with a letter stuck
to the number (a misread "500 mg") is ignored. A repaired expiry date is marked "check the pack yourself", and an
unreadable one says so.

Measured on the 10 synthetic test photos in `tests/ocr/` (a rough check, not real-world accuracy):

| | Before | Now |
|---|---|---|
| Expected details shown by the app | 12 of 36 (33%) | 35 of 36 (97%) |
| Medicines per prescription | 1 | all |
| Wrong medicines found in 16,000 lines of ordinary English | not measured | 1 |

Honest limits:

- Real photos are harder than these test images. Measure on your own strips and prescriptions (see `tests/ocr/README.md`).
- Reading can take 15-20 seconds on a desktop for a difficult strip, and longer on a low-end phone.
- The brand dictionary was written from general knowledge and has **not been checked by a pharmacist**. Add or fix
  entries in `src/data/medicines.js`. A medicine that is not in the list is still shown (if it follows "Tab/Cap")
  but the safety check says "not in the safety list".

## Wound Check (tab 6)

A guided check. The questions decide the advice; the optional photo hint is described below. The person says what caused the wound (cut, scrape, burn, bruise, puncture, stab,
animal bite, snakebite), where it is, and answers a few yes/no questions. The app gives:

- the likely wound type and an urgency level (emergency / doctor today / doctor in 1-2 days / home care),
- tetanus, rabies, infection, nerve-injury, fracture and diabetic-wound concerns,
- first-aid steps and over-the-counter options filtered by the Medical ID,
- "watch for these signs" advice.

Rules are in `src/services/woundEngine.js` (tested in `woundEngine.test.js`) and the wording is in `src/data/wound.js`.
**They are written from standard first-aid guidance and have not been reviewed by a doctor.**

An optional **photo hint** (experimental) can be added. A small image model runs on the phone (EfficientNet-B0 features plus a
classifier). It is shown only when it is at least 60% sure, it can only **raise** the urgency (for example, a photo that looks like a
long-standing wound raises "home care" to "see a doctor in 1-2 days"), and the questions still decide the advice. The model and ONNX
Runtime (about 30 MB) are downloaded once the first time the hint is used, then work offline.

On photos it had not seen in training, with near-duplicate pictures kept together, it named the right type (9 types) about **72%** of the
time. The data has real problems (only 578 unique pictures, watermarked web photos, unclear licence), and real phone photos will be
harder. Read `ml/wound/README.md` before quoting any number.

## How offline works

- `vite-plugin-pwa` generates the service worker and pre-caches every app file
  and the OCR files.
- Medical ID and scan history are stored in IndexedDB on the device.
- OCR runs on the device (Tesseract WebAssembly); photos are cleaned up in a Web Worker first.
- The CPR beat is generated in code (Web Audio), so it needs no audio files.
- Spoken guidance uses the phone's built-in voices. Some languages need internet on
  some phones; the app shows a notice when the voice may not work offline.

## Deploy

- **GitHub Pages:** push to `main`. The workflow sets `VITE_BASE=/<repo-name>/` automatically.
  (For a `<user>.github.io` repository, set `VITE_BASE` to `/` in the workflow.)
- **Docker:** `docker-compose up --build` serves the app on port 8080.

## Test offline

1. Open the app once with internet and wait a few seconds.
2. Chrome DevTools -> Application -> Service Workers: confirm it is activated.
3. Network tab -> set "Offline" (or use airplane mode on a phone) and reload.
4. All four tabs should open, and scanning a medicine photo should still work.
