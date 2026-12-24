# Ashes to Ashes: Dead Reckoning - field works (2.7): fences, stone walls, earthen berms, and the watchtower and
# earthwork fort rebuilt with interiors that matter in a fight.
# Game coords: x right, y up, +z front (a building's door or gate). The garrison posts (where men stand to fire) are
# listed in src/garrison.js and must match the floors, loopholes and fire steps built here.
import math
from math import pi
from buildings import building

def face(k):
    """face k of a square building: 0 front (+z), 1 right (+x), 2 back (-z), 3 left (-x).
    Returns (ry, P) where P(u, d) is the point d out along the face normal and u along it."""
    ry = k * pi / 2
    nx, nz, tx, tz = math.sin(ry), math.cos(ry), math.cos(ry), -math.sin(ry)
    return ry, (lambda u, d: (nx * d + tx * u, nz * d + tz * u))

# =====================================================================================  FENCES AND WALLS
@building('fence_rail')
def fence_rail(m):
    # Virginia worm fence: split rails zig-zag between stacked corners, staked and ridden at each corner.
    # One segment is two zigs, 2.4 m along the line, so segments laid end to end make one continuous fence.
    Z = 0.34
    corners = [(-1.2, Z), (0.0, -Z), (1.2, Z)]
    for p in range(2):
        (ax, az), (bx, bz) = corners[p], corners[p + 1]
        dx, dz = bx - ax, bz - az; L = math.hypot(dx, dz); ux, uz = dx / L, dz / L
        for i in range(5):
            y = 0.14 + i * 0.19 + (0.09 if (i + p) % 2 else 0.0)   # the two panels interleave at the corner
            ext = 0.17 + m.rng.uniform(0, 0.06)
            sag = m.rng.uniform(-0.025, 0.02)
            det = 2 if i in (0, 4) else 1 if i == 2 else 0
            m.beam((ax - ux * ext, y, az - uz * ext), (bx + ux * ext, y + sag, bz + uz * ext), 0.115, 'rail', det=det, h=0.075, jit=m.tone(0.12))
    # stakes and rider at the middle corner and at the +x end (the -x end belongs to the neighbouring segment)
    for cx, cz in ((0.0, -Z), (1.2, Z)):
        for s in (-1, 1):
            m.rod((cx + s * 0.32, -0.05, cz - 0.22), (cx - s * 0.12, 1.35, cz + 0.08), 0.045, 'darkwood', 5, det=1 if cx == 0 else 0)
        m.beam((cx - 0.55, 1.18, cz - 0.02), (cx + 0.55, 1.2, cz + 0.02), 0.09, 'rail', det=0, h=0.07)

def stone(m, c, size, mat, det=0, rot=(0, 0, 0), jag=0.28, mindet=0):
    """an irregular fieldstone: a box whose eight corners are pulled about, then turned"""
    from mathutils import Vector
    from lib import rotm
    w, h, d = size[0] / 2, size[1] / 2, size[2] / 2
    R = rotm(rot); C = Vector(c); rng = m.rng
    pts = []
    for yy in (-h, h):
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            j = lambda v: v * (1 - rng.uniform(0, jag))
            pts.append(R @ Vector((j(a * w), yy * (1 - rng.uniform(0, jag * 0.6)), j(b * d))) + C)
    m.hexa(pts, mat, det=det, jit=m.tone(0.13), mindet=mindet)

