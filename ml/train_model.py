"""
MedVani symptom model trainer.

Reads  ml/knowledge_base.json  (symptoms, conditions, medicines, safety rules)
Writes public/model/symptom_model.json  (small file the browser loads offline)

Run:  python ml/train_model.py

DATA (say this honestly in the report):
  * Every condition is learned from SIMULATED cases written from knowledge_base.json.
  * The public dataset can only CALIBRATE symptoms the knowledge base already lists for a condition.
    New links it suggests are NOT learned; they go to ml/data/review_for_doctor.md for a doctor to approve.
  * Conditions that also appear in the public disease-symptom dataset
    (ml/data/disease_symptom_dataset_clean.csv, mapped by ml/data/mapping.json)
    additionally learn from those rows, which get DATA_SHARE of the training weight.
  * That dataset is compiled from medical sources. It is NOT hospital patient records.
  * No real patient data is used. The knowledge base must be reviewed by a doctor.
"""
import json, math, datetime
import pandas as pd
from pathlib import Path
import numpy as np
from sklearn.naive_bayes import BernoulliNB

ROOT = Path(__file__).resolve().parent.parent
kb = json.loads((ROOT / "ml" / "knowledge_base.json").read_text(encoding="utf-8"))

symptom_ids = [s[0] for s in kb["symptoms"]]
sidx = {s: i for i, s in enumerate(symptom_ids)}
conds = kb["conditions"]
n_sym, n_cond = len(symptom_ids), len(conds)

P_CORE, P_OPT, P_NOISE = 0.85, 0.40, 0.02
DATA_SHARE = 0.25   # share of training weight given to the public dataset rows (where they exist)
N_SIM = 800         # simulated cases per condition
SERIOUS_P = 0.10   # app warns if any emergency-type condition is at least this likely
rng = np.random.RandomState(42)


def simulate(cond, rng):
    """One simulated patient: core symptoms are common, optional ones less, others rare noise."""
    x = (rng.rand(n_sym) < P_NOISE).astype(np.int8)
    for s in cond["core"]:
        x[sidx[s]] = rng.rand() < P_CORE
    for s in cond["optional"]:
        x[sidx[s]] = rng.rand() < P_OPT
    if x.sum() == 0:                       # a patient always reports something
        x[sidx[cond["core"][0]]] = 1
    return x


def make_set(n_per_class, rng):
    X, y = [], []
    for ci, c in enumerate(conds):
        for _ in range(n_per_class):
            X.append(simulate(c, rng)); y.append(ci)
    return np.array(X), np.array(y)


X_train, y_train = make_set(N_SIM, rng)

# ---------- Public dataset rows, mapped to MedVani's symptoms and conditions ----------
DATA_CSV = ROOT / "ml" / "data" / "disease_symptom_dataset_clean.csv"
MAPPING = ROOT / "ml" / "data" / "mapping.json"
cidx = {c["id"]: i for i, c in enumerate(conds)}
X_data = np.zeros((0, n_sym), dtype=np.int8); y_data = np.zeros(0, dtype=int); d_name = []
if DATA_CSV.exists() and MAPPING.exists():
    mp = json.loads(MAPPING.read_text(encoding="utf-8"))
    df = pd.read_csv(DATA_CSV).drop_duplicates()
    rows, ys, names = [], [], []
    for _, r in df[df.disease.isin(mp["diseases"])].iterrows():
        x = np.zeros(n_sym, dtype=np.int8)
        target = conds[cidx[mp["diseases"][r["disease"]]]]
        approved = set(target["core"]) | set(target["optional"])   # symptoms a doctor-reviewed profile allows
        for dcol, sid in mp["symptoms"].items():
            if dcol in df.columns and r[dcol] == 1 and sid in approved:
                x[sidx[sid]] = 1
        if x.sum() > 0:                                   # skip rows with no mappable symptom
            rows.append(x); ys.append(cidx[mp["diseases"][r["disease"]]]); names.append(r["disease"])
    if rows:
        X_data, y_data, d_name = np.array(rows), np.array(ys), names
data_counts = np.bincount(y_data, minlength=n_cond)
print(f"Dataset rows used: {len(y_data)} covering {int((data_counts>0).sum())} of {n_cond} conditions")


