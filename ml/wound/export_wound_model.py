"""
Fits the final classifier on ALL photos and writes the app model:
  <out_dir>/wound_photo.onnx   EfficientNet-B0 + classifier + softmax, input [N,3,224,224] (0..1 RGB), output [N, classes] probabilities
  <out_dir>/wound_photo.json   class names, groups, thresholds and the honest cross-validated numbers

  python ml/wound/export_wound_model.py <features.npz> <weights.pth> <cv_summary.json> <out_dir>
"""
import json, sys
import numpy as np, onnx
from onnx import helper, numpy_helper, TensorProto
from read_pth import read_pth
from build_efficientnet_onnx import build
from train_wound import load, fit, GROUP

if __name__ == '__main__':
    feats, pth, cvjson, out = sys.argv[1:5]
    files, F, Ff, labels, groups = load(feats)
    cv = json.load(open(cvjson))
    clf = fit(F, Ff, labels, cv['C'])
    classes = list(clf.classes_)
    W = {k: v for k, v in read_pth(pth).items() if not k.endswith('num_batches_tracked')}
    m = build(W, with_fc=False)
    g = m.graph
    feat = g.output[0].name
    g.initializer.extend([numpy_helper.from_array(clf.coef_.astype(np.float32), 'clf_w'), numpy_helper.from_array(clf.intercept_.astype(np.float32), 'clf_b')])
    # the classifier was trained on L2-normalised features, so normalise inside the model
    g.node.extend([helper.make_node('ReduceL2', [feat], ['norm'], axes=[1], keepdims=1),
                   helper.make_node('Div', [feat, 'norm'], ['feat_unit']),
                   helper.make_node('Gemm', ['feat_unit', 'clf_w', 'clf_b'], ['logits'], transB=1),
                   helper.make_node('Softmax', ['logits'], ['probs'], axis=1)])
    del g.output[:]
    g.output.extend([helper.make_tensor_value_info('probs', TensorProto.FLOAT, [None, len(classes)])])
    onnx.checker.check_model(m)
    onnx.save(m, f'{out}/wound_photo.onnx')
    json.dump({
        'classes': classes, 'groups': {c: GROUP[c] for c in classes},
        'input': {'size': 224, 'crop': 'centre square', 'range': '0..1 RGB, NCHW', 'tta': 'average the photo and its mirror image'},
        'show_threshold': 0.6, 'raise_urgency_threshold': 0.7,
        'cv_accuracy': round(cv['cv_accuracy'], 3), 'cv_balanced_accuracy': round(cv['cv_balanced_accuracy'], 3),
        'trained_on': f'{len(files)} photos ({len(set(groups))} unique pictures)',
        'note': 'Experimental hint only. Trained on a small public photo set; real phone photos may look different.',
    }, open(f'{out}/wound_photo.json', 'w'), indent=1)
    print('classes:', classes, '| model', round(len(onnx._serialize(m) if hasattr(onnx, "_serialize") else m.SerializeToString()) / 1e6, 1), 'MB')
