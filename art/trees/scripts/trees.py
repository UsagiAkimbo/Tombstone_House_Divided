# Ashes to Ashes trees (2.3): Southern US species for Mission 1 (middle Georgia) and the Ash Frontier, plus blighted snags.
# Same kit as the buildings (art/buildings/scripts/lib.py): low-poly primitives, 3 authored LODs, palette vertex colours,
# Cycles-baked vertex AO. Game coords: x right, y up, 1 unit = 1 metre at instance scale 1 (the game scales by ~0.8-1.1).
import math, random, bmesh
from mathutils import Vector, Matrix
import lib

lib.PAL.update({
    'bark': (0x5a4232, 0), 'pinebark': (0x6e4a34, 0), 'greybark': (0x6c665e, 0), 'cypbark': (0x7a5e48, 0),
    'deadwood': (0x77716a, 0), 'char': (0x2a2622, 0), 'ashwood': (0x8e8880, 0),
    'oakleaf': (0x485a2a, 0), 'oakleaf2': (0x53662f, 0), 'oakleaf3': (0x3c4e26, 0),
    'needle': (0x4a6a2c, 0), 'needle2': (0x3c5a26, 0), 'lobneedle': (0x33502a, 0), 'lobneedle2': (0x3d5c2e, 0),
    'magleaf': (0x2a4224, 0), 'magleaf2': (0x34502a, 0), 'bloom': (0xe8e0c8, 0),
    'cypleaf': (0x5a6a34, 0), 'cypleaf2': (0x6a7038, 0), 'moss': (0x8a9478, 0), 'deadmoss': (0x7c7a70, 0),
})


def blob(m, c, r, mat, sc=(1, 1, 1), det=2, mindet=0, sub0=1, seed=0, rough=0.22, lods=None):
    """faceted foliage clump: jittered icosphere. sub0 = subdivisions at LOD0 (1 = 20 tris, 2 = 80); LOD1/2 use 1."""
    rng = random.Random(seed * 7919 + 13)
    j = m.tone(0.06)
    for lod in range(mindet, det + 1):
        if lods is not None and lod not in lods: continue
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=sub0 if lod == 0 else 1, radius=1.0)
        for v in bm.verts:
            n = v.co.normalized()
            k = 1.0 + (rng.random() - 0.5) * 2 * rough
            v.co = Vector((n.x * r * sc[0] * k, n.y * r * sc[1] * k, n.z * r * sc[2] * k)) + Vector(c)
            if v.co.y < c[1] - r * sc[1] * 0.55: v.co.y = c[1] - r * sc[1] * 0.55 + (v.co.y - (c[1] - r * sc[1] * 0.55)) * 0.35  # flatter undersides
        m.emit(bm, mat, lod, 0, j)


def limb(m, p0, p1, r0, r1, mat, seg=6, det=2, mindet=0):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
    R = Vector((0, 1, 0)).rotation_difference(d.normalized()).to_matrix()
    m.cyl(tuple((p0 + p1) / 2), r0, r1, d.length, mat, seg, R, det, mindet=mindet)


def moss(m, x, y, z, h, mat='moss', det=1, w=0.16):
    """Spanish moss strand: a thin three-sided cone hanging down from (x, y, z)"""
    m.cone((x, y - h / 2, z), w, h, mat, seg=3, rot=(math.pi, 0, 0), det=det, phase=random.random())


def polar(r, a, y): return (math.cos(a) * r, y, math.sin(a) * r)


