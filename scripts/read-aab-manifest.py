#!/usr/bin/env python3
"""Reads the packed manifest inside an .aab (aapt2 protobuf XmlNode) with no outside tools.
Prints key=value lines for the root manifest element and each uses-permission.
Usage: read-aab-manifest.py bundle.aab"""
import sys, zipfile

def varint(b, i):
    r = s = 0
    while True:
        c = b[i]; i += 1
        r |= (c & 0x7F) << s; s += 7
        if not c & 0x80: return r, i

def fields(b):
    i = 0; out = []
    while i < len(b):
        k, i = varint(b, i); f, w = k >> 3, k & 7
        if w == 0: v, i = varint(b, i)
        elif w == 2:
            n, i = varint(b, i); v = b[i:i+n]; i += n
        elif w == 1: v = b[i:i+8]; i += 8
        elif w == 5: v = b[i:i+4]; i += 4
        else: raise ValueError('bad wire type')
        out.append((f, v))
    return out

def element(node):  # XmlNode.element = 1
    for f, v in fields(node):
        if f == 1: return v
    return None

def attrs(el):
    res = {}
    for f, v in fields(el):
        if f == 4:
            d = {ff: vv for ff, vv in fields(v)}
            name = d.get(2, b'').decode(); val = d.get(3, b'').decode()
            if not val and 6 in d:  # compiled item: prim int
                for pf, pv in fields(d[6]):
                    if pf == 7:
                        for qf, qv in fields(pv):
                            if qf in (6, 7): val = str(qv)
            res[name] = val
    return res

def children(el):
    for f, v in fields(el):
        if f == 5:
            for cf, cv in fields(v):
                if cf == 1: yield cv

def name(el):
    for f, v in fields(el):
        if f == 3: return v.decode()

def dump(el, depth=0, out=None):
    out = [] if out is None else out
    a = attrs(el)
    out.append('  ' * depth + (name(el) or '?') + ''.join(f' {k}={v}' for k, v in sorted(a.items())))
    for ch in children(el): dump(ch, depth + 1, out)
    return out

z = zipfile.ZipFile(sys.argv[1])
root = element(z.read('base/manifest/AndroidManifest.xml'))
if len(sys.argv) > 2 and sys.argv[2] == '--full':
    print('\n'.join(dump(root)))
    sys.exit(0)
a = attrs(root)
for k in ('package', 'versionCode', 'versionName', 'compileSdkVersion'):
    print(f'{k}={a.get(k, "")}')
perms = []
for ch in children(root):
    if name(ch) == 'uses-permission':
        perms.append(attrs(ch).get('name', ''))
for p in sorted(set(perms)): print('permission=' + p)
for ch in children(root):
    if name(ch) == 'application':
        print('allowBackup=' + attrs(ch).get('allowBackup', 'unset'))