def fit_blended(Xd, yd):
    """BernoulliNB on simulated cases + dataset rows. Dataset rows of a condition share DATA_SHARE of its weight."""
    counts = np.bincount(yd, minlength=n_cond) if len(yd) else np.zeros(n_cond, dtype=int)
    X = np.vstack([X_train, Xd]) if len(yd) else X_train
    y = np.concatenate([y_train, yd]) if len(yd) else y_train
    w = np.ones(len(y_train))
    if len(yd):
        per_row = (DATA_SHARE / (1 - DATA_SHARE)) * N_SIM / np.maximum(counts[yd], 1)
        w = np.concatenate([w, per_row])
    return BernoulliNB(alpha=1.0, fit_prior=False).fit(X, y, sample_weight=w)


nb_kb = BernoulliNB(alpha=1.0, fit_prior=False).fit(X_train, y_train)      # knowledge base only
nb = fit_blended(X_data, y_data)                                          # final model
p_kb = np.exp(nb_kb.feature_log_prob_)
p = np.exp(nb.feature_log_prob_)

# Presence-only weights: absent symptoms are treated as "not reported", because
# real users tick only a few boxes. w[c][s] = log P(s|c) - log mean_c P(s|c)
p_bar = p.mean(axis=0)
W = np.log(p) - np.log(p_bar)
W_kb = np.log(p_kb) - np.log(p_kb.mean(axis=0))


LOG_PRIOR = np.log(np.array([c["prior"] for c in conds]))


def predict(sel_idx):
    score = LOG_PRIOR + W[:, sel_idx].sum(axis=1)
    e = np.exp(score - score.max())
    return e / e.sum()


# ---------- Evaluation on the public dataset rows ----------
def rank_with(Wm, x):
    s = LOG_PRIOR + Wm[:, np.flatnonzero(x)].sum(axis=1)
    return np.argsort(-s)


ext1 = ext3 = loo1 = loo3 = 0
for i in range(len(y_data)):
    # (a) knowledge-base-only model: never saw any dataset row -> independent check
    o = rank_with(W_kb, X_data[i]); ext1 += o[0] == y_data[i]; ext3 += y_data[i] in o[:3]
    # (b) blended model trained WITHOUT row i (leave-one-out)
    keep = np.arange(len(y_data)) != i
    nb_i = fit_blended(X_data[keep], y_data[keep])
    pi = np.exp(nb_i.feature_log_prob_); Wi = np.log(pi) - np.log(pi.mean(axis=0))
    o = rank_with(Wi, X_data[i]); loo1 += o[0] == y_data[i]; loo3 += y_data[i] in o[:3]
n_d = max(len(y_data), 1)
print(f"Dataset rows ({len(y_data)}), knowledge-base-only model (independent):  top-1 {ext1/n_d:.1%}  top-3 {ext3/n_d:.1%}")
print(f"Dataset rows ({len(y_data)}), blended model, leave-one-out:             top-1 {loo1/n_d:.1%}  top-3 {loo3/n_d:.1%}")
print("  (leave-one-out is optimistic: rows of one disease are combinations of the same symptom list)")

# ---------- File for the doctor / faculty reviewer ----------
lines = ["# Review list for the doctor / faculty reviewer", "",
         "Where the public dataset and the knowledge base disagree. Please decide which is medically right,",
         "then edit `ml/knowledge_base.json` (or `ml/data/mapping.json`) and run `npm run train-model`.", ""]
sym_en = {s[0]: s[1] for s in kb["symptoms"]}
for ci, c in enumerate(conds):
    n = int(data_counts[ci])
    if n == 0:
        continue
    freq = X_data[y_data == ci].mean(axis=0)
    in_kb = set(c["core"]) | set(c["optional"])
    only_data = [sym_en[symptom_ids[j]] for j in np.argsort(-freq) if freq[j] >= 0.5 and symptom_ids[j] not in in_kb]
    kb_missing = [sym_en[s] for s in c["core"] if freq[sidx[s]] < 0.1]
    if only_data or kb_missing:
        lines.append(f"## {c['en']}  ({n} dataset rows)")
        if only_data: lines.append(f"- Dataset links these symptoms (in at least half its rows) but the knowledge base does not: {', '.join(only_data)}")
        if kb_missing: lines.append(f"- Knowledge base lists these as core, but the dataset rarely shows them: {', '.join(kb_missing)}")
        lines.append("")
(ROOT / "ml" / "data" / "review_for_doctor.md").write_text("\n".join(lines), encoding="utf-8")
print("Wrote ml/data/review_for_doctor.md")