def stone_wall(m, broken=False):
    # dry fieldstone wall: rounded field stones laid in rough courses on a rubble core, battered faces, a ragged cope.
    # 2.5 m long, ~1 m high. Broken: a shell has knocked out the middle, stones tumbled on both sides.
    L, H = 2.5, 0.92
    rng = m.rng
    gap = (-0.45, 0.55)
    if not broken:
        m.box((0, H * 0.45, 0), (L + 0.05, H * 0.9, 0.6), 'fieldstone', det=2, top=(1, 0.62), jit=0.78)
    else:
        for (x0, x1, h) in ((-1.27, gap[0], H * 0.9), (gap[1], 1.27, H * 0.7), (gap[0] - 0.05, gap[1] + 0.05, 0.26)):
            m.box(((x0 + x1) / 2, h / 2, 0), (x1 - x0, h, 0.6), 'fieldstone', det=2, top=(1, 0.66), jit=0.78)
    mats = ('fieldstone', 'stone', 'weathered', 'fieldstone')
    for side in (-1, 1):
        for c in range(3):
            y = 0.14 + c * 0.27
            x = -1.27 + rng.uniform(0, 0.18)
            while x < 1.2:
                w = rng.uniform(0.26, 0.5); h = rng.uniform(0.2, 0.31); d = rng.uniform(0.24, 0.34)
                x1 = min(1.29, x + w)
                lowered = broken and c > 0 and ((x1 > gap[0] and x < gap[1]) or (c == 2 and x > gap[1]))
                if not lowered:
                    zc = side * (0.29 - c * 0.07) + rng.uniform(-0.03, 0.03)
                    stone(m, ((x + x1) / 2, y + rng.uniform(-0.03, 0.03), zc), (x1 - x + 0.06, h, d), mats[rng.randrange(4)], det=0,
                          rot=(rng.uniform(-0.12, 0.12), rng.uniform(-0.15, 0.15), rng.uniform(-0.14, 0.14)))
                x = x1 + rng.uniform(-0.02, 0.02)
        # LOD1: one rough row of bigger stones per face instead of three courses
        x = -1.25
        while x < 1.2:
            w = rng.uniform(0.5, 0.75); x1 = min(1.28, x + w)
            if not (broken and x1 > gap[0] and x < gap[1]):
                stone(m, ((x + x1) / 2, 0.36, side * 0.22), (x1 - x, 0.62, 0.3), mats[rng.randrange(4)], det=1, mindet=1, jag=0.15)
            x = x1
    x = -1.2
    i = 0
    while x < 1.22:
        top = H if not broken else (H * 0.9 if x < gap[0] else H * 0.7 if x > gap[1] else -1)
        if top > 0:
            stone(m, (x, top + rng.uniform(0.0, 0.06), rng.uniform(-0.04, 0.04)), (rng.uniform(0.16, 0.26), rng.uniform(0.18, 0.28), rng.uniform(0.38, 0.5)),
                  mats[rng.randrange(4)], det=1 if i % 3 == 0 else 0, rot=(rng.uniform(-0.1, 0.1), rng.uniform(-0.25, 0.25), rng.uniform(-0.3, 0.3)))
        x += rng.uniform(0.17, 0.26); i += 1
    if broken:   # stones thrown out by the blast, mostly on the far side
        for k in range(12):
            s = 1 if k % 3 else -1
            px = rng.uniform(gap[0] - 0.3, gap[1] + 0.4); pz = s * rng.uniform(0.45, 1.5)
            sz = rng.uniform(0.16, 0.32)
            stone(m, (px, sz * 0.35, pz), (sz * 1.3, sz, sz), mats[rng.randrange(4)], det=1 if k < 4 else 0,
                  rot=(rng.uniform(-0.6, 0.6), rng.uniform(0, 3), rng.uniform(-0.6, 0.6)))

@building('wall_stone')
def wall_stone(m): stone_wall(m, False)

@building('wall_broken')
def wall_broken(m): stone_wall(m, True)

