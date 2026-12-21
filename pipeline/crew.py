"""Derive a PPE variant from the released CC0-based Atlas casual rig."""
import json
import struct

import numpy as np

from pilot import ROOT, loft
from rickshaw import batch, rod


def helmet():
    shell = batch()
    yellow = (247, 151, 6)
    loft(shell, yellow, (0, .006, .714), [
        (-.014, .117, .143), (-.007, .125, .150),
        (.008, .123, .147), (.058, .106, .132),
        (.091, .082, .098), (.113, .042, .059), (.118, .018, .023)
    ], 32, .93)
    loft(shell, (221, 117, 4), (0, .026, .706), [
        (-.008, .131, .170), (-.003, .137, .175), (.006, .132, .166)
    ], 32)
    for x in (-.035, 0, .035):
        rail = [(x, y, z - 3*x*x) for y,z in
                [(-.118,.773),(-.08,.812),(-.029,.831),(.042,.831),(.107,.804),(.138,.771)]]
        for a,b in zip(rail,rail[1:]):
            rod(shell, yellow, a,b,.006)
    return shell


def build():
    raw = (ROOT/'people-casual.glb').read_bytes()
    size = struct.unpack_from('<I', raw, 12)[0]
    doc = json.loads(raw[20:20+size])
    data = bytearray(raw[size+28:])
    prim = doc['meshes'][0]['primitives'][0]
    attrs = prim['attributes']

    def read(i, dtype, columns):
        a = doc['accessors'][i]
        offset = doc['bufferViews'][a['bufferView']]['byteOffset']
        return np.frombuffer(data,dtype,count=a['count']*columns,offset=offset).reshape(-1,columns).copy()

    def append(array, kind, component, **kwargs):
        buf = array.tobytes()
        doc['bufferViews'].append(dict(buffer=0, byteOffset=len(data),byteLength=len(buf)))
        data.extend(buf)
        data.extend(bytes(-len(data)%4))
        doc['accessors'].append(dict(bufferView=len(doc['bufferViews'])-1,count=len(array),
                                     componentType=component,type=kind,**kwargs))
        return len(doc['accessors'])-1

    tags = read(attrs['TEXCOORD_0'],'<f4',2)
    faces = read(prim['indices'],'<u2',1).reshape(-1,3)
    kind = tags[faces[:,0],0]
    face = faces[kind==10]
    # Remove commuter accessories and uncovered hair cards. Share the
    # original skin and portrait UVs between the two materials.
    cloth = faces[kind<10]
    cloth = np.concatenate((cloth,faces[kind==11]))
    xyz = read(attrs['POSITION'],'<f4',3)
    palette = np.array([(248,49,3),(8,16,25),(95,40,21),(215,175,107),(6,4,3),
                        (14,9,6),(34,26,18),(12,8,4),(6,7,8),(18,22,27),(0,0,0),(20,12,9)])
    color = palette[np.minimum(11,tags[:,0].astype(int))]
    x,y,z = xyz.T
    torso = (tags[:,0]==0)&(abs(x)<.189)
    tape = ((z>.035)&(z<.10)) | ((z>.15)&(z<.21)) | ((abs(x)>.067)&(abs(x)<.108)&(z>.21))
    color[torso & tape] = (198,212,190)
    color[(tags[:,0]==0)&~torso] = (12,24,32)
    color[(tags[:,0]==0)&(abs(x)<.019)] = (29,14,7)
    rgba = np.column_stack((color*tags[:,1,None],np.full(len(x),255))).astype('u1')
    doc['materials'].append(dict(pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.75)))
    # Compact the head and workwear separately. Do not stream unused
    # accessories, facial morphs or the removed hair geometry.
    skin = doc['skins'][0]
    bind = read(skin['inverseBindMatrices'],'<f4',16)
    normals = read(attrs['NORMAL'],'<f4',3)
    weights = read(attrs['WEIGHTS_0'],'u1',4)
    joints = read(attrs['JOINTS_0'],'u1',4)
    uv = read(attrs['TEXCOORD_1'],'<u2',2)
    doc['accessors'].clear()
    doc['bufferViews'].clear()
    data.clear()
    skin['inverseBindMatrices'] = append(bind,'MAT4',5126)
    primitives = doc['meshes'][0]['primitives']
    primitives.clear()
    doc['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['texCoord'] = 0
    for material,part in enumerate((face,cloth)):
        ids,indices = np.unique(part.flatten(),return_inverse=True)
        p = xyz[ids]
        layer = dict(POSITION=append(p,'VEC3',5126,min=p.min(0).tolist(),max=p.max(0).tolist()),
                     NORMAL=append(normals[ids],'VEC3',5126),
                     JOINTS_0=append(joints[ids],'VEC4',5121),
                     WEIGHTS_0=append(weights[ids],'VEC4',5121,normalized=True))
        if material:
            layer['COLOR_0'] = append(rgba[ids],'VEC4',5121,normalized=True)
        else:
            layer['TEXCOORD_0'] = append(uv[ids],'VEC2',5123,normalized=True)
        primitives.append(dict(attributes=layer,indices=append(indices.astype('<u2'),'SCALAR',5123),
                               material=material))

    points,triangles,colors = [],[],[]
    for tint,(vertices,indices) in helmet().items():
        triangles.extend(np.array(indices)+len(points))
        points.extend(vertices)
        colors.extend([(*tint,255)]*len(vertices))
    p = np.array(points,dtype='<f4')
    f = np.array(triangles,dtype='<u2')
    a,b,c = p[f].transpose(1,0,2)
    normals = np.zeros_like(p)
    for col in f.T:
        np.add.at(normals,col,np.cross(b-a,c-a))
    normals /= np.linalg.norm(normals,axis=1)[:,None]
    head = next(i for i,n in enumerate(doc['nodes']) if n['name']=='head')
    joint = doc['skins'][0]['joints'].index(head)
    hat = dict(POSITION=append(p,'VEC3',5126,min=p.min(0).tolist(),max=p.max(0).tolist()),
               NORMAL=append(normals,'VEC3',5126),
               JOINTS_0=append(np.tile(np.uint8([joint,0,0,0]),(len(p),1)),'VEC4',5121),
               WEIGHTS_0=append(np.tile(np.uint8([255,0,0,0]),(len(p),1)),'VEC4',5121,normalized=True),
               COLOR_0=append(np.uint8(colors),'VEC4',5121,normalized=True))
    primitives.append(dict(attributes=hat,indices=append(f.flatten(),'SCALAR',5123),material=1))
    doc['buffers'][0]['byteLength']=len(data)
    meta=json.dumps(doc,separators=(',',':')).encode()
    meta+=b' '*(-len(meta)%4)
    return struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(data),len(meta),b'JSON')+meta+struct.pack('<I4s',len(data),b'BIN\0')+data


if __name__=='__main__':
    (ROOT/'crew.glb').write_bytes(build())
