# Wound photo hint: how it was built, and how good it really is

The app's Wound Check can give an **experimental hint** from a photo. The guided questions decide the advice.
The photo hint can only **raise** the urgency, never lower it, and it is shown only when the model is at least 60% sure.

## Pipeline (all run in a few minutes on a laptop; no GPU, no torch needed)

    pip install onnx onnxruntime scikit-learn pillow numpy
    # 1. pretrained weights (ImageNet), public GitHub release
    curl -L -o effb0.pth https://github.com/lukemelas/EfficientNet-PyTorch/releases/download/1.0/efficientnet-b0-355c32eb.pth
    # 2. EfficientNet-B0 feature extractor as ONNX, built from the weights without torch
    python ml/wound/build_efficientnet_onnx.py effb0.pth work/effb0_full.onnx     # (a feature-only version is made inside export)
    # 3. features for every photo (original and mirrored)
    python ml/wound/extract_features.py images work/effb0_features.onnx work/features.npz
    # 4. honest evaluation (grouped cross-validation, prints per-class results)
    python ml/wound/train_wound.py work/features.npz work
    # 5. final model + metadata for the app
    python ml/wound/export_wound_model.py work/features.npz effb0.pth work/cv_summary.json out

`out/wound_photo.onnx` and `wound_photo.json` go in `public/model/`.
The ONNX Runtime files the browser needs are copied to `public/ort/` automatically by `npm run dev/build`.
Both are downloaded by the browser only the first time the photo hint is used (about 30 MB), then cached for offline use.

## Data

827 photos (a subset, at most 100 per type) of the public Hugging Face set `rupeshsah/wound`, 350x350, 9 classes after merging
"cut" and "laceration": abrasion, bruise, burn, cut/laceration, diabetic ulcer, pressure ulcer, venous ulcer, surgical wound, normal skin.

**Problems found in the data (be honest about them in the report):**

- **Many near-duplicates.** 827 photos are only **578 unique pictures** (244 pairs with feature similarity above 0.99). Splitting
  photos at random would put copies of the same picture in training and test and give a falsely high score.
  `train_wound.py` groups duplicates and never splits a group.
- **Stock-photo watermarks** (for example "alamy") appear on some images, and the sets look like they were collected from the web.
  The licence and the original sources are not clear. The photos are **not** included in this project; only the trained model is.
  Check the dataset card's licence and cite it.
- **Styles differ by class.** The acute-injury photos look like stock pictures; the chronic wounds look like clinical pictures.
  The model can partly use style, not only the wound. Real phone photos look different again.
- Skin-tone diversity was not measured (the samples I looked at were mostly light to medium skin).
- Only 34 "cut" and 70 "laceration" pictures before merging.

## Results (photos the model never saw in training, duplicates kept together)

| | |
|---|---|
| 9-type accuracy | **72%** (chance is 11%) |
| balanced accuracy / macro-F1 | 73% / 73% |
| acute injury vs chronic wound vs normal skin | 92% |
| the four acute injuries among themselves | 70% |
| when it answers only if 60% sure | answers 64% of photos, 87% correct |
| when it answers only if 80% sure | answers 39% of photos, 94% correct |

Weakest types: surgical wound (F1 0.58), burn (0.65), pressure ulcer (0.67), cut/laceration (0.67). Best: normal skin (0.96), venous ulcer (0.83).

These numbers are **still optimistic** for real use: near-identical photos with small differences can remain, and the test photos come from the
same collections as the training photos. Real phone photos will be harder. Treat 72% as an upper estimate, and test on your own photos.

## What this is not

It is not a diagnosis, and it must not be the reason to delay care. Tetanus, rabies, bleeding and emergency decisions come from the
questions, never from the photo.

## Re-check done later (be careful how you quote it)

- `train_wound.py` was rewritten later with the same interface (`load`, `fit`, `GROUP`) that `export_wound_model.py` imports.
  On the same features it gives 73.0% accuracy at C=10 (balanced 74.1%), against 72.3% reported above, and finds 586 unique
  pictures instead of 578. The small gap comes from the exact duplicate-grouping rule. The model in
  `public/model/wound_photo.onnx` is the earlier one, so quote the earlier (lower) numbers above.
- A separate one-off check with a different pipeline (PyTorch features, 6 merged classes: scrape, bruise, burn, cut,
  chronic wound, normal skin; near-duplicate photos kept together; 5 different held-out splits) gave about 82% accuracy and
  76% balanced accuracy. Weakest there: burn (57% recall, often mistaken for a chronic wound, because some "burn" photos in
  the set look like ulcers) and cut (61%). Blurring the test photos dropped balanced accuracy to about 55%. That script is
  not part of this project, so treat these figures as a rough second opinion.
- Both checks use photos from the same public collection. Neither tells you how the hint works on phone photos.
  Test it on your own photos before trusting any number.
- In the browser the hint was checked against the Python model on 40 photos: the same answer on all 40, including
  with the network switched off after the first download.