# ---------- Evaluation on fresh simulated "user reports" ----------
# A user reports only 40-100% of what they have, and may add one unrelated symptom.
eval_rng = np.random.RandomState(7)
top1 = top3 = em_total = em_caught = 0
N_EVAL = 400
for ci, c in enumerate(conds):
    for _ in range(N_EVAL):
        x = simulate(c, eval_rng)
        have = np.flatnonzero(x)
        keep = max(1, int(round(len(have) * eval_rng.uniform(0.4, 1.0))))
        sel = list(eval_rng.choice(have, keep, replace=False))
        if eval_rng.rand() < 0.3:
            sel.append(eval_rng.randint(n_sym))
        probs = predict(sorted(set(sel)))
        order = np.argsort(-probs)
        top1 += order[0] == ci
        top3 += ci in order[:3]

total = n_cond * N_EVAL
print(f"Conditions: {n_cond}   Symptoms: {n_sym}")
print(f"Simulated-user accuracy  top-1: {top1/total:.1%}   top-3: {top3/total:.1%}")

# Safety check: how often is an emergency case caught by the red-flag rules OR the model?
rf = kb["red_flags"]


def red_flag(sel_ids):
    s = set(sel_ids)
    if s & set(rf["single"]):
        return True
    return any(set(cb["all"]) <= s and (s & set(cb["any"])) for cb in rf["combos"])


for ci, c in enumerate(conds):
    if c["urgency"] != "emergency":
        continue
    for _ in range(N_EVAL):
        x = simulate(c, eval_rng)
        have = np.flatnonzero(x)
        keep = max(1, int(round(len(have) * eval_rng.uniform(0.4, 1.0))))
        sel = sorted(set(eval_rng.choice(have, keep, replace=False)))
        em_total += 1
        probs = predict(sel)
        model_hit = any(conds[j]["urgency"] == "emergency" and probs[j] >= SERIOUS_P for j in range(n_cond))
        em_caught += bool(red_flag([symptom_ids[j] for j in sel])) or model_hit
print(f"Emergency cases flagged (red-flag rules, or an emergency condition >=10% likely): {em_caught/em_total:.1%}  ({em_total} simulated cases)")

# ---------- Export ----------
model = {
    "meta": {
        "version": datetime.date.today().isoformat(),
        "data": "Simulated from knowledge_base.json, plus a public disease-symptom dataset (compiled from medical sources, not patient records) for the conditions it covers",
        "dataset_rows": int(len(y_data)),
        "dataset_conditions": int((data_counts > 0).sum()),
        "dataset_share": DATA_SHARE,
        "dataset_kb_only_top1": round(ext1 / n_d, 4),
        "dataset_kb_only_top3": round(ext3 / n_d, 4),
        "dataset_blended_loo_top1": round(loo1 / n_d, 4),
        "dataset_blended_loo_top3": round(loo3 / n_d, 4),
        "algorithm": "Naive Bayes (Bernoulli, presence-only scoring), exported as plain weights",
        "train_samples": int(len(y_train)),
        "simulated_top1": round(top1 / total, 4),
        "simulated_top3": round(top3 / total, 4),
        "serious_warning_threshold": SERIOUS_P,
        "coverage_min": kb.get("coverage_min", 0.6),
        "min_probability": kb.get("min_probability", 0.10),
        "simulated_emergency_flagged": round(em_caught / em_total, 4),
    },
    "symptoms": [{"id": s[0], "en": s[1], "hi": s[2]} for s in kb["symptoms"]],
    "conditions": [
        {
            "id": c["id"], "en": c["en"], "hi": c["hi"], "urgency": c["urgency"],
            "advice": c["advice"], "see_doctor_if": c["see_doctor_if"],
            "meds": c["meds"], "avoid_meds": c.get("avoid_meds", []),
            "profile": c["core"] + c["optional"],
            "log_prior": round(float(LOG_PRIOR[ci]), 3),
            "weights": [round(float(w), 3) for w in W[ci]],
        }
        for ci, c in enumerate(conds)
    ],
    "red_flags": kb["red_flags"],
    "symptom_notes": kb.get("symptom_notes", {}),
    "out_of_scope_hints": kb.get("out_of_scope_hints", []),
    "meds": kb["meds"],
    "drug_classes": kb["drug_classes"],
    "allergy_synonyms": kb["allergy_synonyms"],
    "condition_keywords": kb["condition_keywords"],
}
out = ROOT / "public" / "model" / "symptom_model.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(model, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(f"Wrote {out.relative_to(ROOT)}  ({out.stat().st_size/1024:.0f} KB)")
