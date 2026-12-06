"""Extracts EfficientNet-B0 features for every image (original + horizontal flip). Usage:
   python ml/wound/extract_features.py <images_dir> <feature_model.onnx> <out.npz>"""
import os, sys, numpy as np, onnxruntime as ort
from PIL import Image

def prep(im):                                                  # centre-crop to a square, resize to 224, 0..1, CHW
    im = im.convert('RGB'); w, h = im.size; s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((224, 224), Image.BILINEAR)
    return (np.asarray(im, dtype=np.float32) / 255.0).transpose(2, 0, 1)

if __name__ == '__main__':
    src, model, out = sys.argv[1:4]
    sess = ort.InferenceSession(model, providers=['CPUExecutionProvider'])
    files = sorted(f for f in os.listdir(src) if f.lower().endswith(('.png', '.jpg', '.jpeg')))
    feats, flips = [], []
    for i, f in enumerate(files):
        x = prep(Image.open(os.path.join(src, f)))
        a, b = sess.run(None, {'input': np.stack([x, x[:, :, ::-1].copy()])})[0]
        feats.append(a); flips.append(b)
        if i % 50 == 0: print(i, '/', len(files), flush=True)
    np.savez(out, files=np.array(files), feats=np.array(feats), flips=np.array(flips))
    print('done', len(files), flush=True)