# ------------------------------------------------------------------ species
def live_oak(m):
    """Southern live oak: short massive trunk, long low limbs, broad flat dome, Spanish moss"""
    rng = random.Random(3)
    m.cyl((0, 0.8, 0), 0.5, 0.36, 1.6, 'bark', seg=8, det=2)
    m.cyl((0, 0.12, 0), 0.72, 0.5, 0.24, 'bark', seg=8, det=1)           # root flare
    ends = []
    for k in range(5):
        a = k / 5 * math.tau + rng.uniform(-0.25, 0.25)
        rr = rng.uniform(2.1, 2.8); ye = rng.uniform(2.5, 3.1)
        mid = polar(rr * 0.5, a + 0.15, 1.9 + rng.uniform(0, 0.3))
        end = polar(rr, a, ye)
        limb(m, (0, 1.45, 0), mid, 0.3, 0.2, 'bark', seg=6, det=2 if k < 3 else 1)
        limb(m, mid, end, 0.2, 0.09, 'bark', seg=5, det=1)
        ends.append((a, rr, ye))
    # crown: big clumps over each limb end plus a centre dome; leaf tones vary per clump
    tones = ['oakleaf', 'oakleaf2', 'oakleaf3']
    for k, (a, rr, ye) in enumerate(ends):
        blob(m, polar(rr * 0.92, a, ye + 0.75), 1.35, tones[k % 3], sc=(1.15, 0.68, 1.15), det=1, sub0=2, seed=k)
        blob(m, polar(rr * 0.55, a + 0.6, ye + 1.25), 1.0, tones[(k + 1) % 3], sc=(1.1, 0.7, 1.1), det=0, seed=k + 20)
    blob(m, (0, 4.0, 0), 1.75, 'oakleaf2', sc=(1.25, 0.62, 1.25), det=1, sub0=2, seed=40)
    blob(m, (0.4, 4.6, -0.3), 1.05, 'oakleaf', sc=(1.2, 0.6, 1.2), det=0, seed=41)
    # LOD2: one wide dome and a second lump instead of the clump set
    blob(m, (0, 3.55, 0), 2.75, 'oakleaf2', sc=(1.15, 0.5, 1.15), mindet=2, det=2, seed=42)
    blob(m, (0.6, 4.2, 0.4), 1.6, 'oakleaf', sc=(1.1, 0.55, 1.1), mindet=2, det=2, seed=43)
    # Spanish moss hanging from the limbs under the canopy
    for k in range(18):
        a = k / 18 * math.tau + rng.uniform(-0.2, 0.2); rr = rng.uniform(1.6, 3.0)
        y = 2.85 + rng.uniform(-0.15, 0.25)
        moss(m, math.cos(a) * rr, y, math.sin(a) * rr, rng.uniform(1.0, 1.7), det=1 if k % 2 == 0 else 0, w=0.2)


def longleaf_pine(m):
    """Longleaf pine: tall straight trunk, open crown of upturned branches ending in long-needled tufts"""
    rng = random.Random(5)
    pts = [(0, 0, 0), (0.06, 2.6, 0.03), (-0.04, 5.0, 0.06), (0.05, 7.2, 0)]
    rad = [0.26, 0.2, 0.14, 0.06]
    for i in range(3):
        limb(m, pts[i], pts[i + 1], rad[i], rad[i + 1], 'pinebark', seg=7 if i == 0 else 6, det=2 if i < 2 else 1)
    m.cyl((0, 0.1, 0), 0.38, 0.26, 0.2, 'pinebark', seg=7, det=1)
    for k in range(6):
        a = k / 6 * math.tau + rng.uniform(-0.3, 0.3); y0 = 4.4 + k * 0.42
        L = rng.uniform(1.0, 1.7) * (1.0 - k * 0.08)
        end = (math.cos(a) * L, y0 + 0.55, math.sin(a) * L)
        limb(m, (0, y0, 0), end, 0.07, 0.04, 'pinebark', seg=4, det=1 if k % 2 == 0 else 0)
        blob(m, (end[0] * 1.08, end[1] + 0.25, end[2] * 1.08), 0.72, 'needle' if k % 2 else 'needle2', sc=(1.15, 0.62, 1.15), det=1, seed=k, rough=0.3)
        blob(m, (end[0] * 0.6, end[1] + 0.5, end[2] * 0.6), 0.48, 'needle2', sc=(1.1, 0.7, 1.1), det=0, seed=k + 9, rough=0.3)
    blob(m, (0.05, 7.25, 0), 0.75, 'needle', sc=(1.0, 0.9, 1.0), det=1, sub0=2, seed=30, rough=0.3)
    blob(m, (0, 6.1, 0), 1.55, 'needle', sc=(1.0, 0.85, 1.0), mindet=2, det=2, seed=31, rough=0.35)


