"""
Honest evaluation of the wound-photo hint, plus the helpers (load, fit, GROUP) that export_wound_model.py uses.

    python ml/wound/train_wound.py <features.npz> <out_dir>

features.npz comes from extract_features.py (EfficientNet-B0 features of every photo and of its mirror image).

Why "grouped" cross-validation: the photo set contains many near-duplicates (827 photos are only about 578 unique
pictures). If a picture is in training and its copy is in testing, the score is falsely high. Photos whose features
are almost identical (cosine similarity above 0.99, also checked against mirrored copies) are put in one group, and
a group is never split between training and testing.
"""
import json, re, sys
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedGroupKFold

# file-name prefix in the dataset (the spelling "laseration" is the dataset's own) -> class
LABEL = {'abrasions': 'abrasion', 'bruises': 'bruise', 'burns': 'burn', 'cut': 'cut_laceration', 'laseration': 'cut_laceration',
         'diabetic_wounds': 'diabetic_ulcer', 'pressure_wounds': 'pressure_ulcer', 'surgical_wounds': 'surgical_wound',
         'venous_wounds': 'venous_ulcer', 'normal': 'normal_skin'}
GROUP = {'abrasion': 'acute injury', 'bruise': 'acute injury', 'burn': 'acute injury', 'cut_laceration': 'acute injury',
         'diabetic_ulcer': 'chronic wound', 'pressure_ulcer': 'chronic wound', 'surgical_wound': 'chronic wound',
         'venous_ulcer': 'chronic wound', 'normal_skin': 'normal skin'}


def unit(x):
    return x / np.linalg.norm(x, axis=1, keepdims=True)


def load(path, sim_threshold=0.99):
    """-> files, F (features), Ff (mirrored features), labels, groups (duplicate groups). Features are L2-normalised."""
    d = np.load(path, allow_pickle=True)
    files = [str(f) for f in d['files']]
    labels = np.array([LABEL[re.sub(r'_?\d+\.\w+$', '', f)] for f in files])
    F, Ff = unit(d['feats']), unit(d['flips'])
    cross = F @ Ff.T
    sim = np.maximum(np.maximum(F @ F.T, cross), cross.T)           # a photo against another photo, or against its mirror copy
    parent = list(range(len(files)))

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    for i, j in zip(*np.nonzero(np.triu(sim > sim_threshold, k=1))):
        parent[find(j)] = find(i)
    groups = np.array([find(i) for i in range(len(files))])
    return files, F, Ff, labels, groups


def fit(F, Ff, labels, C):
    """Classifier on the photos and their mirror images."""
    return LogisticRegression(C=C, max_iter=5000).fit(np.vstack([F, Ff]), np.concatenate([labels, labels]))


def cross_val_probs(F, Ff, labels, groups, C, seed=0):
    """Out-of-fold probabilities. Each fold is predicted by a model that never saw any picture of the same group."""
    classes = sorted(set(labels)); P = np.zeros((len(labels), len(classes)))
    for tr, te in StratifiedGroupKFold(n_splits=5, shuffle=True, random_state=seed).split(F, labels, groups):
        clf = fit(F[tr], Ff[tr], labels[tr], C)
        P[te] = (clf.predict_proba(F[te]) + clf.predict_proba(Ff[te])) / 2          # the app also averages photo + mirror
    return classes, P


if __name__ == '__main__':
    feats, out = sys.argv[1:3]
    files, F, Ff, labels, groups = load(feats)
    print(f'{len(files)} photos = {len(set(groups))} unique pictures (grouped by feature similarity above 0.99)')
    best = None
    for C in (0.1, 1, 10, 100):
        classes, P = cross_val_probs(F, Ff, labels, groups, C)
        pred = np.array(classes)[P.argmax(1)]
        acc, bal = float((pred == labels).mean()), float(balanced_accuracy_score(labels, pred))
        print(f'C={C:<5} accuracy {acc:.3f}  balanced accuracy {bal:.3f}')
        if best is None or bal > best[0]:
            best = (bal, C, acc, P, classes)
    bal, C, acc, P, classes = best
    pred = np.array(classes)[P.argmax(1)]
    print(f'\nchosen C={C} (best balanced accuracy in cross-validation)\n')
    print(classification_report(labels, pred, digits=3))
    grp = np.array([GROUP[c] for c in labels]); gpred = np.array([GROUP[c] for c in pred])
    print(f'acute injury / chronic wound / normal skin: {(grp == gpred).mean():.1%}')
    ac = grp == 'acute injury'; print(f'the four acute injuries among themselves: {(pred[ac] == labels[ac]).mean():.1%}')
    conf = P.max(1)
    for t in (0.6, 0.7, 0.8):
        m = conf >= t; print(f'answers only if >= {t:.0%} sure: answers {m.mean():.0%} of photos, {(pred[m] == labels[m]).mean():.0%} correct')
    print('\nconfusion matrix (rows = true, columns = predicted):', classes); print(confusion_matrix(labels, pred, labels=classes))
    json.dump({'classes': classes, 'C': C, 'cv_accuracy': acc, 'cv_balanced_accuracy': bal}, open(f'{out}/cv_summary.json', 'w'))
    print(f'\nmacro-F1 {f1_score(labels, pred, average="macro"):.3f}; wrote {out}/cv_summary.json')
