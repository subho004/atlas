"""A single skinned primitive, with colours and two bone influences per vertex."""
import json
import struct
from math import cos, pi, sin

import numpy as np


def mix(a, b, amount):
    return tuple(x + (y - x)*amount for x,y in zip(a,b))


def smooth(x):
    t = min(1, max(x, 0))
    return t*t*(3-2*t)


def blend(a, b, amount):
    return a,b,round(smooth(amount)*255)


class Coat:
    def __init__(self):
        self.nodes = []
        self.bones = {}
        self.origin = []
        self.vertices = []
        self.triangles = []
        self.colour = []
        self.joints = []
        self.weights = []

    def bone(self, name, xyz, parent=None):
        index = len(self.nodes)
        top = np.zeros(3)
        if parent:
            self.nodes[self.bones[parent]].setdefault("children", []).append(index)
            top = self.origin[self.bones[parent]]
        self.bones[name] = index
        self.nodes.append(dict(name=name, translation=xyz))
        self.origin.append(np.array(xyz)+top)

    def shape(self, sections, count, sample, extra_angles=()):
        """Sections advance along the cross product of their two radial axes."""
        start = len(self.vertices)
        before = len(self.triangles)
        angles = sorted([i*2*pi/count for i in range(count)]+list(extra_angles))
        count = len(angles)
        for n,section in enumerate(sections):
            for i,t in enumerate(angles):
                point, color, skin = sample(section, cos(t), sin(t))
                self.vertices.append(point)
                self.colour.append(color)
                a,b,w = (skin,skin,0) if isinstance(skin,str) else skin
                self.joints.append((self.bones[a],self.bones[b],0,0))
                self.weights.append((255-w,w,0,0))
                if n:
                    left = start+(n-1)*count+i
                    right = left+1 if i+1 < count else left+1-count
                    self.triangles.extend([(left,right,right+count),(left,right+count,left+count)])
        end = len(self.vertices)-count
        for i in range(1,count-1):
            self.triangles.extend([(start,start+i+1,start+i),(end,end+i,end+i+1)])
        faces = np.array(self.triangles[before:])-start
        a,b,c = np.array(self.vertices[start:])[faces].transpose(1,0,2)
        assert (a*np.cross(b-a,c-a)).sum() > 0

    def oval(self, joint, center, radii, color, twist=0, count=10, tilt=0):
        x,y,z = center
        w,d,h = radii
        def sample(level,u,v):
            r = (1-level**2)**.5
            dx = w*r*u
            dy,dz = d*r*v*cos(tilt)-h*level*sin(tilt),d*r*v*sin(tilt)+h*level*cos(tilt)
            return ((x+dx*cos(twist)-dy*sin(twist),y+dy*cos(twist)+dx*sin(twist),
                     z+dz),color,joint)
        self.shape([-.94,-.58,0,.58,.94],count,sample)

    def sleeve(self, seam, start, width, side, front, scale=1):
        # The opening in the flank has twice as many samples as the lower leg.
        # Project three transition rows over the upper muscle without a loose cap.
        stop = start+width
        self.triangles = [f for f in self.triangles if not all(start<=i<stop for i in f)]
        previous = seam
        for h in (.27,.56,.83):
            ring = []
            for i,a in enumerate(seam):
                b,c = start+i//2, start+(i//2+1)%width
                distal = mix(self.vertices[b],self.vertices[c],(i%2)*.5)
                x,y,z = mix(self.vertices[a],distal,h)
                u,v = cos(i*pi/width),sin(i*pi/width)
                rise = scale*sin(pi*h)*(.7+.3*u*side)
                x += rise*u*(.018 if front else .021)
                y += rise*((.020 if front else -.011)-.012*v)
                ring.append(len(self.vertices))
                self.vertices.append((x,y,z))
                self.colour.append(mix(self.colour[a],self.colour[b],h))
                self.joints.append((self.joints[a][int(self.weights[a][1]>127)],self.joints[b][0],0,0))
                w = round(255*smooth(1.17*h))
                self.weights.append((255-w,w,0,0))
            for i,b in enumerate(ring):
                self.triangles.extend([(previous[i-1],previous[i],b),(previous[i-1],b,ring[i-1])])
            previous = ring
        for i in range(width):
            a,b,c = previous[2*i-2:2*i+1] if i else [*previous[-2:],previous[0]]
            d,e = start+(i-1)%width,start+i
            self.triangles.extend([(a,b,d),(b,e,d),(b,c,e)])

    def glb(self, name="dog"):
        active,indices = np.unique(self.triangles,return_inverse=True)
        xyz = np.array(self.vertices,dtype="<f4")[active]
        assert len(xyz)<65536 and np.isfinite(xyz).all()
        triangles = indices.astype("<u2").reshape(-1,3)
        a,b,c = xyz[triangles].transpose(1,0,2)
        normal = np.cross(b-a,c-a)
        assert np.min(np.linalg.norm(normal,axis=1)) > 0
        smooth = np.zeros_like(xyz)
        for column in triangles.T:
            np.add.at(smooth,column,normal)
        smooth /= np.linalg.norm(smooth,axis=1)[:,None]
        assert np.isfinite(smooth).all()
        tint = np.array(self.colour)[active]/255
        linear = np.where(tint <= .04045,tint/12.92,((tint+.055)/1.055)**2.4)
        rgba = np.column_stack((np.rint(linear*255),np.full(len(linear),255)))
        assert rgba.min()>=0 and rgba.max()<=255
        inverse = np.tile(np.eye(4),(len(self.nodes),1,1))
        inverse[:,3,:3] = -np.array(self.origin)
        attrs,views,raw = [],[],bytearray()
        def add(data, kind, component=5126, **options):
            a = np.array(data,dtype={5126:"<f4",5123:"<u2",5121:"u1"}[component])
            attrs.append(dict(bufferView=len(views),componentType=component,
                              type=kind,count=len(a),**options))
            views.append(dict(buffer=0,byteOffset=len(raw),byteLength=a.nbytes))
            raw.extend(a.tobytes())
            raw.extend(bytes(-len(raw)%4))
            return len(attrs)-1

        fields = dict(POSITION=add(xyz,"VEC3",min=xyz.min(0).tolist(),max=xyz.max(0).tolist()),
                      NORMAL=add(smooth,"VEC3"),COLOR_0=add(rgba,"VEC4",5121,normalized=True),
                      JOINTS_0=add(np.array(self.joints)[active],"VEC4",5121),
                      WEIGHTS_0=add(np.array(self.weights)[active],"VEC4",5121,normalized=True))
        part = dict(attributes=fields,indices=add(triangles.flatten(),"SCALAR",5123),material=0)
        skin = dict(joints=list(range(len(self.nodes))),skeleton=0,
                    inverseBindMatrices=add(inverse,"MAT4"))
        mat = dict(pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.83))
        doc = dict(asset=dict(version="2.0"),scene=0,scenes=[dict(nodes=[0,len(self.nodes)])],
                   nodes=[*self.nodes,dict(name=name,mesh=0,skin=0)],skins=[skin],
                   materials=[mat],meshes=[dict(primitives=[part])],accessors=attrs,
                   bufferViews=views,buffers=[dict(byteLength=len(raw))])
        header = json.dumps(doc,separators=(",",":")).encode()
        header += b" "*(-len(header)%4)
        return (struct.pack("<4sIII4s",b"glTF",2,len(header)+len(raw)+28,len(header),b"JSON")
                +header+struct.pack("<I4s",len(raw),b"BIN\0")+raw)