def loblolly_pine(m):
    """Loblolly pine: straight trunk, dense oval crown over the top half"""
    rng = random.Random(7)
    limb(m, (0, 0, 0), (0.05, 3.4, 0.0), 0.28, 0.2, 'pinebark', seg=7, det=2)
    limb(m, (0.05, 3.4, 0.0), (0, 6.4, 0.04), 0.2, 0.07, 'pinebark', seg=6, det=1)
    m.cyl((0, 0.1, 0), 0.4, 0.28, 0.2, 'pinebark', seg=7, det=1)
    tones = ['lobneedle', 'lobneedle2']
    for k in range(4):
        a = k / 4 * math.tau + 0.4
        limb(m, (0, 3.2 + k * 0.3, 0), polar(1.1, a, 3.7 + k * 0.3), 0.08, 0.04, 'pinebark', seg=4, det=0)
    blob(m, (0, 4.3, 0), 1.45, 'lobneedle', sc=(1.0, 0.75, 1.0), det=1, sub0=2, seed=1, rough=0.26)
    blob(m, (0.1, 5.45, -0.05), 1.15, 'lobneedle2', sc=(1.0, 0.8, 1.0), det=1, sub0=2, seed=2, rough=0.26)
    blob(m, (0, 6.35, 0.05), 0.72, 'lobneedle', sc=(1.0, 0.95, 1.0), det=1, seed=3, rough=0.26)
    for k in range(5):
        a = k / 5 * math.tau + rng.uniform(-0.3, 0.3)
        blob(m, polar(1.15, a, 3.9 + rng.uniform(0, 1.2)), 0.6, tones[k % 2], sc=(1.1, 0.75, 1.1), det=0, seed=10 + k, rough=0.3)
    blob(m, (0, 5.0, 0), 1.7, 'lobneedle', sc=(0.95, 1.05, 0.95), mindet=2, det=2, seed=20, rough=0.25)


def magnolia(m):
    """Southern magnolia: dense dark glossy pyramidal crown down to the ground, a few creamy blossoms"""
    rng = random.Random(11)
    m.cyl((0, 0.9, 0), 0.24, 0.16, 1.8, 'greybark', seg=7, det=2)
    m.cyl((0, 0.08, 0), 0.34, 0.24, 0.16, 'greybark', seg=7, det=1)
    tones = ['magleaf', 'magleaf2']
    layers = [(1.85, 1.6, 0.75), (2.85, 1.38, 0.85), (3.8, 1.05, 0.85), (4.65, 0.72, 0.95), (5.3, 0.42, 1.0)]
    for i, (y, r, sy) in enumerate(layers):
        blob(m, (0, y, 0), r, tones[i % 2], sc=(1.0, sy * 0.85, 1.0), det=1, sub0=2 if i < 3 else 1, seed=i, rough=0.2)
    for k in range(6):
        a = k / 6 * math.tau + rng.uniform(-0.3, 0.3); y = 2.0 + rng.uniform(0, 2.4)
        r = 1.6 - (y - 1.85) * 0.33
        blob(m, polar(r * 0.85, a, y), 0.55, tones[k % 2], sc=(1.1, 0.8, 1.1), det=0, seed=10 + k, rough=0.25)
    for k in range(9):   # blossoms on the crown surface
        a = k / 9 * math.tau * 2.3; y = 2.1 + (k % 5) * 0.62
        r = 1.6 - (y - 1.85) * 0.36 + 0.06
        blob(m, polar(r, a, y), 0.19, 'bloom', det=0, seed=50 + k, rough=0.1)
    blob(m, (0, 3.1, 0), 1.75, 'magleaf', sc=(0.95, 1.2, 0.95), mindet=2, det=2, seed=60, rough=0.2)
    blob(m, (0, 4.85, 0), 0.85, 'magleaf2', sc=(1.0, 1.0, 1.0), mindet=2, det=2, seed=61, rough=0.2)


