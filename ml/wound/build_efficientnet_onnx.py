"""
Builds an EfficientNet-B0 feature extractor as an ONNX file from the public pretrained weights, WITHOUT torch.

  python ml/wound/build_efficientnet_onnx.py effb0.pth effnet_b0_features.onnx

Weights: lukemelas/EfficientNet-PyTorch release 1.0 (efficientnet-b0-355c32eb.pth), ImageNet-pretrained.
Input : float32 [N,3,224,224], RGB, values 0..1 (mean/std normalisation happens inside the model).
Output: 'features' float32 [N,1280] (and 'logits' [N,1000] if with_fc=True).
BatchNorm is folded into the convolutions. "SAME" padding is the TensorFlow-style padding EfficientNet was trained with.
"""
import sys
import numpy as np
import onnx
from onnx import helper, numpy_helper, TensorProto
from read_pth import read_pth

EPS = 1e-3
BLOCKS = [  # repeats, kernel, stride, expand ratio, in filters, out filters
    (1, 3, 1, 1, 32, 16), (2, 3, 2, 6, 16, 24), (2, 5, 2, 6, 24, 40), (3, 3, 2, 6, 40, 80),
    (3, 5, 1, 6, 80, 112), (4, 5, 2, 6, 112, 192), (1, 3, 1, 6, 192, 320),
]


class Graph:
    def __init__(self):
        self.nodes, self.inits, self.n = [], [], 0

    def name(self, p):
        self.n += 1
        return f'{p}_{self.n}'

    def const(self, arr, p='w'):
        nm = self.name(p)
        self.inits.append(numpy_helper.from_array(np.asarray(arr, dtype=np.float32), nm))
        return nm

    def add(self, op, ins, p, **attrs):
        out = self.name(p)
        self.nodes.append(helper.make_node(op, ins, [out], **attrs))
        return out


def build(W, with_fc=False):
    g = Graph()

    def conv_bn(x, wkey, bnkey, stride=1, groups=1):
        w = W[wkey]
        gamma, beta, mean, var = (W[f'{bnkey}.{s}'] for s in ('weight', 'bias', 'running_mean', 'running_var'))
        scale = gamma / np.sqrt(var + EPS)
        wf = w * scale[:, None, None, None]
        bf = beta - mean * scale
        return g.add('Conv', [x, g.const(wf), g.const(bf)], 'conv', kernel_shape=list(w.shape[2:]), strides=[stride, stride],
                     group=groups, auto_pad='SAME_UPPER')

    def conv_bias(x, wkey, bkey):
        w = W[wkey]
        return g.add('Conv', [x, g.const(w), g.const(W[bkey])], 'conv', kernel_shape=[1, 1], strides=[1, 1])

    def swish(x):
        return g.add('Mul', [x, g.add('Sigmoid', [x], 'sig')], 'swish')

    inp = 'input'
    mean = g.const(np.array([0.485, 0.456, 0.406]).reshape(1, 3, 1, 1), 'mean')
    std = g.const(np.array([0.229, 0.224, 0.225]).reshape(1, 3, 1, 1), 'std')
    x = g.add('Div', [g.add('Sub', [inp, mean], 'sub'), std], 'norm')
    x = swish(conv_bn(x, '_conv_stem.weight', '_bn0', stride=2))

    idx = 0
    for repeats, k, s, e, i, o in BLOCKS:
        for r in range(repeats):
            cin, stride = (i, s) if r == 0 else (o, 1)
            p = f'_blocks.{idx}.'
            y = x
            if e != 1:
                y = swish(conv_bn(y, p + '_expand_conv.weight', p + '_bn0'))
            y = swish(conv_bn(y, p + '_depthwise_conv.weight', p + '_bn1', stride=stride, groups=cin * e))
            se = g.add('GlobalAveragePool', [y], 'gap')                        # squeeze-and-excitation
            se = swish(conv_bias(se, p + '_se_reduce.weight', p + '_se_reduce.bias'))
            se = g.add('Sigmoid', [conv_bias(se, p + '_se_expand.weight', p + '_se_expand.bias')], 'sig')
            y = g.add('Mul', [y, se], 'se')
            y = conv_bn(y, p + '_project_conv.weight', p + '_bn2')
            x = g.add('Add', [x, y], 'skip') if (stride == 1 and cin == o) else y
            idx += 1

    x = swish(conv_bn(x, '_conv_head.weight', '_bn1'))
    feats = g.add('Flatten', [g.add('GlobalAveragePool', [x], 'gap')], 'features', axis=1)
    outputs = [helper.make_tensor_value_info(feats, TensorProto.FLOAT, [None, 1280])]
    if with_fc:
        logits = g.add('Gemm', [feats, g.const(W['_fc.weight']), g.const(W['_fc.bias'])], 'logits', transB=1)
        outputs.append(helper.make_tensor_value_info(logits, TensorProto.FLOAT, [None, 1000]))
    graph = helper.make_graph(g.nodes, 'efficientnet_b0', [helper.make_tensor_value_info('input', TensorProto.FLOAT, [None, 3, 224, 224])],
                              outputs, initializer=g.inits)
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid('', 13)])
    model.ir_version = 8
    onnx.checker.check_model(model)
    return model


if __name__ == '__main__':
    W = {k: v for k, v in read_pth(sys.argv[1]).items() if not k.endswith('num_batches_tracked')}
    m = build(W, with_fc=True)
    onnx.save(m, sys.argv[2])
    print('saved', sys.argv[2], len(m.graph.node), 'nodes')
