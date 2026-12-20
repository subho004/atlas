"""Write a tile-local triangle soup as indexed glTF 2.0 in a GLB container."""
import io
import json
import struct

import numpy as np
from PIL import Image, ImageDraw


def bay(draw, x, y, style):
    def rect(a, b, c, d, color):
        draw.rectangle((x+a, y+b, x+c, y+d), color)
    rect(0, 0, 63, 2, "#bcbab7")
    rect(0, 3, 63, 5, "#e5e2da")
    if style == "screen":
        rect(15,12,48,54,"#b57857")
        for i in range(17,47,6):
            for j in range(14,52,6):
                rect(i,j,i+3,j+3,"#4a3930")
        return
    if style == "door":
        rect(10, 10, 54, 63, "#c7c2ba")
        rect(12, 11, 52, 63, "#827267")
        rect(14, 13, 50, 63, "#362f2d")
        rect(16, 14, 48, 19, "#638197")
        for a in (16,33):
            rect(a, 22, a+14, 63, "#7e553a")
            for b in (24,43):
                rect(a+2, b, a+12, b+15, "#56392c")
                rect(a+3, b+1, a+11, b+14, "#976b50")
        rect(34,39,35,45,"#e2c28c")
        rect(8,8,56,10,"#fbf8ef")
        rect(6,61,57,63,"#aaa292")
        return
    if style == "shutter":
        rect(1, 9, 62, 63, "#494447")
        for b in range(12,62,3):
            rect(3,b,60,b+1,"#a39e95")
        rect(0,8,63,11,"#827d76")
        return
    if style in {"gate","steel","wood"}:
        rect(0,0,63,12,"#726d68")
        rect(2,5,61,62,"#242220")
        fill = {"gate":"#b8a591","steel":"#545455","wood":"#77533d"}[style]
        for i in range(15,62,3):
            rect(4,i,59,i+1,fill)
        for i in (2,30,60):
            rect(i,10,i+1,63,"#393737")
        for i in range(4,60,4):
            rect(i,5,i,14,"#9a9690")
        rect(0,60,63,63,"#87837b")
        rect(26,37,34,38,"#a19c96")
        return
    left = {"full":4,"narrow":20,"tall":13,"triple":8,"barred":15}.get(style,11)
    sill = 58 if style in {"full","tall"} else 49 if style=="narrow" else 44
    lintel = 9 if style in {"tall","triple","full"} else 15
    rect(left-3,lintel-2,66-left,sill+3,"#c1beba")
    rect(left,lintel,63-left,sill,"#252523")
    panes = 3 if style in {"triple","full"} else 2
    width = (64-2*left)/panes
    for i in range(panes):
        a,b = int(left+width*i+1),int(left+width*(i+1)-2)
        for y0 in range(lintel+1,sill):
            shade = int(42+46*(y0-lintel)/(sill-lintel))
            if y0<lintel+5 or style in {"dark","barred"}:
                shade = int(shade*.48)
            rect(a,y0,b,y0,(shade-7,shade+9,shade+17))
        if (i==0 and (y//64+x//64)%3) or style=="curtains":
            for k in range(a,(a+b)//2):
                rect(k,lintel+4,k,sill-1,"#a8a696" if k%3 else "#87857c")
        rect(a,lintel+1,a,sill-1,"#555657")
    rect(left-4,lintel-4,67-left,lintel-1,"#908980")
    rect(left-4,lintel-5,67-left,lintel-5,"#f9f6f1")
    rect(left-2,sill+1,65-left,sill+2,"#faf9f8")
    rect(left-2,sill+3,65-left,sill+4,"#a09a90")
    if style in {"barred","dark"}:
        for i in range(lintel+3,sill,4):
            rect(left,i,63-left,i,"#272725")
    if style=="ac":
        rect(30,48,57,62,"#988f85")
        rect(28,46,55,60,"#dedcd9")
        draw.ellipse((x+30,y+47,x+42,y+59),fill="#534f49")
        for i in range(48,58,2):
            rect(45,i,53,i,"#a6a19e")
    if style=="tall":
        rect(0,0,7,63,"#97664f")
        rect(9,0,10,63,"#dedbd3")


def facade():
    """Vertically aligned bays with a separate street-level row."""
    image = Image.new("RGB", (512,512), "white")
    draw = ImageDraw.Draw(image)
    for row in range(7):
        styles = ["full","narrow","barred" if row%3 else "ac","tall","triple","dark",
                  "ac" if row%2 else "curtains","screen"]
        for column, style in enumerate(styles):
            bay(draw,64*column,64*row,style)
    for column,style in enumerate(["gate","barred","wood","door","steel","dark","shutter","triple"]):
        bay(draw,64*column,448,style)
    output = io.BytesIO()
    image.save(output, "PNG", optimize=True)
    return output.getvalue()


WINDOWS = facade()


class Batch:
    def __init__(self):
        self.points, self.indices, self.colors, self.uv = [], [], [], []

    def add(self, points, color, triangles=(0, 1, 2, 0, 2, 3), uv=(), ao=()):
        start = len(self.points)
        self.indices.extend(start + int(i) for i in triangles)
        self.points.extend(points)
        self.colors.extend((color, shade) for shade in (ao or [1] * len(points)))
        self.uv.extend(uv)


class Tile:
    def __init__(self, x, y):
        self.center = (x, y, 0)
        self.plain, self.walls = Batch(), Batch()
        self.views, self.accessors, self.binary = [], [], bytearray()

    def view(self, block, **options):
        self.views.append(dict(buffer=0, byteOffset=len(self.binary), byteLength=len(block), **options))
        self.binary.extend(block)
        self.binary.extend(b"\x00" * (-len(block) % 4))
        return len(self.views)-1

    def attr(self, data, code, kind, **opts):
        index = kind == "SCALAR"
        settings = dict(target=34963) if index else dict(target=34962, byteStride=data.nbytes // len(data))
        self.accessors.append(dict(bufferView=self.view(data.tobytes(), **settings),
                                   componentType=code, count=len(data), type=kind, **opts))
        return len(self.accessors)-1

    def primitive(self, mesh):
        # One centimetre quantization. glTF Y is local up, -Z is north.
        points = np.array(mesh.points) - self.center
        xyz = np.rint(points[:, [0, 2, 1]] * [1, 1, -1] / self.step)
        assert np.max(np.abs(xyz)) <= 32767
        xyz = np.pad(xyz.astype("<i2"), ((0,0),(0,1)))
        pos = self.attr(xyz, 5122, "VEC3", min=xyz.min(axis=0)[:3].tolist(),
                        max=xyz.max(axis=0)[:3].tolist())
        indices = np.array(mesh.indices, dtype="<u2" if len(points)<65535 else "<u4")
        triangles = indices.reshape(-1,3)
        a, b, c = xyz[:, :3].astype(float)[triangles].transpose(1,0,2)
        normals = np.cross(b-a, c-a)
        length = np.linalg.norm(normals, axis=1)
        normals /= np.maximum(length[:,None], 1)
        smooth = np.zeros((len(points),3))
        for ids in triangles.T:
            np.add.at(smooth,ids,normals)
        smooth /= np.maximum(np.linalg.norm(smooth,axis=1)[:,None],1e-9)
        result = np.zeros((len(points),4), dtype="i1")
        result[:,:3] = np.rint(smooth*127)
        result[~result.any(axis=1),1] = 127
        rgb = np.array([col for col,_ in mesh.colors])
        shade = np.array([v for _,v in mesh.colors])
        colors = np.pad(np.clip((rgb / 255)**2.2 * shade[:, None] * 255, 0, 255)
                        .round().astype("u1"), ((0,0),(0,1)), constant_values=255)
        attrs = dict(POSITION=pos, NORMAL=self.attr(result,5120,"VEC3",normalized=True),
                     COLOR_0=self.attr(colors,5121,"VEC4",normalized=True))
        if mesh.uv:
            attrs["TEXCOORD_0"] = self.attr(np.array(mesh.uv,dtype="<f4"),5126,"VEC2")
        return dict(attributes=attrs, indices=self.attr(indices,5123 if indices.itemsize==2 else 5125,"SCALAR"),
                    material=int(bool(mesh.uv)))

    def save(self, path, texture=WINDOWS):
        extent = max((abs(n - c) for batch in [self.plain,self.walls]
                      for p in batch.points for n,c in zip(p,self.center)),default=0)
        self.step = .01 if extent <= 327 else .02 if extent <= 654 else .04
        primitives = [self.primitive(m) for m in (self.plain,self.walls) if m.indices]
        if not primitives:
            return None
        pbr = dict(metallicFactor=0, roughnessFactor=0.95)
        x,y,_ = self.center
        doc = dict(asset=dict(version="2.0",copyright="© OpenStreetMap contributors, Overture Maps Foundation. See Atlas data sources."),
                   scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0,translation=[x,0,-y],scale=[self.step]*3)],
                   meshes=[dict(primitives=primitives)], materials=[dict(pbrMetallicRoughness=pbr)],
                   bufferViews=self.views, accessors=self.accessors,
                   extensionsUsed=["KHR_mesh_quantization"], extensionsRequired=["KHR_mesh_quantization"])
        if self.walls.uv:
            doc.update(images=[dict(bufferView=self.view(texture),mimeType="image/png")], textures=[dict(source=0)])
            doc["materials"].append(dict(pbrMetallicRoughness=dict(**pbr,baseColorTexture=dict(index=0))))
        doc["buffers"] = [dict(byteLength=len(self.binary))]
        header = json.dumps(doc,separators=(",",":")).encode()
        header += b" " * (-len(header)%4)
        with path.open("wb") as out:
            out.write(struct.pack("<4sIII4s",b"glTF",2,28+len(header)+len(self.binary),len(header),b"JSON"))
            out.write(header)
            out.write(struct.pack("<I4s",len(self.binary),b"BIN\0"))
            out.write(self.binary)
        vertices = np.array(self.plain.points + self.walls.points)
        low,high = vertices.min(axis=0), vertices.max(axis=0)
        return dict(content=dict(uri=path.name),geometricError=0,
                    boundingVolume=dict(box=[*((low+high)/2),*np.diag((high-low)/2+.1).flatten()]))