def bald_cypress(m):
    """Bald cypress for wet ground: buttressed base, knees, flat-topped feathery crown, moss"""
    rng = random.Random(13)
    m.cyl((0, 0.6, 0), 0.85, 0.34, 1.2, 'cypbark', seg=8, det=2)                  # buttress flare
    limb(m, (0, 1.2, 0), (0.06, 6.4, -0.04), 0.34, 0.1, 'cypbark', seg=7, det=2)
    for k in range(6):   # knees
        a = k / 6 * math.tau + rng.uniform(-0.3, 0.3); r = rng.uniform(1.2, 2.0)
        m.cone(polar(r, a, 0.22), rng.uniform(0.12, 0.18), rng.uniform(0.4, 0.65), 'cypbark', seg=5, det=1 if k < 3 else 0)
    tones = ['cypleaf', 'cypleaf2']
    for k in range(5):
        a = k / 5 * math.tau + rng.uniform(-0.25, 0.25); y = 3.6 + k * 0.45; L = rng.uniform(1.3, 1.9)
        end = polar(L, a, y + 0.3)
        limb(m, (0, y, 0), end, 0.09, 0.05, 'cypbark', seg=4, det=1 if k % 2 == 0 else 0)
        blob(m, (end[0], end[1] + 0.35, end[2]), 0.95, tones[k % 2], sc=(1.25, 0.45, 1.25), det=1, sub0=2 if k < 2 else 1, seed=k, rough=0.28)
        moss(m, end[0] * 0.8, end[1] - 0.05, end[2] * 0.8, rng.uniform(0.8, 1.4), det=1)
        moss(m, end[0] * 0.5, end[1] - 0.1, end[2] * 0.5, rng.uniform(0.6, 1.0), det=0)
    blob(m, (0, 6.35, 0), 1.35, 'cypleaf', sc=(1.3, 0.4, 1.3), det=1, sub0=2, seed=20, rough=0.25)
    blob(m, (0, 5.4, 0), 2.0, 'cypleaf', sc=(1.1, 0.55, 1.1), mindet=2, det=2, seed=21, rough=0.25)


def dead_pine(m):
    """Blighted pine snag: charred, snapped top, broken branch stubs"""
    rng = random.Random(17)
    limb(m, (0, 0, 0), (0.08, 2.2, 0.0), 0.26, 0.2, 'deadwood', seg=7, det=2)
    limb(m, (0.08, 2.2, 0.0), (0.02, 4.6, 0.08), 0.2, 0.13, 'deadwood', seg=6, det=2)
    m.cyl((0, 0.45, 0), 0.3, 0.26, 0.9, 'char', seg=7, det=1)                     # burn scar at the foot
    m.cone((0.02, 4.85, 0.08), 0.13, 0.55, 'ashwood', seg=5, det=2)              # jagged snapped top
    m.cone((-0.06, 4.75, 0.02), 0.08, 0.45, 'deadwood', seg=4, det=0)
    for k in range(6):
        a = k / 6 * math.tau * 1.7 + rng.uniform(-0.3, 0.3); y = 2.6 + k * 0.33; L = rng.uniform(0.4, 0.9)
        limb(m, (0, y, 0), polar(L, a, y + 0.25), 0.05, 0.025, 'deadwood', seg=4, det=1 if k % 2 == 0 else 0)


def dead_oak(m):
    """Blighted oak: bare twisted limbs, ashen bark, a few grey moss rags"""
    rng = random.Random(19)
    m.cyl((0, 0.75, 0), 0.44, 0.32, 1.5, 'greybark', seg=8, det=2)
    m.cyl((0, 0.35, 0), 0.47, 0.44, 0.7, 'char', seg=8, det=1)
    for k in range(5):
        a = k / 5 * math.tau + rng.uniform(-0.3, 0.3)
        mid = polar(rng.uniform(0.9, 1.3), a + 0.2, 2.3 + rng.uniform(0, 0.4))
        end = polar(rng.uniform(1.8, 2.4), a - 0.1, 3.1 + rng.uniform(0, 0.8))
        limb(m, (0, 1.35, 0), mid, 0.24, 0.14, 'greybark', seg=6, det=2 if k < 3 else 1)
        limb(m, mid, end, 0.14, 0.05, 'deadwood', seg=5, det=1)
        for t in range(2):
            b = a + (t - 0.5) * 0.9; tip = (end[0] + math.cos(b) * 0.7, end[1] + 0.5 + t * 0.2, end[2] + math.sin(b) * 0.7)
            limb(m, end, tip, 0.045, 0.015, 'deadwood', seg=4, det=0)
        moss(m, end[0] * 0.7, end[1] - 0.2, end[2] * 0.7, rng.uniform(0.4, 0.8), 'deadmoss', det=0)
    limb(m, (0, 1.4, 0), (0.1, 3.9, -0.1), 0.2, 0.06, 'greybark', seg=5, det=1)


TREES = {
    'tree_liveoak': live_oak, 'tree_longleaf': longleaf_pine, 'tree_loblolly': loblolly_pine, 'tree_magnolia': magnolia,
    'tree_cypress': bald_cypress, 'tree_deadpine': dead_pine, 'tree_deadoak': dead_oak,
}
