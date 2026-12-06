"""Reads a PyTorch .pth checkpoint (old or new format) into numpy arrays WITHOUT installing torch."""
import collections, io, pickle, struct, zipfile
import numpy as np

ITEMSIZE = {'FloatStorage': (np.float32, 4), 'DoubleStorage': (np.float64, 8), 'LongStorage': (np.int64, 8),
            'IntStorage': (np.int32, 4), 'HalfStorage': (np.float16, 2), 'ByteStorage': (np.uint8, 1)}


def _stype(name):
    s = getattr(name, '__name__', None) or str(name)
    return s.split('.')[-1].replace("'>", '')


def _rebuild(storage, offset, size, stride, *rest):
    return ('tensor', storage, offset, tuple(size), tuple(stride))


class _Unpickler(pickle.Unpickler):
    def __init__(self, f, load_storage):
        super().__init__(f)
        self.load_storage = load_storage

    def find_class(self, module, name):
        if name in ('_rebuild_tensor', '_rebuild_tensor_v2'): return _rebuild
        if name == 'OrderedDict': return collections.OrderedDict
        if name.endswith('Storage'): return name
        return super().find_class(module, name)

    def persistent_load(self, pid):
        return self.load_storage(pid)


def _to_array(t, storages):
    _, st, offset, size, stride = t
    arr = storages[st]
    if not size:
        return arr[offset:offset + 1].copy()
    return np.lib.stride_tricks.as_strided(arr[offset:], shape=size, strides=[s * arr.itemsize for s in stride]).copy()


def read_pth(path):
    if zipfile.is_zipfile(path):                                   # new format (torch >= 1.6)
        z = zipfile.ZipFile(path)
        pkl = [n for n in z.namelist() if n.endswith('data.pkl')][0]
        prefix = pkl[:-len('data.pkl')]
        storages = {}

        def load(pid):
            _, stype, key, _loc, _n = pid[:5]
            dt, _ = ITEMSIZE[_stype(stype)]
            key = str(key)
            storages[key] = np.frombuffer(z.read(f'{prefix}data/{key}'), dtype=dt)
            return key
        obj = _Unpickler(io.BytesIO(z.read(pkl)), load).load()
    else:                                                          # legacy format
        f = open(path, 'rb')
        pickle.load(f); pickle.load(f); pickle.load(f)             # magic number, protocol version, system info
        meta = {}

        def load(pid):
            _, stype, key, _loc, numel = pid[:5]
            meta[str(key)] = (_stype(stype), numel)
            return str(key)
        obj = _Unpickler(f, load).load()
        keys = pickle.load(f)                                      # storage keys, in file order
        storages = {}
        for key in keys:
            numel = struct.unpack('<q', f.read(8))[0]
            dt, size = ITEMSIZE[meta[str(key)][0]]
            storages[str(key)] = np.frombuffer(f.read(numel * size), dtype=dt)
        f.close()
    return {k: _to_array(v, storages) for k, v in obj.items() if isinstance(v, tuple) and v and v[0] == 'tensor'}
