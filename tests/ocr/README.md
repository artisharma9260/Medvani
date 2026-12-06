# OCR test set

`images/` holds 10 generated photos of printed prescriptions and medicine strips (tilt, blur, shadow, glare,
low light, low resolution, cluttered background). `images/cases.json` lists what must be found in each.

These are **synthetic** (made with a script), so they are only a rough check. **Add your own real photos**:
copy them into `images/` and add a line to `cases.json`:

    {"file": "my_strip.jpg", "expect": ["dolo", "paracetamol", "650"], "note": "my own strip"}

Run (needs `pip install playwright` and `playwright install chromium`):

    npm run build
    npm run preview            # leave running in one terminal
    python tests/ocr/ocr_eval.py my_run

It scans every image through the real app and prints, per image, how many expected items the OCR text and the
parsed result contain. Use the totals as a table in the report.
