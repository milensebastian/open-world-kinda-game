"""Convert madjin/vrm-samples stable and beta VRM 0 samples to game GLB.
Requires Pillow. Retain the skeleton, blink and speech shapes. Batch identical
skinned primitives by material and remove unused VRM editor textures.
"""
from pathlib import Path
from io import BytesIO
import json, struct, sys
from PIL import Image

def convert(source, target):
    length = int.from_bytes(source[12:16], 'little')
    assert len(source) == int.from_bytes(source[8:12], 'little')
    doc = json.loads(source[20:20+length])
    binary = source[28+length:]
    out = bytearray()
    views, accessors, textures, images = [], [], [], []
    def raw(i):
        v = doc['bufferViews'][i]
        k = v.get('byteOffset', 0)
        return binary[k:k+v['byteLength']]
    def save(data):
        views.append(dict(buffer=0, byteOffset=len(out), byteLength=len(data)))
        out.extend(data)
        out.extend(bytes(-len(out)%4))
        return len(views)-1
    def accessor(index):
        a = doc['accessors'][index].copy()
        a['bufferView'] = save(raw(a['bufferView']))
        accessors.append(a)
        return len(accessors)-1
    for skin in doc['skins']:
        skin['inverseBindMatrices'] = accessor(skin['inverseBindMatrices'])
    for mesh in doc['meshes']:
        groups = {}
        first = mesh['primitives'][0]
        attributes = {k:accessor(i) for k,i in first['attributes'].items()}
        for p in mesh['primitives']:
            assert p['attributes'] == first['attributes']
            idx = doc['accessors'][p['indices']]
            assert idx['componentType']==5125 and not idx.get('byteOffset')
            groups.setdefault(p['material'],bytearray()).extend(raw(idx['bufferView'])[:4*idx['count']])
        shapes = []
        if 'targets' in first:
            for label in ['EYE_Close','MTH_A']:
                i = next(i for i,n in enumerate(first['extras']['targetNames']) if n.endswith(label))
                shapes.append({k:accessor(j) for k,j in first['targets'][i].items()})
            mesh['extras'] = dict(targetNames=['blink','speech'])
        mesh['primitives'] = []
        for mat,data in groups.items():
            p = dict(material=mat,indices=len(accessors),attributes=attributes)
            accessors.append(dict(bufferView=save(data),type='SCALAR',componentType=5125,count=len(data)//4))
            if shapes:
                p['targets'] = shapes
            mesh['primitives'].append(p)
    npc = doc['extensions']['VRM']['meta']['licenseName']=='CC0'
    for m in doc['materials']:
        for key in ['normalTexture','emissiveTexture','extensions']:
            m.pop(key,None)
        tex = m['pbrMetallicRoughness']['baseColorTexture']
        old = doc['textures'][tex['index']]
        img = doc['images'][old['source']]
        bitmap = Image.open(BytesIO(raw(img['bufferView']))).convert('RGBA')
        size = 1024 if any(k in m['name'] for k in ['Tops','Face_','Bottoms']) else 512
        if npc: size = 512 if size==1024 else 256
        bitmap.thumbnail((size,size), Image.Resampling.LANCZOS)
        stream = BytesIO()
        bitmap.save(stream,format='PNG')
        tex['index'] = len(textures)
        textures.append(dict(source=len(images)))
        images.append(dict(bufferView=save(stream.getvalue()),mimeType='image/png'))
    if npc:
        doc['asset']['copyright']='VRoid Studio sample, CC0'
    doc.pop('extensions',None)
    doc.pop('extensionsUsed',None)
    doc.update(bufferViews=views,accessors=accessors,images=images,textures=textures,buffers=[dict(byteLength=len(out))])
    info = json.dumps(doc,separators=(',',':')).encode()
    info += b' '*(-len(info)%4)
    target.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(info)+len(out),len(info),b'JSON')+info+struct.pack('<I4s',len(out),b'BIN\0')+out)
    print(target, target.stat().st_size)

if __name__=='__main__':
    for name in sys.argv[1:]:
        convert(Path(name).read_bytes(),Path('public/people')/(Path(name).stem+'.glb'))