# =====================================================================================  EARTHEN BERM
@building('berm')
def berm(m):
    # earthen berm: 3 m of thrown-up red clay with a sod crest, a few sandbags and stakes. Segments are laid 2.8 m apart
    # and overlap, so a line of them reads as one bank. Low and wide: it hides a kneeling man from either side.
    rng = m.rng
    for i, xc in enumerate((-1.0, 0.0, 1.0)):
        h = rng.uniform(1.05, 1.18); w = rng.uniform(1.45, 1.6); cw = rng.uniform(0.32, 0.4); sh = rng.uniform(-0.06, 0.06)
        dep = 1.12 if i != 1 else 1.1
        prof = [(-w + sh, -0.25), (w + sh, -0.25), (cw * 1.7 + sh, h * 0.7), (cw + sh, h), (-cw + sh, h), (-cw * 1.7 + sh, h * 0.7)]
        m.prism(prof, dep, (xc, 0, 0), 'clay', ry=pi / 2, det=2, jit=m.tone(0.06))
        cap = [(-cw * 1.7 + sh - 0.07, h * 0.7 - 0.04), (cw * 1.7 + sh + 0.07, h * 0.7 - 0.04), (cw + sh + 0.03, h + 0.05), (-cw + sh - 0.03, h + 0.05)]
        m.prism(cap, dep + 0.02, (xc, 0, 0), 'sod', ry=pi / 2, det=1, jit=m.tone(0.08))
    for s in (-1, 1):   # tapered ends, hidden inside the neighbour when segments join
        m.box((s * 1.6, 0.42, 0), (0.6, 0.95, 2.6), 'clay', det=1, top=(0.2, 0.3), tshift=(-s * 0.22, 0), jit=0.92)
    for k in range(4):  # sandbags along the crest
        m.box((-1.05 + k * 0.7 + rng.uniform(-0.1, 0.1), 1.2, rng.uniform(-0.08, 0.08)), (0.55, 0.2, 0.32), 'sandbag', det=0,
              rot=(0, rng.uniform(-0.2, 0.2), 0), bevel=0.04, jit=m.tone(0.08))
    for k in range(6):  # clods and stones on the slopes
        s = 1 if k % 2 else -1
        m.box((rng.uniform(-1.4, 1.4), rng.uniform(0.1, 0.4), s * rng.uniform(0.9, 1.4)), (0.22, 0.14, 0.2), 'redearth' if k % 3 else 'fieldstone', det=0,
              rot=(rng.uniform(-0.4, 0.4), rng.uniform(0, 3), 0))
    for x in (-1.3, 1.3):   # revetment stakes on one face
        m.rod((x, -0.1, -0.95), (x * 0.98, 0.75, -0.62), 0.05, 'darkwood', 5, det=0)

# =====================================================================================  WATCHTOWER
TW = 1.95          # outer half-width of the blockhouse (footprint r 2.2 in src/data.js)
TOWER_LOOPS = {0: (-1.15, 1.15), 1: (-0.75, 0.75), 2: (-0.75, 0.75), 3: (-0.75, 0.75)}   # u of each face's loopholes

