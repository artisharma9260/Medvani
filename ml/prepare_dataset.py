"""
Cleans the public disease-symptom dataset and writes ml/data/disease_symptom_dataset_clean.csv

Source: Mendeley Data "disease-symptom association" dataset (file
cleaned_dataset_with_english_translation.xlsx; described in arXiv 2506.13610).
Check the dataset's licence and cite it in your report.

Run:  python ml/prepare_dataset.py path/to/cleaned_dataset_with_english_translation.xlsx

What it fixes:
  * uses the English name in brackets for every disease and symptom
  * repairs 3 disease names that Bengali text broke
  * merges duplicate symptom columns (Joint_Pain appears 3 times, Cold 3 times, ...)
"""
import re, sys
from pathlib import Path
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
src = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "ml" / "data" / "cleaned_dataset_with_english_translation.xlsx"
raw = pd.read_excel(src)


def english(s):
    s = str(s).strip()
    m = re.search(r"\(([^()]*)\)\s*$", s)
    return (m.group(1) if m else s).strip()


def fix_disease(name):
    low = name.lower()
    if "piles" in low: return "Piles"
    if "vertigo" in low: return "Vertigo (BPPV)"
    if "brain hemorrhage" in low: return "Paralysis (Brain Hemorrhage)"
    return english(name)


sym_cols = [c for c in raw.columns if c != "prognosis"]
merged = {}
for c in sym_cols:
    key = re.sub(r"[\s_]+", "_", english(c)).strip("_").lower()
    vals = raw[c].fillna(0).astype(int).clip(0, 1)
    merged[key] = np.maximum(merged[key], vals) if key in merged else vals

out = pd.DataFrame(merged)
out.insert(0, "disease", raw["prognosis"].map(fix_disease))
dest = ROOT / "ml" / "data" / "disease_symptom_dataset_clean.csv"
dest.parent.mkdir(parents=True, exist_ok=True)
out.to_csv(dest, index=False)
print(f"{len(out)} rows, {out.disease.nunique()} diseases, {out.shape[1]-1} symptom columns -> {dest.relative_to(ROOT)}")
