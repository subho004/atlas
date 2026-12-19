"""Shared head-space landmarks and local cavity bake for the hm08 skin."""
from itertools import product

import numpy as np


# Millimetres of lateral orbital spacing, tilt, bridge, tip, malar fullness,
# mandibular breadth and ear flare. The variation is illustrative.
LANDMARKS = {
    "casual":   (-1.2, -.28, -1.1, -2.3,  1.8,  1.4, -.7),
    "office":   ( 1.1,  .45,  2.0,  2.3,  -.4,  2.1, 1.9),
    "runner":   ( -.5, -.61,  -.6,  1.0, -1.2, -1.4,  .9),
    "shopper":  (  .8,  .31,  1.2, -1.4,  2.4,   .8, -.5),
    "kurta":    (  .4, -.17,   .2,  2.6,   .5, -1.2, 1.2),
    "senior":   (-1.3,  .56,  2.7,  3.4, -1.9,  -.8, 2.7),
    "delivery": (  .7, -.46,  1.4,  1.7, -1.4,  1.7, -.4),
    "student":  ( -.3,  .26,  -.7, -1.9,  1.9,  -.5,  .5),
}


def landmarks(points, style):
    """A smooth field shared by the eyelids, eyeballs, scalp and hair roots."""
    spacing, tilt, bridge, tip, fullness, breadth, flare = np.array(LANDMARKS[style])*.001
    x,y,z = points.T
    ax = abs(x)
    front = np.clip((y-.037)/.029, 0, 1)

    def lobe(lateral, height, width, length):
        return np.exp(-((ax-lateral)/width)**2-((z-height)/length)**2)

    eye = front*lobe(.033, .13, .035, .031)
    ear = lobe(.085, .107, .014, .044)*np.exp(-((y-.014)/.028)**2)
    cheek = front*lobe(.048, .092, .022, .024)
    jaw = front*lobe(.052, .05, .025, .036)
    nose = front*lobe(0, .092, .016, .011)
    ridge = front*lobe(0, .114, .013, .024)
    # A continuous transition between the alar base, philtrum and upper lip.
    philtrum = lobe(.0037, .076, .0023, .007)
    crease = lobe(.019+.45*(.082-z), .071, .0034, .019)
    x += np.tanh(57*x)*(spacing*eye+breadth*jaw+fullness*.6*cheek+flare*ear)
    x += tilt*(.62*nose-.49*ridge)
    y += bridge*ridge+tip*nose+fullness*cheek
    y += front*(.0008*philtrum-(.00135 if style=="senior" else .00065)*crease)
    z += tilt*np.tanh(x*64)*(eye-.5*jaw)-.29*tip*nose
    return points


def cavity(points, normals, triangles, tags, face):
    """Short-range diffuse visibility from nearby, facing surface patches.

    Bake once into the existing occlusion channel. Bins and small batches cap
    temporary storage even for densely modelled ears and mouth interiors.
    """
    mask = tags == face
    a,b,c = points[triangles[mask[triangles[:,0]]]].transpose(1,0,2)
    patches = (a+b+c)/3
    area = np.cross(b-a, c-a)*.5
    radius = .022
    tiles = np.floor(patches/radius).astype(int)
    cells = {}
    for i, tile in enumerate(tiles):
        cells.setdefault(tuple(tile), []).append(i)
    intensity = np.ones(len(points))
    local = np.flatnonzero(mask)
    offset = np.array(list(product(range(-1,2), repeat=3)))
    keys, inverse = np.unique(np.floor(points[local]/radius).astype(int),
                              axis=0, return_inverse=True)
    for tile, key in enumerate(keys):
        ids = local[inverse==tile]
        near = [i for n in key+offset for i in cells.get(tuple(n), ())]
        if not near:
            continue
        source = patches[near]
        surface = area[near]
        size = np.linalg.norm(surface, axis=1)/np.pi
        for start in range(0,len(ids),96):
            index = ids[start:start+96]
            r = source[None,:,:] - points[index,None,:]
            dist2 = np.einsum("ijk,ijk->ij",r,r)
            # Both cosine terms include a factor of distance. A finite disk
            # bound keeps very close, nearly coincident samples well-behaved.
            receive = np.maximum(0,np.einsum("ijk,ik->ij",r,normals[index]))
            emit = np.maximum(0,-np.einsum("ijk,jk->ij",r,surface))
            falloff = np.maximum(0,1-dist2/radius**2)
            weight = receive*emit*falloff/(np.pi*(dist2+size)*(dist2+1e-8))
            intensity[index] = .39 + .61*np.exp(-2.15*weight.sum(1))
    return intensity