@building('tower')
def tower(m):
    # Watchtower: a loopholed log blockhouse (8 loopholes, two a side, roofed: shells bursting outside do little) with an
    # open fighting platform on a braced frame above it (5.6 m: men up there see and shoot further, but stand exposed).
    m.stone_footing(4.4, 4.4, h=0.42)
    H = 2.75
    for k in range(4):
        ry, P = face(k)
        spans = ((-TW - 0.12, -0.52), (0.52, TW + 0.12)) if k == 0 else ((-TW - 0.12, TW + 0.12),)
        for (u0, u1) in spans:
            for i in range(9):
                y = 0.42 + i * 0.29
                d = TW - (0.0 if (i + k) % 2 else 0.05)
                a, b = P(u0, d), P(u1, d)
                m.rod((a[0], y, a[1]), (b[0], y, b[1]), 0.155, 'wood', 6, det=0, jit=m.tone(0.08))
            c = P((u0 + u1) / 2, TW - 0.06)
            m.box((c[0], 0.3 + H / 2, c[1]), (u1 - u0, H, 0.22), 'wood', det=2, rot=(0, ry, 0))
        for u in TOWER_LOOPS[k]:   # loopholes: a dark slit with a hinged shutter above it
            c = P(u, TW + 0.16)
            m.box((c[0], 1.55, c[1]), (0.34, 0.13, 0.07), 'black', det=1, rot=(0, ry, 0))
            c = P(u, TW + 0.2)
            m.box((c[0], 1.72, c[1]), (0.42, 0.18, 0.05), 'darkwood', det=0, rot=(0.5, ry, 0))
    m.door((0, 0.3, TW + 0.04), 0, 0.92, 1.95, 'darkwood', 'darkwood', det=1)
    # blockhouse roof: a plank deck with a log curb
    m.box((0, 3.08, 0), (4.4, 0.2, 4.4), 'plank', det=2)
    for k in range(4):
        ry, P = face(k); c = P(0, 2.12)
        m.box((c[0], 3.28, c[1]), (4.3, 0.2, 0.18), 'darkwood', det=1, rot=(0, ry, 0))
    # ground floor interior (seen through the loopholes and in Blender): ladder to the hatch, powder keg, water, bunk
    m.beam((-1.1, 0.35, -1.0), (-1.1, 3.0, -1.35), 0.06, 'wood', det=0)
    m.beam((-0.7, 0.35, -1.0), (-0.7, 3.0, -1.35), 0.06, 'wood', det=0)
    for i in range(7): m.box((-0.9, 0.6 + i * 0.36, -1.03 - i * 0.045), (0.42, 0.05, 0.05), 'wood', det=0)
    m.barrel(1.2, 0.32, -1.2, 0.8); m.barrel(1.25, 0.32, 1.2, 0.7, mat='darkwood')
    m.box((-1.35, 0.6, 0.6), (0.7, 0.12, 1.6), 'plank', det=0)
    # braced frame up to the platform
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.beam((sx * 1.6, 3.1, sz * 1.6), (sx * 1.2, 5.55, sz * 1.2), 0.24, 'oldwood', det=2)
    for k in range(4):
        ry, P = face(k)
        a, b = P(-1.55, 1.55), P(1.25, 1.25); m.beam((a[0], 3.25, a[1]), (b[0], 5.45, b[1]), 0.1, 'darkwood', det=1)
        a, b = P(1.55, 1.55), P(-1.25, 1.25); m.beam((a[0], 3.25, a[1]), (b[0], 5.45, b[1]), 0.1, 'darkwood', det=0)
        c = P(0, 1.4); m.box((c[0], 4.3, c[1]), (2.9, 0.12, 0.12), 'darkwood', det=1, rot=(0, ry, 0))
    # ladder from the deck to the platform hatch (back of the frame)
    for sx in (-0.25, 0.25): m.beam((sx, 3.2, -1.05), (sx, 5.6, -0.7), 0.06, 'wood', det=1)
    for i in range(7): m.box((0, 3.45 + i * 0.32, -1.02 + i * 0.047), (0.5, 0.05, 0.05), 'wood', det=0)
    # fighting platform: plank floor, breastwork (0.95 m) with sandbags, open to the sky so the men can be seen
    m.box((0, 5.62, 0), (3.0, 0.2, 3.0), 'plank', det=2)
    for k in range(4):
        ry, P = face(k)
        c = P(0, 1.45); m.box((c[0], 6.2, c[1]), (3.0, 0.95, 0.12), 'oldwood', det=2, rot=(0, ry, 0))
        c = P(0, 1.47); m.box((c[0], 6.7, c[1]), (3.1, 0.1, 0.2), 'darkwood', det=1, rot=(0, ry, 0))
        for i in range(3):
            c = P(-0.9 + i * 0.9, 1.47); m.box((c[0], 6.84, c[1]), (0.6, 0.18, 0.3), 'sandbag', det=0, rot=(0, ry, 0), bevel=0.03)
    c = (0, 1.53); m.box((0, 6.25, 1.53), (1.2, 0.42, 0.04), 'team', det=1)
    for sx in (-1, 1):
        for sz in (-1, 1): m.box((sx * 1.42, 6.6, sz * 1.42), (0.13, 1.9, 0.13), 'oldwood', det=1)
    m.lantern(1.42, 7.62, 1.42, det=1)
    m.flag(-1.42, 7.5, -1.42, 1.6, det=1, size=(0.75, 0.48))

# =====================================================================================  EARTHWORK FORT
FD = 4.3           # rampart centre line (footprint r 5)

def fort_bastion(m, sx, sz, union=False):
    x, z = sx * FD, sz * FD
    ang = math.atan2(x, z)
    if not union:
        m.cyl((x, 0.95, z), 1.3, 1.6, 1.9, 'earth', 9, det=2, jit=0.96)
        m.cyl((x, 1.92, z), 1.25, 1.25, 0.07, 'plank', 9, det=1)
        for k in range(6):   # sandbag rim on the outer half
            a = ang + (k - 2.5) * 0.36
            m.box((x + math.sin(a) * 1.12, 2.08, z + math.cos(a) * 1.12), (0.55, 0.2, 0.3), 'sandbag', det=0 if k % 2 else 1, rot=(0, a, 0), bevel=0.03)
        # ramp down into the fort
        rx, rz = x - math.sin(ang) * 1.7, z - math.cos(ang) * 1.7
        m.box((rx, 0.95, rz), (1.0, 0.1, 1.5), 'plank', det=1, rot=(-0.95, ang, 0))
    gx, gz = x + math.sin(ang) * 0.45, z + math.cos(ang) * 0.45
    y0 = 1.95 if not union else 3.45
    m.cyl((gx + math.sin(ang) * 0.45, y0 + 0.3, gz + math.cos(ang) * 0.45), 0.13, 0.19, 1.5, 'iron', 8, det=1, rot=(pi / 2 - 0.12, ang, 0))
    m.box((gx, y0 + 0.15, gz), (0.6, 0.3, 0.85), 'darkwood', det=0, rot=(0, ang, 0))
    for wv in (-0.38, 0.38):
        m.cyl((gx + math.cos(ang) * wv, y0 + 0.25, gz - math.sin(ang) * wv), 0.32, 0.32, 0.06, 'darkwood', 8, axis='x', det=0, rot=(0, ang, 0))
    if not union:   # shot pyramid at the foot of the ramp
        bx, bz = x - math.sin(ang) * 2.5 + math.cos(ang) * 0.6, z - math.cos(ang) * 2.5 - math.sin(ang) * 0.6
        for i, (ox, oy, oz) in enumerate(((0, 0.1, 0), (0.2, 0.1, 0), (0.1, 0.1, 0.18), (0.1, 0.27, 0.06))):
            m.cyl((bx + ox, oy, bz + oz), 0.1, 0.1, 0.18, 'iron', 6, det=0)

def bombproof(m, cx, cz):
    # earth-covered timber shelter: shells bursting above or outside cannot reach the men inside
    m.box((cx, 0.85, cz), (3.4, 1.7, 2.6), 'earth', det=2, top=(0.78, 0.55), jit=0.95)
    m.box((cx, 1.72, cz), (2.6, 0.08, 1.4), 'sod', det=1)
    fz = cz + 1.28
    m.box((cx, 0.72, fz), (2.4, 1.44, 0.16), 'oldwood', det=2)
    for i in range(6): m.cyl((cx - 1.1 + i * 0.44, 0.72, fz + 0.06), 0.1, 0.1, 1.44, 'oldwood', 5, det=0)
    m.box((cx, 0.6, fz + 0.1), (0.8, 1.2, 0.05), 'black', det=1)
    m.box((cx, 1.32, fz + 0.12), (1.1, 0.14, 0.16), 'darkwood', det=0)
    m.cyl((cx + 0.9, 2.0, cz - 0.3), 0.07, 0.07, 0.6, 'iron', 6, det=0)

@building('fort')
def fort(m):
    # Earthwork fort: sod ramparts (1.6 m) with a fire step inside, four round gun bastions that sweep the foot of the
    # walls, a bombproof shelter in the middle, a powder magazine, abatis outside and a single gate.
    m.box((0, 0.03, 0), (7.0, 0.06, 7.0), 'soil', det=2)
    for k in range(4):
        ry, P = face(k)
        gate = k == 0
        segs = ((-3.2, -0.95), (0.95, 3.2)) if gate else ((-3.2, 3.2),)
        for (u0, u1) in segs:
            L = u1 - u0; uc = (u0 + u1) / 2
            c = P(uc, FD + 0.05)
            m.box((c[0], 0.8, c[1]), (L, 1.6, 1.95), 'earth', det=2, top=(1, 0.42), tshift=(0, -0.3), rot=(0, ry, 0), jit=0.95)
            c = P(uc, FD - 0.25); m.box((c[0], 1.63, c[1]), (L, 0.08, 0.82), 'sod', det=1, rot=(0, ry, 0))
            c = P(uc, 3.58); m.box((c[0], 0.8, c[1]), (L, 1.6, 0.12), 'oldwood', det=1, rot=(0, ry, 0))
            for i in range(int(L / 0.55)):
                p = P(u0 + 0.27 + i * 0.55, 3.52); m.cyl((p[0], 0.82, p[1]), 0.11, 0.11, 1.64, 'oldwood', 5, det=0)
            # fire step (banquette): men stand on it at 0.6 m and fire over the parapet
            c = P(uc, 3.25); m.box((c[0], 0.3, c[1]), (L, 0.6, 0.62), 'earth', det=2, rot=(0, ry, 0), jit=0.9)
            c = P(uc, 3.25); m.box((c[0], 0.62, c[1]), (L, 0.05, 0.6), 'plank', det=0, rot=(0, ry, 0))
            c = P(uc, 2.92); m.box((c[0], 0.3, c[1]), (L, 0.6, 0.08), 'darkwood', det=1, rot=(0, ry, 0))
            # abatis: sharpened stakes on the outer slope
            for i in range(int(L / 0.5)):
                p0 = P(u0 + 0.25 + i * 0.5, 5.25); p1 = P(u0 + 0.25 + i * 0.5 + 0.05, 5.95)
                m.rod((p0[0], 0.0, p0[1]), (p1[0], 0.75, p1[1]), 0.05, 'darkwood', 4, det=0)
        if gate:
            for s in (-1, 1):
                g = P(s * 1.0, FD); m.box((g[0], 1.3, g[1]), (0.3, 2.6, 1.95), 'oldwood', det=2, rot=(0, ry, 0))
                d = P(s * 0.75, FD - 0.75); m.box((d[0], 1.0, d[1]), (0.06, 1.9, 0.95), 'darkwood', det=1, rot=(0, ry + s * 0.25, 0))
            g = P(0, FD); m.box((g[0], 2.45, g[1]), (2.3, 0.3, 1.95), 'oldwood', det=1, rot=(0, ry, 0))
            m.box((0, 2.05, FD + 0.99), (1.4, 0.5, 0.05), 'team', det=1)
    for sx in (-1, 1):
        for sz in (-1, 1): fort_bastion(m, sx, sz)
    bombproof(m, 0, -1.2)
    # powder magazine: a small sodded mound with a stout door and kegs
    m.box((2.0, 0.5, 1.55), (1.35, 1.0, 1.2), 'sod', det=2, top=(0.7, 0.6))
    m.box((2.0, 0.42, 2.17), (0.5, 0.8, 0.05), 'darkwood', det=1)
    for i in range(3): m.barrel(1.55 + i * 0.3, 0, 2.45, 0.45, mat='darkwood')
    # the colours, a well, ammunition chests
    m.flag(-1.6, 0, 0.9, 4.4, det=2, size=(1.2, 0.75))
    m.cyl((-2.0, 0.35, 1.7), 0.42, 0.45, 0.7, 'fieldstone', 8, det=1)
    m.box((-2.0, 1.15, 1.7), (0.08, 0.9, 0.9), 'darkwood', det=0)
    for x, z in ((1.2, -2.7), (-1.3, -2.7), (2.6, -0.6)): m.crate(x, 0, z, 0.45, ry=0.2, det=0)

@building('fort_union')
def federal_redoubt(m):
    # Federal Redoubt: square log palisade with a raised walkway behind loopholes, corner blockhouses (the bastions),
    # a headquarters house that serves as the bombproof, and a gun platform. Same garrison posts as the earthwork fort.
    m.box((0, 0.03, 0), (7.6, 0.06, 7.6), 'soil', det=2)
    for k in range(4):
        ry, P = face(k)
        gate = k == 0
        for i in range(18):
            u = -4.0 + i * 0.47
            if gate and abs(u) < 0.9: continue
            p = P(u, 4.2)
            m.cyl((p[0], 1.3, p[1]), 0.16, 0.16, 2.6, 'oldwood', 6, det=0, jit=m.tone(0.1))
            m.cone((p[0], 2.75, p[1]), 0.16, 0.3, 'oldwood', 5, det=0)
        segs = ((-4.2, -0.95), (0.95, 4.2)) if gate else ((-4.2, 4.2),)
        for (u0, u1) in segs:
            c = P((u0 + u1) / 2, 4.2); m.box((c[0], 1.3, c[1]), (u1 - u0, 2.6, 0.3), 'oldwood', det=2, rot=(0, ry, 0))
            s0, s1 = max(u0, -3.3), min(u1, 3.3)
            if s1 > s0:
                c = P((s0 + s1) / 2, 3.6); m.box((c[0], 0.9, c[1]), (s1 - s0, 0.12, 0.8), 'plank', det=1, rot=(0, ry, 0))
                for i in range(int((s1 - s0) / 1.1) + 1):
                    p = P(s0 + 0.1 + i * 1.1, 3.3); m.box((p[0], 0.42, p[1]), (0.12, 0.84, 0.12), 'darkwood', det=0)
        us = (-2.6, -1.6, 1.6, 2.6) if gate else (-2.4, -1.2, 0.0, 1.2, 2.4)
        for u in us:
            c = P(u, 4.37); m.box((c[0], 1.85, c[1]), (0.3, 0.12, 0.05), 'black', det=1, rot=(0, ry, 0))
        if gate:
            m.box((0, 3.0, 4.2), (2.0, 0.3, 0.4), 'darkwood', det=1)
            m.box((0, 2.6, 4.42), (1.3, 0.4, 0.05), 'team', det=1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * 4.2, sz * 4.2
            m.box((x, 1.2, z), (1.7, 2.4, 1.7), 'wood', det=2, bevel=0.03)
            m.box((x, 2.9, z), (2.2, 1.0, 2.2), 'oldwood', det=2, rot=(0, pi / 4, 0))
            m.hip_roof((x, 3.4, z), 2.3, 2.3, 0.7, 'shingle', ry=pi / 4)
            for k in range(4):
                a = k * pi / 2 + pi / 4
                m.box((x + math.sin(a) * 1.1, 2.9, z + math.cos(a) * 1.1), (0.3, 0.12, 0.04), 'black', det=0, rot=(0, a, 0))
    m.box((0, 1.1, -1.2), (3.2, 2.2, 2.4), 'white', det=2, bevel=0.03)
    m.gable_roof((0, 2.2, -1.2), 3.6, 2.9, 0.9, 'slate', rows=2, ends=(1.2, 3.2), endmat='white')
    m.door((0, 0, 0.01), 0, 0.8, 1.6, 'darkwood', 'white', det=0)
    for x in (-1.0, 1.0): m.window((x, 1.2, 0.01), 0, 0.45, 0.6, 'white', det=0)
    m.box((1.8, 0.3, 1.6), (1.8, 0.6, 1.2), 'plank', det=1)
    m.cyl((1.8, 1.0, 2.0), 0.16, 0.22, 1.8, 'iron', 8, det=1, rot=(pi / 2 - 0.12, 0, 0))
    for s in (-1, 1): m.cyl((1.8 + s * 0.45, 0.8, 1.55), 0.45, 0.45, 0.08, 'darkwood', 10, axis='x', det=0)
    m.flag(-1.8, 0, 0.9, 5.2, det=2, size=(1.2, 0.75))
    for k in range(3): m.cyl((-2.2 + (k % 2) * 0.32, 0.15 + (k // 2) * 0.27, 1.9), 0.14, 0.14, 0.3, 'iron', 8, axis='x', det=0)
