# Ashes to Ashes: Dead Reckoning - building models (base set + faction variants).
# Each function fills a lib.Model in game coords (y up, +z front). Footprints match BUILDINGS[type].r in src/data.js.
import math
from math import pi
from lib import Model

TAU = math.tau
BUILDS = {}
def building(name):
    def deco(fn): BUILDS[name] = fn; return fn
    return deco

def steps(m, x, z, w, n=3, rise=0.15, run=0.3, mat='stone', ry=0.0):
    for i in range(n):
        m.box((x, rise * (i + 0.5), z + (n - i - 0.5) * run), (w, rise * (i + 1) if False else rise, run * (n - i) + 0.02), mat, det=1 if i else 2, rot=(0, ry, 0))

def porch(m, w, d, z0, y, posts=4, roofmat='tin', postmat='white', team_trim=True, h=2.1):
    """front porch along x at the +z face (z0 = wall face)"""
    m.box((0, y + 0.08, z0 + d / 2), (w, 0.16, d), 'plank', det=2)
    for i in range(posts):
        x = -w / 2 + 0.15 + i * (w - 0.3) / (posts - 1)
        m.box((x, y + h / 2, z0 + d - 0.15), (0.14, h, 0.14), postmat, det=1 if i not in (0, posts - 1) else 2)
    m.box((0, y + h + 0.04, z0 + d / 2), (w + 0.2, 0.08, d + 0.25), roofmat, det=2, rot=(0.16, 0, 0))
    if team_trim: m.box((0, y + h - 0.12, z0 + d + 0.12), (w + 0.2, 0.2, 0.05), 'team', det=1)
    m.box((0, y + 0.75, z0 + d - 0.15), (w - 0.2, 0.06, 0.06), postmat, det=0)

# =====================================================================================  BASE SET
@building('townhall')
def townhall(m):
    # county courthouse: stone plinth, whitewashed hall, columned portico, cupola with bell and clock
    m.box((0, 0.3, 0.1), (8.2, 0.6, 7.2), 'stone', det=2, bevel=0.05)
    m.box((0, 0.66, 0.1), (7.9, 0.12, 6.9), 'mortar', det=1)
    for i in range(3): m.box((0, 0.1 + i * 0.2, 3.95 - i * 0.28), (4.4 - i * 0.2, 0.2, 0.56), 'stone', det=1 if i else 2)
    m.box((0, 2.42, -0.4), (7.0, 3.4, 4.6), 'white', det=2, bevel=0.05)
    m.box((0, 0.95, -0.4), (7.1, 0.6, 4.7), 'fieldstone', det=1)
    m.box((0, 4.1, -0.4), (7.2, 0.18, 4.8), 'cream', det=1)                          # cornice
    for s in (-1, 1): m.box((s * 3.53, 2.42, -0.4), (0.12, 3.4, 4.7), 'cream', det=0) # pilasters at corners
    m.gable_roof((0, 4.18, -0.4), 7.6, 5.4, 1.5, 'slate', rows=5, ends=(2.4, 7.0), endmat='white')
    # windows: 4 along each long side (two storeys look), 2 on the ends
    for i in range(4):
        x = -2.55 + i * 1.7
        for y in (1.85, 3.25):
            m.window((x, y, 1.91), 0, 0.5, 0.75 if y < 3 else 0.6, 'cream', shutters='paint_green' if y < 3 else None, det=1 if y < 3 else 0)
            m.window((x, y, -2.71), pi, 0.5, 0.75 if y < 3 else 0.6, 'cream', det=0)
    for s in (-1, 1):
        for zz in (-1.4, 0.6): m.window((s * 3.51, 2.4, zz), s * pi / 2, 0.5, 0.8, 'cream', det=0)
    # portico
    m.box((0, 0.72, 2.9), (5.2, 0.24, 2.1), 'stone', det=2)
    for i in range(4):
        x = -1.95 + i * 1.3
        m.cyl((x, 2.4, 3.55), 0.2, 0.17, 3.2, 'white', 10, det=2 if i in (0, 3) else 1, bevel=0.0)
        m.box((x, 0.92, 3.55), (0.5, 0.16, 0.5), 'cream', det=0)
        m.box((x, 3.95, 3.55), (0.48, 0.14, 0.48), 'cream', det=0)
    m.box((0, 4.1, 2.85), (5.4, 0.22, 2.3), 'cream', det=2)
    m.prism([(-2.7, 0), (2.7, 0), (0, 1.05)], 2.3, (0, 4.21, 2.85), 'white', det=2)
    m.prism([(-2.25, 0.12), (2.25, 0.12), (0, 0.9)], 0.05, (0, 4.21, 4.01), 'team', det=1)   # tympanum in banner colour
    m.box((0, 3.7, 3.96), (2.6, 0.38, 0.06), 'team', det=1)                                  # name board
    m.door((0, 0.84, 1.92), 0, 1.0, 2.0, 'darkwood', 'cream')
    for s in (-1, 1): m.lantern(s * 0.8, 2.3, 2.02)
    # cupola, belfry, clock, dome, flag
    m.box((0, 5.85, -0.4), (1.9, 0.9, 1.9), 'white', det=2, bevel=0.03)
    m.box((0, 6.33, -0.4), (2.05, 0.1, 2.05), 'cream', det=1)
    for sx in (-1, 1):
        for sz in (-1, 1): m.box((sx * 0.75, 6.95, -0.4 + sz * 0.75), (0.16, 1.15, 0.16), 'white', det=1)
    m.cyl((0, 6.8, -0.4), 0.28, 0.4, 0.6, 'brass', 10, det=0)      # bell
    for k in range(4):
        a = k * pi / 2
        m.cyl((math.sin(a) * 0.97, 5.88, -0.4 + math.cos(a) * 0.97), 0.34, 0.34, 0.06, 'paper', 12, axis='z', rot=(0, a, 0), det=1)
        m.box((math.sin(a) * 1.0, 5.9, -0.4 + math.cos(a) * 1.0), (0.04, 0.24, 0.04), 'black', det=0, rot=(0, a, 0.5))
    m.box((0, 7.58, -0.4), (2.0, 0.12, 2.0), 'cream', det=1)
    m.box((0, 6.95, -0.4), (1.6, 1.3, 1.6), 'white', det=2, mindet=2)
    m.cone((0, 8.15, -0.4), 1.15, 1.0, 'copper', 8, det=2)
    m.flag(0, 8.55, -0.4, 2.3, det=1)
    m.chimney(-2.6, 4.0, -1.6, 2.0, 'brick'); m.chimney(2.6, 4.0, -1.6, 2.0, 'brick')
    # dressing
    for s in (-1, 1):
        m.box((s * 3.2, 1.0, 4.1), (0.12, 0.7, 0.12), 'iron', det=0)
        m.barrel(s * 3.6, 0.6, 2.6, 0.9)
    m.box((-3.0, 1.4, 4.4), (1.2, 0.06, 0.06), 'iron', det=0)

@building('house')
def house(m):
    # frontier clapboard house with a porch, stone footing and a brick chimney
    m.stone_footing(3.5, 2.7, 0.3)
    m.box((0, 1.35, -0.15), (3.3, 2.1, 2.5), 'wood', det=2, bevel=0.03)
    m.siding((0, 1.35, 1.1), 3.3, 2.0, 0); m.siding((0, 1.35, -1.4), 3.3, 2.0, pi)
    for s in (-1, 1):
        m.siding((s * 1.65, 1.35, -0.15), 2.5, 2.0, s * pi / 2)
        for zz in (-0.15,): m.window((s * 1.66, 1.45, zz), s * pi / 2, 0.45, 0.65, 'white', det=0)
        m.box((s * 1.64, 1.35, 1.09), (0.1, 2.1, 0.1), 'white', det=0); m.box((s * 1.64, 1.35, -1.39), (0.1, 2.1, 0.1), 'white', det=0)
    m.gable_roof((0, 2.4, -0.15), 3.8, 3.1, 1.15, 'shingle', rows=4, ends=(1.25, 3.3), endmat='wood')
    m.window((-0.85, 1.45, 1.11), 0, 0.5, 0.7, 'white', shutters='paint_red')
    m.window((0.85, 1.45, -1.41), pi, 0.5, 0.7, 'white', det=0)
    m.door((0.55, 0.3, 1.11), 0, 0.7, 1.55, 'darkwood', 'white')
    porch(m, 3.4, 0.9, 1.1, 0.25, posts=3, roofmat='tin', h=1.75)
    m.chimney(-1.2, 2.2, -0.9, 1.9, 'brick', 0.45)
    m.barrel(1.5, 0.0, 1.9, 0.7); m.box((-1.6, 0.25, 1.95), (0.5, 0.5, 0.4), 'plank', det=0)


# =====================================================================================  MISSION 1 (2.0)
@building('townhall_plantation')
def plantation_house(m):
    # Plantation House: Greek Revival manor on a brick raised basement, double-height columned portico with a
    # second-floor gallery, low hipped slate roof, belvedere with a rail, four end chimneys and two kitchen wings.
    # Footprint stays inside the Town Hall's (r = 5).
    m.box((0, 0.35, -0.3), (7.8, 0.7, 5.6), 'brick', det=2, bevel=0.03)                 # raised basement
    m.box((0, 0.72, -0.3), (7.9, 0.08, 5.7), 'stone', det=1)
    for i in range(4): m.box((-2.6 + i * 1.75, 0.38, 2.49), (0.5, 0.3, 0.04), 'iron', det=0)   # basement vents
    m.box((0, 3.3, -0.3), (7.2, 5.1, 5.0), 'white', det=2, bevel=0.04)                  # main block, two storeys
    for s in (-1, 1): m.siding((s * 3.6, 3.3, -0.3), 5.0, 5.0, s * pi / 2, 0.4, 'white')
    m.siding((0, 3.3, -2.8), 7.2, 5.0, pi, 0.4, 'white')
    m.box((0, 5.95, -0.3), (7.6, 0.3, 5.4), 'cream', det=2)                             # cornice
    m.hip_roof((0, 6.1, -0.3), 7.9, 5.7, 1.35, 'slate', det=2)
    # belvedere (widow's walk) with a rail and the house flag
    m.box((0, 7.75, -0.3), (2.0, 0.9, 1.6), 'white', det=2, bevel=0.02)
    for sx in (-1, 1): m.window((sx * 0.5, 7.75, 0.51), 0, 0.4, 0.5, 'cream', det=1)
    m.box((0, 8.26, -0.3), (2.3, 0.1, 1.9), 'cream', det=1)
    for sx in (-1, 1):
        m.box((sx * 1.12, 8.48, -0.3), (0.05, 0.35, 1.9), 'white', det=0)
        m.box((0, 8.48, -0.3 + sx * 0.92), (2.3, 0.35, 0.05), 'white', det=0)
    m.flag(0.9, 8.3, -1.05, 1.9, det=1)
    for sx in (-1, 1):
        for sz in (-1.9, 1.3): m.chimney(sx * 3.0, 5.9, sz - 0.3, 2.0, 'brick', 0.5)
    # windows: five bays, two floors on the front; three bays on the sides and back
    for i, x in enumerate((-2.8, -1.4, 0.0, 1.4, 2.8)):
        for y in (2.0, 4.3):
            if x == 0 and y < 3: continue
            m.window((x, y, 2.21), 0, 0.6, 1.25 if y < 3 else 1.05, 'white', shutters='paint_green', det=1 if abs(x) < 2 else 0)
        m.window((x, 3.1, -2.81), pi, 0.55, 1.0, 'white', det=0)
    for s in (-1, 1):
        for zz in (-1.8, -0.3, 1.2): m.window((s * 3.61, 3.1, zz), s * pi / 2, 0.55, 1.0, 'white', shutters='paint_green' if zz > 0 else None, det=0)
    # front door with a fanlight, and the steps up to the porch
    m.door((0, 0.78, 2.21), 0, 1.1, 2.1, 'darkwood', 'white')
    m.prism([(-0.6, 0), (0.6, 0), (0, 0.38)], 0.06, (0, 2.95, 2.24), 'glass', det=1)
    for i in range(4): m.box((0, 0.09 + i * 0.18, 4.45 - i * 0.3), (2.4, 0.18, 0.32), 'stone', det=1 if i else 2)
    # double-height portico: porch floor, six columns, gallery floor with railing, entablature with the banner frieze
    m.box((0, 0.78, 3.2), (6.9, 0.16, 2.0), 'plank', det=2)
    for i in range(6):
        x = -3.2 + i * 1.28
        m.cyl((x, 3.35, 3.95), 0.2, 0.16, 5.0, 'white', 10, det=2 if i in (0, 5) else 1)
        m.box((x, 0.95, 3.95), (0.46, 0.18, 0.46), 'cream', det=0)
        m.box((x, 5.9, 3.95), (0.44, 0.16, 0.44), 'cream', det=0)
    m.box((0, 3.05, 3.2), (6.9, 0.14, 2.0), 'plank', det=2)                              # gallery floor
    m.box((0, 3.55, 4.05), (6.6, 0.07, 0.07), 'white', det=1)                             # rail
    for i in range(23): m.box((-3.25 + i * 0.295, 3.3, 4.05), (0.04, 0.45, 0.04), 'white', det=0)
    m.window((0, 4.15, 2.21), 0, 0.9, 1.7, 'white', det=1)                                # gallery door
    m.box((0, 6.05, 3.15), (7.2, 0.36, 2.1), 'cream', det=2)                              # entablature
    m.box((0, 6.0, 4.21), (6.6, 0.18, 0.04), 'team', det=1)                               # banner frieze
    m.prism([(-3.4, 0), (3.4, 0), (0, 1.0)], 2.1, (0, 6.22, 3.15), 'white', det=2)       # pediment
    m.prism([(-2.9, 0.12), (2.9, 0.12), (0, 0.82)], 0.05, (0, 6.22, 4.21), 'team', det=1)
    for s in (-1, 1): m.lantern(s * 0.95, 2.3, 2.35)
    # kitchen and office wings, connected by short covered walks
    for s in (-1, 1):
        x = s * 4.3
        m.box((x, 0.2, -1.2), (1.4, 0.4, 2.6), 'brick', det=1)
        m.box((x, 1.3, -1.2), (1.3, 1.8, 2.4), 'white', det=2, bevel=0.02)
        m.gable_roof((x, 2.2, -1.2), 2.6, 1.7, 0.6, 'slate', ry=pi / 2, ends=(0.65, 2.4), endmat='white', det=1)
        m.window((x, 1.4, 0.01), 0, 0.45, 0.7, 'white', shutters='paint_green', det=0)
        m.chimney(x, 2.0, -2.1, 1.3, 'brick', 0.4)
    # dressing: rocking chairs on the porch, urns by the steps
    for s in (-1, 1):
        m.box((s * 2.2, 1.15, 3.3), (0.45, 0.6, 0.45), 'darkwood', det=0)
        m.cyl((s * 1.5, 0.95, 4.7), 0.18, 0.26, 0.5, 'stone', 8, det=0)

# ------------------------------------------------------------------ shared props
def tipi(m, x, z, r, h, mat='hide', det=2, painted=True, poles=True, door_ry=0.0):
    m.cone((x, h / 2, z), r, h, mat, 10, det=det)
    if painted:
        m.cyl((x, h * 0.18, z), r * 0.83, r * 0.79, h * 0.08, 'team', 10, det=max(0, det - 1), caps=False)
        m.cyl((x, h * 0.42, z), r * 0.6, r * 0.57, h * 0.05, 'darkhide', 10, det=0, caps=False)
    if poles:
        for k in range(6 if det >= 2 else 4):
            a = k / 6 * TAU + 0.3
            m.rod((x + math.cos(a) * r * 0.08, h * 0.92, z + math.sin(a) * r * 0.08),
                  (x + math.cos(a) * r * 0.25, h * 1.22, z + math.sin(a) * r * 0.25), 0.035, 'darkwood', 4, det=max(0, det - 1))
    dx, dz = math.sin(door_ry), math.cos(door_ry)
    m.box((x + dx * r * 0.82, 0.45, z + dz * r * 0.82), (0.5, 0.8, 0.06), 'darkhide', det=0, rot=(0.5 * -1 if False else 0, door_ry, 0))

def hay_bale(m, x, y, z, ry=0.0, det=0):
    m.box((x, y + 0.25, z), (0.9, 0.5, 0.5), 'hay', det=det, rot=(0, ry, 0), bevel=0.04)

def fence(m, p0, p1, n=None, h=0.9, mat='oldwood', det=0, rails=2):
    """rail fence between two ground points given as (x, z)"""
    ax, az = p0; bx, bz = p1; L = math.hypot(bx - ax, bz - az); n = n or max(2, int(L / 1.6) + 1)
    for i in range(n):
        t = i / (n - 1)
        m.box((ax + (bx - ax) * t, h / 2, az + (bz - az) * t), (0.12, h, 0.12), mat, det=det)
    for k in range(rails):
        y = h * (0.45 + 0.45 * k / max(1, rails - 1)) if rails > 1 else h * 0.7
        m.beam((ax, y, az), (bx, y, bz), 0.07, mat, det=0, h=0.12)

def horse(m, x, z, ry=0.0, col='darkhide', det=0):
    from mathutils import Matrix, Vector
    R = Matrix.Rotation(ry, 3, 'Y')
    def P(px, py, pz): return R @ Vector((px, py, pz)) + Vector((x, 0, z))
    m.box(P(0, 1.0, 0), (0.45, 0.45, 1.25), col, det=det, bevel=0.04, rot=(0, ry, 0))
    m.box(P(0, 1.35, 0.68), (0.26, 0.5, 0.3), col, det=det, rot=(-0.6, ry, 0))
    m.box(P(0, 1.58, 0.92), (0.2, 0.22, 0.42), col, det=det, rot=(0.3, ry, 0))
    for sx, sz in ((-0.15, 0.45), (0.15, 0.45), (-0.15, -0.45), (0.15, -0.45)):
        m.box(P(sx, 0.4, sz), (0.12, 0.8, 0.12), col, det=det, rot=(0, ry, 0))
    m.box(P(0, 1.0, -0.7), (0.07, 0.45, 0.07), 'black', det=0, rot=(0.5, ry, 0))

def false_front(m, w, h, z, mat='oldwood', trim='white', y0=0.0, sign=True):
    """tall square facade at z (front face), from y0 to y0+h"""
    m.box((0, y0 + h / 2, z), (w, h, 0.18), mat, det=2)
    m.box((0, y0 + h + 0.08, z), (w + 0.25, 0.16, 0.3), trim, det=1)
    if sign: m.box((0, y0 + h - 0.55, z + 0.1), (w * 0.72, 0.55, 0.05), 'team', det=1)

def log_wall(m, p0, p1, h, r=0.16, mat='wood', det=1):
    n = int(h / (r * 1.9))
    for i in range(n):
        y = r + i * r * 1.9
        m.rod((p0[0], y, p0[1]), (p1[0], y, p1[1]), r, mat, 6, det=0 if i % 2 else 0)
    m.beam((p0[0], h / 2, p0[1]), (p1[0], h / 2, p1[1]), 0.05, mat, det=det, h=h) if False else None

# ------------------------------------------------------------------ base set (continued)
@building('outpost')
def outpost(m):
    # picketed claim post: log palisade ring, blockhouse with overhanging upper storey, flag
    for i in range(14):
        a = i / 14 * TAU
        if abs(math.sin(a / 2) - 0) < 0.01: pass
        if 0.12 < (a / TAU) % 1 < 0.2: continue   # gate gap toward +z/x
        hgt = 1.6 + 0.15 * ((i * 7) % 3)
        m.cyl((math.sin(a) * 1.85, hgt / 2, math.cos(a) * 1.85), 0.13, 0.13, hgt, 'oldwood', 6, det=2 if i % 2 == 0 else 1)
        m.cone((math.sin(a) * 1.85, hgt + 0.12, math.cos(a) * 1.85), 0.13, 0.24, 'oldwood', 5, det=0)
    m.box((0, 0.65, -0.2), (1.5, 1.3, 1.4), 'wood', det=2, bevel=0.03)
    m.box((0, 1.7, -0.2), (1.9, 0.8, 1.8), 'oldwood', det=2, bevel=0.03)
    for s in (-1, 1): m.box((s * 0.6, 1.7, 0.71), (0.18, 0.12, 0.04), 'black', det=0)
    m.hip_roof((0, 2.1, -0.2), 2.2, 2.1, 0.75, 'shingle')
    m.door((0, 0, 0.51), 0, 0.5, 1.0, 'darkwood', 'oldwood', det=0)
    m.flag(1.0, 0, 1.0, 3.6, det=2)
    m.barrel(-0.9, 0, 0.8, 0.6); m.crate(0.9, 0, -1.2, 0.5, 0.4)

@building('farm')
def farm(m):
    m.box((0, 0.05, 0), (7.6, 0.1, 7.6), 'soil', det=2)
    for i in range(8):
        z = -3.25 + i * 0.93
        m.box((0.3, 0.16, z), (6.4, 0.16, 0.42), 'soil', det=1, top=(0.98, 0.55))
        m.box((0.3, 0.34, z), (6.2, 0.32, 0.3), 'crop', det=2 if i % 2 == 0 else 1, top=(1, 0.4))
        for k in range(7): m.cone((-2.6 + k * 0.95, 0.62, z + 0.03 * (k % 2)), 0.16, 0.42, 'crop', 4, det=0, jit=m.tone(0.12))
    for s in (-1, 1): fence(m, (-3.85, s * 3.85), (3.85, s * 3.85), n=6, h=0.75)
    fence(m, (-3.85, -3.85), (-3.85, 3.85), n=6, h=0.75)
    # scarecrow, wheelbarrow, team pennant
    m.box((-3.2, 0.8, 0), (0.08, 1.6, 0.08), 'darkwood', det=1); m.box((-3.2, 1.25, 0), (0.9, 0.07, 0.07), 'darkwood', det=0)
    m.box((-3.2, 1.25, 0), (0.42, 0.5, 0.2), 'team', det=1); m.cyl((-3.2, 1.75, 0), 0.32, 0.32, 0.05, 'hay', 8, det=0)
    m.cyl((-3.2, 1.62, 0), 0.13, 0.13, 0.2, 'canvas', 6, det=0)
    m.box((3.4, 0.35, -3.2), (0.5, 0.25, 0.8), 'plank', det=0); m.cyl((3.4, 0.2, -2.75), 0.2, 0.2, 0.05, 'darkwood', 8, axis='x', det=0)

def drop_shed(m, wall='oldwood', roof='tin', w=4.8, d=3.6, h=2.5, open_front=False):
    m.stone_footing(w + 0.15, d + 0.15, 0.25)
    if open_front:
        for sx in (-1, 0, 1):
            m.box((sx * (w / 2 - 0.12), h / 2 + 0.1, d / 2 - 0.12), (0.2, h, 0.2), 'darkwood', det=2 if sx else 1)
        m.box((0, h / 2 + 0.1, -d / 2 + 0.1), (w, h, 0.2), wall, det=2)
        for s in (-1, 1): m.box((s * (w / 2 - 0.1), h / 2 + 0.1, 0), (0.2, h, d), wall, det=2)
        m.battens((0, h / 2 + 0.1, -d / 2 + 0.2), w, h, 0)
    else:
        m.box((0, h / 2 + 0.1, 0), (w, h, d), wall, det=2, bevel=0.03)
        m.battens((0, h / 2 + 0.1, d / 2), w, h, 0); m.battens((0, h / 2 + 0.1, -d / 2), w, h, pi)
        m.box((0, 1.05, d / 2 + 0.03), (1.5, 1.9, 0.06), 'darkwood', det=1)
        m.box((0, 2.05, d / 2 + 0.06), (1.7, 0.12, 0.1), 'oldwood', det=0)
    m.gable_roof((0, h + 0.1, 0), w + 0.5, d + 0.6, 1.25, roof, rows=4 if roof != 'tin' else 3, rowmat=None, ends=(d / 2, w), endmat=wall)

@building('mill')
def mill(m):
    # gristmill and granary: plank barn, fieldstone windmill tower with four sails, grain sacks
    drop_shed(m, 'oldwood', 'tin', 4.2, 3.4, 2.4)
    tx, tz = 1.9, -1.0
    m.cyl((tx, 2.2, tz), 1.15, 0.85, 4.4, 'fieldstone', 10, det=2, bevel=0.0)
    for y in (1.2, 2.4, 3.4): m.cyl((tx, y, tz), 1.17 - y * 0.068, 1.16 - y * 0.068, 0.1, 'mortar', 10, det=0, caps=False)
    m.cone((tx, 4.95, tz), 1.15, 1.2, 'shingle', 8, det=2)
    m.box((tx, 3.5, tz + 0.95), (0.4, 0.55, 0.1), 'glass', det=0)
    hub = (tx, 4.2, tz + 1.15)
    m.cyl(hub, 0.16, 0.16, 0.4, 'iron', 8, axis='z', det=1)
    for k in range(4):
        a = k * pi / 2 + 0.35
        for lod_det, wdt in ((2, 0.12),):
            m.box((hub[0] + math.cos(a) * 1.45, hub[1] + math.sin(a) * 1.45, hub[2] + 0.12), (0.1, 2.9, 0.06), 'darkwood', det=2, rot=(0, 0, a - pi / 2))
            m.box((hub[0] + math.cos(a) * 1.65 + math.cos(a + pi / 2) * 0.28, hub[1] + math.sin(a) * 1.65 + math.sin(a + pi / 2) * 0.28, hub[2] + 0.14),
                  (0.5, 2.1, 0.03), 'canvas', det=1, rot=(0, 0, a - pi / 2))
    for i, (x, z) in enumerate(((-1.6, 2.05), (-1.1, 2.15), (-1.35, 2.5), (1.3, 2.0))):
        m.box((x, 0.28, z), (0.4, 0.5, 0.32), 'canvas', det=0, bevel=0.06, rot=(0, i * 0.7, 0))
    m.flag(-1.95, 2.5, 1.7, 1.6, det=1)
    m.box((-2.6, 0.45, 0.0), (0.6, 0.9, 1.4), 'plank', det=0)

@building('lumber')
def lumber(m):
    # sawmill shed with a circular saw, stacked logs and planks
    drop_shed(m, 'wood', 'shingle', 4.6, 3.2, 2.3, open_front=True)
    m.box((0, 0.6, 0.1), (3.6, 0.15, 0.7), 'plank', det=1)
    for sx in (-1.5, 1.5): m.box((sx, 0.3, 0.1), (0.15, 0.55, 0.5), 'darkwood', det=0)
    m.cyl((0.3, 0.85, 0.1), 0.55, 0.55, 0.04, 'iron', 14, axis='x', det=1)
    m.box((-0.4, 0.75, 0.1), (1.2, 0.3, 0.32), 'oldwood', det=0)
    # log pile
    for row in range(3):
        for k in range(4 - row):
            m.cyl((-2.1 + 0.0, 0.3 + row * 0.5, 2.15 - 0.0), 0.0, 0.0, 0.0, 'wood', 4, det=0) if False else None
            m.cyl((-1.2 + k * 0.56 + row * 0.28, 0.28 + row * 0.48, 2.3), 0.26, 0.26, 2.6, 'wood', 8, axis='x', det=2 if row == 0 else 1, jit=m.tone(0.12))
            m.cyl((-1.2 + k * 0.56 + row * 0.28 - 1.31, 0.28 + row * 0.48, 2.3), 0.21, 0.21, 0.03, 'hay', 8, axis='x', det=0)
    # plank stacks
    for i in range(5): m.box((2.0, 0.06 + i * 0.12, 2.0), (1.8, 0.1, 0.9), 'plank', det=1 if i == 0 else 0, jit=m.tone(0.1), rot=(0, 0.05 * (i % 2), 0))
    m.box((2.0, 0.35, 2.0), (1.85, 0.7, 0.95), 'plank', det=2, mindet=2) if False else None
    m.cyl((-2.6, 0.35, -2.2), 0.4, 0.45, 0.7, 'wood', 8, det=1); m.box((-2.6, 0.8, -2.2), (0.08, 0.5, 0.06), 'darkwood', det=0, rot=(0, 0, 0.4))
    m.flag(2.45, 2.4, -1.6, 1.5, det=1)

@building('mine')
def mine(m):
    # mining camp: timber headframe over a shaft, ore cart on rails, tool shed, tailings
    m.box((-1.0, 0.1, 0.4), (3.0, 0.2, 3.0), 'earth', det=2, top=(0.9, 0.9))
    m.box((-1.0, 0.22, 0.4), (1.5, 0.06, 1.5), 'black', det=1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.beam((-1.0 + sx * 0.9, 0.2, 0.4 + sz * 0.9), (-1.0 + sx * 0.32, 4.2, 0.4 + sz * 0.32), 0.16, 'oldwood', det=2)
    for y in (1.4, 2.7): m.box((-1.0, y, 0.4), (1.55 - y * 0.2, 0.1, 1.55 - y * 0.2), 'oldwood', det=1)
    m.beam((-1.0, 0.2, 2.3), (-1.0, 3.6, 0.5), 0.14, 'oldwood', det=1)
    m.cyl((-1.0, 4.35, 0.4), 0.55, 0.55, 0.1, 'iron', 12, axis='x', det=1)
    m.box((-1.0, 4.2, 0.4), (0.8, 0.12, 0.8), 'darkwood', det=1)
    m.rod((-1.0, 4.35, 0.4), (-1.0, 0.8, 0.4), 0.02, 'rope', 4, det=0)
    # rails and cart
    for sx in (-0.3, 0.3): m.box((-1.0 + sx, 0.26, 2.6), (0.06, 0.06, 2.6), 'iron', det=1)
    for i in range(6): m.box((-1.0, 0.22, 1.5 + i * 0.45), (0.9, 0.05, 0.14), 'darkwood', det=0)
    m.box((-1.0, 0.65, 2.9), (0.8, 0.55, 1.0), 'rust', det=2, top=(1.12, 1.1), bevel=0.03)
    for i in range(4): m.ico_glass if False else m.cone((-1.2 + i * 0.15, 1.0, 2.75 + (i % 2) * 0.3), 0.12, 0.35, 'moon' if i % 2 else 'stone', 4, det=0)
    m.cyl((-1.0, 1.0, 2.9), 0.0, 0.0, 0.0, 'stone', 4, det=0) if False else None
    for sx in (-0.42, 0.42):
        for sz in (2.55, 3.25): m.cyl((-1.0 + sx, 0.36, sz), 0.13, 0.13, 0.06, 'iron', 8, axis='x', det=0)
    # shed
    m.box((1.7, 1.05, -1.2), (2.2, 1.9, 2.2), 'oldwood', det=2, bevel=0.03)
    m.battens((1.7, 1.05, -0.1), 2.2, 1.9, 0, 0.55)
    m.box((1.7, 2.12, -1.2), (2.6, 0.12, 2.6), 'tin', det=2, rot=(0.22, 0, 0))
    m.door((1.7, 0.1, -0.09), 0, 0.7, 1.4, 'darkwood', 'oldwood', det=0)
    m.cyl((2.4, 2.5, -1.7), 0.08, 0.08, 1.0, 'iron', 6, det=0)
    # tailings + tools
    m.cone((1.9, 0.45, 2.2), 1.0, 0.9, 'fieldstone', 7, det=2, jit=0.9)
    m.box((0.8, 0.6, 1.0), (0.05, 1.1, 0.05), 'darkwood', det=0, rot=(0.3, 0, 0.2))
    m.flag(2.6, 2.1, -0.2, 1.5, det=1)

@building('barracks')
def barracks(m):
    # two-storey brick barracks with a long gallery, rifle racks and a drill flag
    m.stone_footing(7.8, 4.6, 0.3)
    m.box((0, 1.75, -0.4), (7.4, 3.3, 3.6), 'brick', det=2, bevel=0.04)
    for y in (0.4, 1.9): m.box((0, y, -0.4), (7.45, 0.12, 3.65), 'darkbrick', det=0)
    m.box((0, 3.45, -0.4), (7.6, 0.14, 3.8), 'cream', det=1)
    m.gable_roof((0, 3.5, -0.4), 8.0, 4.4, 1.35, 'slate', rows=5, ends=(1.8, 7.4), endmat='brick')
    for i in range(5):
        x = -2.8 + i * 1.4
        m.window((x, 2.65, 1.41), 0, 0.5, 0.7, 'cream', det=1 if i % 2 == 0 else 0)
        m.window((x, 2.65, -2.21), pi, 0.5, 0.7, 'cream', det=0)
        if i != 2: m.window((x, 1.15, 1.41), 0, 0.5, 0.7, 'cream', det=0)
    m.door((0, 0.3, 1.41), 0, 1.0, 1.6, 'darkwood', 'cream')
    m.box((0, 2.0, 1.48), (2.4, 0.4, 0.06), 'team', det=1)
    for s in (-1, 1): m.window((s * 3.71, 2.6, -0.4), s * pi / 2, 0.5, 0.7, 'cream', det=0)
    # gallery
    m.box((0, 0.36, 1.95), (7.4, 0.12, 1.0), 'plank', det=2)
    for i in range(6):
        x = -3.55 + i * 1.42
        m.box((x, 1.15, 2.35), (0.14, 1.6, 0.14), 'white', det=1 if i % 5 else 2)
    m.box((0, 2.0, 1.98), (7.7, 0.1, 1.25), 'tin', det=2, rot=(0.12, 0, 0))
    m.box((0, 1.88, 2.58), (7.7, 0.18, 0.05), 'team', det=1)
    # rifle stand and drill yard
    for k in range(3):
        cx = -2.2 + k * 0.5
        for j in range(3): m.box((cx + (j - 1) * 0.1, 0.65, 3.4), (0.04, 1.2, 0.04), 'darkwood', det=0, rot=(0.15 * (j - 1), 0, 0.12 * (j - 1)))
    m.box((-1.7, 0.4, 3.4), (1.6, 0.06, 0.1), 'oldwood', det=0)
    m.flag(3.4, 0, 3.4, 4.6, det=2, size=(1.2, 0.75))
    m.chimney(-2.6, 3.4, -1.3, 1.9); m.chimney(2.6, 3.4, -1.3, 1.9)
    m.barrel(3.6, 0, 2.1, 0.7); m.barrel(3.75, 0, 1.6, 0.7)

@building('stables')
def stables(m):
    # red board-and-batten barn with a gambrel roof, hayloft door, paddock and trough
    W, D, H = 6.2, 4.2, 2.4
    m.stone_footing(W + 0.2, D + 0.2, 0.25)
    m.box((0, H / 2 + 0.1, -0.7), (W, H, D), 'paint_red', det=2, bevel=0.03)
    for zz, ry in ((-0.7 + D / 2, 0), (-0.7 - D / 2, pi)): m.battens((0, H / 2 + 0.1, zz), W, H, ry, 0.5, 'darkbrick')
    # gambrel roof (ridge along x): lower steep + upper shallow pitch
    y0 = H + 0.1; z0 = -0.7
    prof = [(-D / 2 - 0.3, y0), (-D / 2 + 0.5, y0 + 1.2), (0, y0 + 1.75), (D / 2 - 0.5, y0 + 1.2), (D / 2 + 0.3, y0)]
    for k in range(4):
        (za, ya), (zb, yb) = prof[k], prof[k + 1]
        pts = []
        for yy in (0, 0.12):
            for x in (-W / 2 - 0.25, W / 2 + 0.25):
                pass
        m.hexa([(-W / 2 - 0.25, ya, z0 + za), (W / 2 + 0.25, ya, z0 + za), (W / 2 + 0.25, yb, z0 + zb), (-W / 2 - 0.25, yb, z0 + zb),
                (-W / 2 - 0.25, ya + 0.12, z0 + za), (W / 2 + 0.25, ya + 0.12, z0 + za), (W / 2 + 0.25, yb + 0.12, z0 + zb), (-W / 2 - 0.25, yb + 0.12, z0 + zb)],
               'shingle', det=2)
    for s in (-1, 1):
        m.prism([(-D / 2, y0 - 0.0), (D / 2, y0), (D / 2 - 0.5, y0 + 1.15), (0, y0 + 1.7), (-D / 2 + 0.5, y0 + 1.15)], 0.08, (s * W / 2, 0, z0), 'paint_red', ry=pi / 2, det=2)
    m.box((0, y0 + 0.65, z0 + D / 2 + 0.05), (1.0, 0.9, 0.06), 'white', det=1)
    m.box((0, y0 + 0.65, z0 + D / 2 + 0.08), (0.8, 0.7, 0.04), 'darkwood', det=0)
    m.box((0, y0 + 1.25, z0 + D / 2 + 0.25), (0.12, 0.12, 0.6), 'darkwood', det=0)
    # big sliding doors with white X bracing
    for s in (-1, 1):
        x = s * 0.75
        m.box((x, 1.05, z0 + D / 2 + 0.04), (1.4, 1.9, 0.06), 'paint_red', det=1)
        m.box((x, 1.05, z0 + D / 2 + 0.08), (1.4, 0.1, 0.04), 'white', det=0)
        for r in (0.93, -0.93): m.box((x, 1.05, z0 + D / 2 + 0.09), (0.08, 2.2, 0.03), 'white', det=0, rot=(0, 0, r * 0.55))
    m.box((0, 2.1, z0 + D / 2 + 0.06), (3.2, 0.1, 0.08), 'white', det=1)
    m.box((0, y0 + 0.05, z0 + D / 2 + 0.06), (W + 0.1, 0.2, 0.06), 'team', det=1)
    m.cupola = None
    m.box((0, y0 + 2.05, z0), (0.8, 0.6, 0.8), 'white', det=1); m.cone((0, y0 + 2.6, z0), 0.65, 0.5, 'shingle', 4, det=1)
    # paddock fence, trough, hay
    fence(m, (-3.4, 1.7), (3.4, 1.7), n=6); fence(m, (-3.4, 1.7), (-3.4, 3.7), n=2); fence(m, (3.4, 1.7), (3.4, 3.7), n=2)
    fence(m, (-3.4, 3.7), (-0.8, 3.7), n=2); fence(m, (0.8, 3.7), (3.4, 3.7), n=2)
    m.box((2.2, 0.3, 2.6), (1.4, 0.4, 0.5), 'oldwood', det=1); m.box((2.2, 0.48, 2.6), (1.2, 0.05, 0.35), 'glass', det=0)
    hay_bale(m, -2.6, 0, 2.4); hay_bale(m, -2.5, 0.5, 2.45, 0.2); hay_bale(m, -1.8, 0, 2.6, 1.5)
    horse(m, -0.6, 2.7, 0.9, 'darkhide', det=1)
    m.flag(3.4, 0, -2.9, 3.8, det=2)

@building('foundry')
def foundry(m):
    # brick foundry hall: tall stacks, roof monitor, glowing furnace mouth, cooling cannon barrel, coal heap
    m.stone_footing(8.0, 6.0, 0.3)
    m.box((0, 2.0, -0.3), (7.4, 3.8, 5.0), 'brick', det=2, bevel=0.05)
    m.box((0, 0.4, -0.3), (7.45, 0.6, 5.05), 'darkbrick', det=1)
    m.gable_roof((0, 3.9, -0.3), 7.9, 5.6, 1.3, 'tin', rows=4, ends=(2.5, 7.4), endmat='brick')
    m.box((0, 5.35, -0.3), (5.5, 0.55, 1.0), 'darkwood', det=1)
    m.box((0, 5.35, 0.21), (5.3, 0.35, 0.04), 'glass', det=1); m.box((0, 5.35, -0.81), (5.3, 0.35, 0.04), 'glass', det=0)
    m.box((0, 5.68, -0.3), (5.8, 0.1, 1.4), 'tin', det=1, top=(1, 0.05))
    for i in range(4):
        x = -2.6 + i * 1.75
        if abs(x) > 1.5:
            m.window((x, 2.5, 2.21), 0, 0.7, 1.4, 'darkbrick', det=1); m.window((x, 2.5, -2.81), pi, 0.7, 1.4, 'darkbrick', det=0)
    # arched furnace mouth (front)
    m.box((0, 1.15, 2.22), (1.9, 1.7, 0.1), 'fire', det=2)
    m.box((0, 2.1, 2.28), (2.3, 0.25, 0.14), 'darkbrick', det=1)
    for s in (-1, 1): m.box((s * 1.07, 1.1, 2.28), (0.22, 1.9, 0.14), 'darkbrick', det=1)
    m.box((0, 2.7, 2.24), (3.2, 0.45, 0.06), 'team', det=1)
    # stacks
    for (x, z, h) in ((2.6, -1.9, 7.6), (1.1, -2.1, 6.4)):
        m.cyl((x, h / 2, z), 0.5, 0.68, h, 'brick', 10, det=2)
        m.cyl((x, h + 0.1, z), 0.62, 0.6, 0.25, 'darkbrick', 10, det=1)
        for y in (h * 0.4, h * 0.75): m.cyl((x, y, z), 0.66 - y / h * 0.18, 0.66 - y / h * 0.18, 0.12, 'iron', 10, det=0, caps=False)
    # yard: cannon barrel on blocks, coal heap, cart wheel
    m.cyl((-2.4, 0.55, 3.2), 0.22, 0.3, 2.2, 'iron', 10, axis='x', det=1, rot=(0, 0.2, 0))
    m.cyl((-3.55, 0.55, 3.45), 0.3, 0.3, 0.12, 'iron', 8, axis='x', det=0, rot=(0, 0.2, 0))
    for x in (-3.0, -1.8): m.box((x, 0.18, 3.2 + (x + 2.4) * -0.2), (0.4, 0.36, 0.6), 'oldwood', det=0)
    m.cone((2.6, 0.4, 3.1), 1.1, 0.8, 'black', 7, det=1, jit=1.0)
    m.cyl((3.6, 0.5, 2.2), 0.5, 0.5, 0.08, 'darkwood', 10, axis='x', det=0)

@building('chapel')
def chapel(m):
    # whitewashed frontier church with a front steeple, bell, lit lancet windows and a cross
    m.stone_footing(4.2, 6.4, 0.3)
    m.box((0, 1.75, -0.4), (3.8, 3.1, 5.4), 'white', det=2, bevel=0.03)
    for s in (-1, 1):
        m.siding((s * 1.9, 1.75, -0.4), 5.4, 3.0, s * pi / 2, 0.38, 'white')
        for i in range(3):
            z = -2.2 + i * 1.6
            m.box((s * 1.92, 1.95, z), (0.06, 1.35, 0.5), 'glass', det=1)
            m.cone((s * 1.92, 2.8, z), 0.25, 0.35, 'glass', 4, det=0, phase=0.0, rot=(0, pi / 4, 0))
            m.box((s * 1.95, 1.95, z), (0.06, 1.45, 0.08), 'cream', det=0)
    m.gable_roof((0, 3.3, -0.4), 2.0, 2.0, 0.0, 'shingle') if False else None
    m.gable_roof((0, 3.3, -0.4), 5.9, 4.3, 1.7, 'shingle', rows=5, ends=(1.9, 5.4), endmat='white', ry=pi / 2)
    # steeple tower at the front
    m.box((0, 2.2, 2.6), (1.7, 4.4, 1.7), 'white', det=2, bevel=0.03)
    m.siding((0, 2.2, 3.45), 1.7, 4.2, 0, 0.38, 'white')
    m.door((0, 0.3, 3.46), 0, 0.85, 1.7, 'paint_red', 'cream')
    m.box((0, 3.3, 3.47), (0.5, 0.75, 0.05), 'glass', det=1)
    m.box((0, 4.45, 2.6), (1.85, 0.12, 1.85), 'cream', det=1)
    m.box((0, 5.15, 2.6), (1.3, 1.3, 1.3), 'white', det=2)
    for k in range(4):
        a = k * pi / 2
        m.box((math.sin(a) * 0.66, 5.2, 2.6 + math.cos(a) * 0.66), (0.5, 0.8, 0.05), 'black', det=0, rot=(0, a, 0))
    m.cyl((0, 5.15, 2.6), 0.22, 0.32, 0.45, 'brass', 8, det=0)
    m.cone((0, 6.8, 2.6), 1.0, 2.2, 'shingle', 4, det=2, phase=0.0, rot=(0, pi / 4, 0))
    m.box((0, 8.2, 2.6), (0.1, 0.9, 0.1), 'gold', det=1); m.box((0, 8.35, 2.6), (0.5, 0.09, 0.09), 'gold', det=1)
    m.box((0, 0.32, 3.75), (1.4, 0.14, 0.6), 'stone', det=1)
    m.box((0, 2.6, 3.47), (1.0, 0.25, 0.05), 'team', det=1)
    # little graveyard
    for i, (x, z) in enumerate(((-1.6, -3.6), (-0.9, -3.75), (1.2, -3.6), (1.8, -3.8))):
        m.box((x, 0.3, z), (0.35, 0.6, 0.1), 'stone', det=0, top=(0.85, 1), rot=(0.05 * (i % 2), 0, 0.06 * (i - 1.5)))
    fence(m, (-2.2, -3.2), (-2.2, -4.2), n=2, h=0.6, mat='white'); fence(m, (2.2, -3.2), (2.2, -4.2), n=2, h=0.6, mat='white')

@building('academy')
def academy(m):
    # brick academy with a columned entry, observatory dome and brass telescope
    m.stone_footing(7.0, 6.0, 0.35)
    m.box((0, 2.0, -0.5), (6.6, 3.5, 4.6), 'brick', det=2, bevel=0.04)
    m.box((0, 3.85, -0.5), (6.8, 0.2, 4.8), 'cream', det=1)
    m.gable_roof((0, 3.95, -0.5), 7.0, 5.2, 1.2, 'slate', rows=4, ends=(2.3, 6.6), endmat='brick')
    for i in range(4):
        x = -2.4 + i * 1.6
        if abs(x) > 1:
            for y in (1.4, 2.9): m.window((x, y, 1.81), 0, 0.55, 0.8, 'cream', det=1 if y < 2 else 0)
        for y in (1.4, 2.9): m.window((x, y, -2.81), pi, 0.55, 0.8, 'cream', det=0)
    for s in (-1, 1):
        for zz in (-1.5, 0.5): m.window((s * 3.31, 2.2, zz), s * pi / 2, 0.55, 0.8, 'cream', det=0)
    # entry with columns and pediment
    m.box((0, 0.45, 2.45), (2.6, 0.2, 1.3), 'stone', det=2)
    for x in (-1.0, -0.35, 0.35, 1.0): m.cyl((x, 1.85, 2.9), 0.13, 0.12, 2.6, 'white', 8, det=1)
    m.box((0, 3.25, 2.4), (2.6, 0.22, 1.25), 'cream', det=2)
    m.prism([(-1.3, 0), (1.3, 0), (0, 0.7)], 1.25, (0, 3.36, 2.4), 'white', det=2)
    m.door((0, 0.55, 1.81), 0, 0.9, 1.8, 'darkwood', 'cream')
    m.box((0, 3.0, 3.04), (1.9, 0.3, 0.05), 'team', det=1)
    # observatory: drum, ribbed dome, slot, telescope
    cx, cz = 0, -1.2
    m.cyl((cx, 5.6, cz), 1.25, 1.25, 1.1, 'white', 14, det=2)
    m.cyl((cx, 6.18, cz), 1.32, 1.32, 0.08, 'cream', 14, det=1, caps=False)
    for k in range(4):
        y0 = 6.2 + k * 0.32; r0 = 1.28 * math.cos(k / 4 * pi / 2); r1 = 1.28 * math.cos((k + 1) / 4 * pi / 2)
        m.cyl((cx, y0 + 0.16, cz), r0, max(0.0, r1), 0.32, 'copper', 14, det=2 if k < 2 else 1, caps=False)
    m.box((cx, 6.75, cz + 0.55), (0.35, 1.0, 0.7), 'black', det=0, rot=(0.6, 0, 0))
    m.cyl((cx, 7.15, cz + 0.85), 0.11, 0.15, 1.5, 'brass', 8, det=1, rot=(0.9, 0, 0))
    m.chimney(-2.6, 3.9, -2.0, 1.6, 'brick', 0.45); m.chimney(2.6, 3.9, -2.0, 1.6, 'brick', 0.45)
    m.box((2.2, 1.0, 3.1), (0.06, 2.0, 0.06), 'iron', det=0); m.box((2.2, 2.05, 3.1), (0.5, 0.06, 0.06), 'iron', det=0)

@building('gazette')
def gazette(m):
    # two-storey printing office with a false front, painted masthead and a press visible through the window
    m.stone_footing(5.0, 4.0, 0.25)
    m.box((0, 2.0, -0.2), (4.6, 3.8, 3.6), 'oldwood', det=2, bevel=0.03)
    for s in (-1, 1): m.siding((s * 2.3, 2.0, -0.2), 3.6, 3.7, s * pi / 2, 0.36, 'oldwood')
    m.gable_roof((0, 3.9, -0.2), 4.9, 3.95, 0.9, 'shingle', rows=3, ends=(1.8, 4.6), endmat='oldwood', ry=pi / 2)
    false_front(m, 5.0, 5.4, 1.66, 'cream', 'white', 0.0, sign=False)
    m.box((0, 4.75, 1.8), (3.8, 0.8, 0.06), 'team', det=1)
    for k in range(7): m.box((-1.5 + k * 0.5, 4.75, 1.84), (0.3, 0.32, 0.02), 'black', det=0)
    m.box((0, 5.45, 1.66), (1.2, 0.4, 0.18), 'cream', det=1, top=(0.2, 1))
    m.window((-1.1, 1.3, 1.76), 0, 1.3, 1.2, 'white', det=1); m.door((0.9, 0.25, 1.76), 0, 0.85, 1.7, 'paint_green', 'white')
    m.window((-1.1, 3.25, 1.76), 0, 0.6, 0.8, 'white', det=0); m.window((0.9, 3.25, 1.76), 0, 0.6, 0.8, 'white', det=0)
    m.box((0, 2.35, 2.2), (4.8, 0.08, 0.95), 'canvas', det=1, rot=(0.3, 0, 0))
    m.box((-1.1, 0.75, 1.1), (0.9, 0.7, 0.6), 'iron', det=0)
    m.box((-0.3, 0.33, 2.4), (0.7, 0.5, 0.45), 'plank', det=0); m.box((-0.3, 0.6, 2.4), (0.6, 0.06, 0.4), 'paper', det=0)
    m.cyl((1.6, 4.9, -1.2), 0.12, 0.12, 1.6, 'iron', 6, det=1)
    m.box((2.1, 1.3, 2.3), (0.06, 1.6, 0.06), 'darkwood', det=0); m.box((2.1, 1.9, 2.36), (0.6, 0.8, 0.04), 'paper', det=0)

# tower and fort: rebuilt in 2.7 with garrison interiors, see works.py

@building('lodge')
def lodge(m):
    # Crossroads Lodge: eight-sided log hall with a smoke-hole roof, a bottle tree, crossroads signpost and blue lanterns
    n = 8; R0 = 2.6
    m.cyl((0, 0.15, 0), R0 + 0.35, R0 + 0.45, 0.3, 'fieldstone', 8, det=2)
    m.cyl((0, 1.4, 0), R0, R0, 2.3, 'wood', 8, det=2, bevel=0.0)
    for i in range(6):
        m.cyl((0, 0.45 + i * 0.36, 0), R0 + 0.06, R0 + 0.06, 0.16, 'darkwood' if i % 2 else 'wood', 8, det=0, caps=False, jit=m.tone(0.08))
    for k in range(n):
        a = (k + 0.5) / n * TAU
        m.box((math.cos(a) * R0 * 0.97, 1.4, math.sin(a) * R0 * 0.97), (0.22, 2.4, 0.22), 'darkwood', det=1)
    m.cone((0, 3.6, 0), R0 + 0.9, 2.2, 'shingle', 8, det=2)
    m.cyl((0, 4.55, 0), 0.6, 0.5, 0.5, 'darkwood', 8, det=1)
    m.cone((0, 5.05, 0), 0.75, 0.5, 'shingle', 8, det=1)
    for k in (1, 3, 5, 7):
        a = k / n * TAU
        if k == 1: continue
        m.box((math.cos(a) * (R0 + 0.02), 1.55, math.sin(a) * (R0 + 0.02)), (0.07, 0.6, 0.55), 'glass', det=1, rot=(0, -a, 0))
    m.door((0, 0.3, R0 + 0.0), 0, 1.0, 1.8, 'darkwood', 'oldwood')
    m.box((0, 2.4, R0 + 0.06), (1.2, 0.3, 0.05), 'team', det=1)
    # bottle tree: bare dead tree with blue glass bottles on the branch tips
    tx, tz = 2.6, 2.3
    m.cyl((tx, 1.1, tz), 0.12, 0.2, 2.2, 'darkwood', 6, det=2)
    for k in range(6):
        a = k / 6 * TAU + 0.4; L = 0.9 + 0.2 * (k % 2)
        p0 = (tx, 1.4 + 0.3 * (k % 3), tz); p1 = (tx + math.cos(a) * L, 2.0 + 0.35 * (k % 3), tz + math.sin(a) * L)
        m.rod(p0, p1, 0.05, 'darkwood', 4, det=1)
        m.cyl((p1[0], p1[1] + 0.05, p1[2]), 0.08, 0.05, 0.28, 'moon', 6, det=1)
    # crossroads signpost
    m.box((-2.6, 1.2, 2.4), (0.14, 2.4, 0.14), 'oldwood', det=1)
    m.box((-2.6, 2.0, 2.4), (1.3, 0.22, 0.05), 'oldwood', det=1, rot=(0, 0.6, 0))
    m.box((-2.6, 1.6, 2.4), (1.2, 0.2, 0.05), 'oldwood', det=1, rot=(0, -0.9, 0))
    for (x, z) in ((-1.2, 3.1), (1.2, 3.1), (-3.0, -1.2), (3.0, -1.2)):
        m.box((x, 0.55, z), (0.08, 1.1, 0.08), 'iron', det=0); m.box((x, 1.15, z), (0.22, 0.28, 0.22), 'moon', det=1)
    m.cyl((0, 0.06, 3.6), 0.8, 0.9, 0.12, 'fieldstone', 8, det=0)

@building('market')
def market(m):
    # open market: three stalls under striped awnings, a hanging scale, goods, crates and barrels
    m.box((0, 0.05, 0), (7.6, 0.1, 5.6), 'earth', det=2, top=(0.98, 0.98))
    for i in range(3):
        x = -2.55 + i * 2.55
        m.box((x, 0.5, -0.2), (2.1, 0.9, 1.1), 'plank', det=2, bevel=0.02)
        m.box((x, 0.98, -0.2), (2.2, 0.06, 1.2), 'oldwood', det=1)
        for sx in (-1, 1):
            m.box((x + sx * 0.98, 1.2, 0.5), (0.12, 2.4, 0.12), 'darkwood', det=2)
            m.box((x + sx * 0.98, 1.0, -0.9), (0.12, 2.0, 0.12), 'darkwood', det=2)
        # striped awning: alternating team colour and canvas strips
        for k in range(6):
            mat = 'team' if (k + i) % 2 == 0 else 'canvas'
            m.box((x - 0.94 + k * 0.38, 2.28, -0.05), (0.38, 0.06, 1.9), mat, det=1, rot=(0.32, 0, 0))
        m.box((x, 2.28, -0.05), (2.28, 0.06, 1.9), 'team' if i % 2 == 0 else 'canvas', det=2, mindet=2, rot=(0.32, 0, 0))
        m.box((x, 2.6, -0.95), (2.4, 0.08, 0.1), 'darkwood', det=0)
        goods = [('crop', 0.25), ('hay', 0.22), ('rust', 0.2)][i]
        for k in range(4): m.cyl((x - 0.7 + k * 0.45, 1.1, -0.2), goods[1], goods[1] * 0.8, 0.22, goods[0], 7, det=0, jit=m.tone(0.12))
    # scale, crates, barrels, sacks
    m.box((0, 2.1, 1.2), (0.06, 0.8, 0.06), 'brass', det=0); m.box((0, 1.75, 1.2), (0.8, 0.05, 0.05), 'brass', det=0)
    for s in (-1, 1): m.cyl((s * 0.38, 1.5, 1.2), 0.18, 0.12, 0.08, 'brass', 8, det=0)
    for (x, z, r) in ((-3.3, 1.7, 0.2), (-2.6, 2.1, 0.8), (2.9, 1.9, 0.4), (3.3, -1.9, 0.1)): m.crate(x, 0, z, 0.6, r, det=1 if r < 0.3 else 0)
    m.crate(-3.2, 0.6, 1.75, 0.5, 0.5)
    for (x, z) in ((2.3, 2.3), (1.7, 2.5), (-1.6, 2.2)): m.barrel(x, 0, z, 0.7, det=0)
    for i in range(3): m.box((0.6 + i * 0.35, 0.22, 2.2), (0.32, 0.42, 0.26), 'canvas', det=0, bevel=0.05, rot=(0, i, 0))
    m.box((-3.5, 1.2, -2.2), (0.1, 2.4, 0.1), 'darkwood', det=1); m.box((-3.0, 2.15, -2.2), (1.0, 0.4, 0.05), 'team', det=1)

@building('lodestar')
def lodestar(m):
    # Lodestar Engine: stone dais, brass engine core, three orbiting rings on pylons, a giant moonglass lodestone, arc coils
    m.cyl((0, 0.35, 0), 6.2, 6.6, 0.7, 'stone', 16, det=2, bevel=0.0)
    m.cyl((0, 0.78, 0), 5.0, 5.4, 0.3, 'mortar', 16, det=1)
    for k in range(4):
        a = k * pi / 2
        m.box((math.sin(a) * 6.0, 0.25, math.cos(a) * 6.0), (2.4, 0.5, 1.4), 'stone', det=1, rot=(0, a, 0))
    m.cyl((0, 3.2, 0), 2.0, 2.6, 4.8, 'brass', 12, det=2)
    for y in (1.4, 2.6, 3.8, 5.0): m.cyl((0, y, 0), 2.62 - y * 0.12, 2.6 - y * 0.12, 0.18, 'iron', 12, det=0 if y != 1.4 else 1, caps=False)
    for k in range(8):
        a = k / 8 * TAU
        m.box((math.sin(a) * 2.25, 2.6, math.cos(a) * 2.25), (0.4, 1.2, 0.1), 'moon', det=1 if k % 2 == 0 else 0, rot=(0, a, 0))
    m.cyl((0, 5.9, 0), 2.1, 1.4, 0.6, 'iron', 12, det=2)
    # rings (torus approximated by short beams)
    for r_i, (R, y, tilt, mat) in enumerate(((4.4, 6.6, 0.25, 'brass'), (3.6, 7.8, -0.35, 'team'), (2.8, 9.0, 0.5, 'copper'))):
        segs = 16
        for k in range(segs):
            a0 = k / segs * TAU; a1 = (k + 1) / segs * TAU
            def pt(a):
                x, z = math.cos(a) * R, math.sin(a) * R
                yy = y + z * math.sin(tilt); zz = z * math.cos(tilt)
                return (x, yy, zz)
            m.beam(pt(a0), pt(a1), 0.28, mat, det=2 if k % 2 == 0 or r_i == 0 else 1, h=0.18)
    for k in range(3):
        a = k / 3 * TAU + 0.5
        x, z = math.cos(a) * 5.2, math.sin(a) * 5.2
        m.box((x, 3.6, z), (0.5, 7.2, 0.5), 'iron', det=2, top=(0.6, 0.6))
        m.cyl((x, 7.4, z), 0.5, 0.25, 0.5, 'copper', 8, det=1)
        for y in (5.6, 6.3, 7.0): m.cyl((x, y, z), 0.38, 0.38, 0.1, 'copper', 8, det=0)
        m.rod((x, 7.3, z), (math.cos(a) * 1.0, 10.6, math.sin(a) * 1.0), 0.05, 'moon', 4, det=1)
    # lodestone crystal cluster
    m.cone((0, 11.2, 0), 1.3, 3.2, 'moon', 6, det=2)
    m.cone((0, 9.4, 0), 1.3, 1.4, 'moon', 6, det=2, rot=(pi, 0, 0))
    for k in range(5):
        a = k / 5 * TAU
        m.cone((math.cos(a) * 0.9, 10.1, math.sin(a) * 0.9), 0.35, 1.4, 'violet' if k % 2 else 'moon', 5, det=1, rot=(math.sin(a) * 0.5, 0, -math.cos(a) * 0.5))
    m.box((0, 1.2, 6.2), (3.0, 0.9, 0.12), 'team', det=1)

@building('rift')
def rift(m):
    # Hollow Rift: ring of leaning blackstone spires around a violet well, a floating shard, bone litter
    m.cyl((0, 0.08, 0), 3.4, 3.8, 0.16, 'ash', 12, det=2)
    m.cyl((0, 0.2, 0), 2.6, 2.9, 0.12, 'violet', 12, det=2)
    m.cyl((0, 0.14, 0), 3.0, 3.0, 0.08, 'blackstone', 12, det=1, caps=False)
    for i in range(10):
        a = i / 10 * TAU; h = 2.6 + 1.6 * ((i * 7) % 4) / 3; r = 3.2 + 0.4 * ((i * 3) % 2)
        lean = 0.35 + 0.1 * (i % 3)
        m.cone((math.cos(a) * r, h / 2 - 0.1, math.sin(a) * r), 0.5 + 0.15 * (i % 2), h, 'blackstone', 5, det=2 if i % 2 == 0 else 1,
               rot=(math.sin(a) * lean, 0, -math.cos(a) * lean))
        if i % 3 == 0:
            m.box((math.cos(a) * (r - 0.25), h * 0.45, math.sin(a) * (r - 0.25)), (0.08, h * 0.4, 0.08), 'violet', det=1,
                  rot=(math.sin(a) * lean, 0, -math.cos(a) * lean))
    m.cone((0, 2.8, 0), 0.7, 1.8, 'violet', 5, det=2); m.cone((0, 1.6, 0), 0.7, 0.8, 'violet', 5, det=2, rot=(pi, 0, 0))
    for k in range(4):
        a = k / 4 * TAU + 0.6
        m.cone((math.cos(a) * 1.3, 2.0 + 0.4 * (k % 2), math.sin(a) * 1.3), 0.18, 0.6, 'violet', 4, det=1)
    for k in range(7):
        a = k * 1.9; r = 1.0 + (k % 3) * 0.6
        m.box((math.cos(a) * r, 0.28, math.sin(a) * r), (0.5, 0.08, 0.08), 'bone', det=0, rot=(0, a, 0))
    m.box((1.1, 0.35, -0.9), (0.26, 0.24, 0.26), 'bone', det=0)

@building('town')
def town(m):
    # neutral frontier town: saloon and general store false fronts, a smithy, water tower and the town flagpole
    def frontier(x, z, w, h, d, wall, front_mat, ry, sign_mat='paint_red'):
        from mathutils import Matrix, Vector
        R = Matrix.Rotation(ry, 3, 'Y')
        def P(px, py, pz): return tuple(R @ Vector((px, py, pz)) + Vector((x, 0, z)))
        m.box(P(0, h / 2, 0), (w, h, d), wall, det=2, rot=(0, ry, 0), bevel=0.03)
        m.box(P(0, h + 0.5, d / 2 - 0.05), (w + 0.1, 1.2, 0.14), front_mat, det=2, rot=(0, ry, 0))
        m.box(P(0, h + 1.15, d / 2 - 0.05), (w + 0.3, 0.12, 0.26), 'white', det=1, rot=(0, ry, 0))
        m.box(P(0, h + 0.45, d / 2 + 0.04), (w * 0.7, 0.5, 0.04), sign_mat, det=1, rot=(0, ry, 0))
        m.box(P(0, h, -0.15), (w + 0.1, 0.12, d), 'tin', det=2, rot=(-0.12, ry, 0))
        m.box(P(0, 1.95, d / 2 + 0.55), (w + 0.1, 0.07, 1.1), 'oldwood', det=1, rot=(0.1, ry, 0))
        for sx in (-1, 1): m.box(P(sx * (w / 2 - 0.05), 0.95, d / 2 + 1.05), (0.1, 1.9, 0.1), 'darkwood', det=1, rot=(0, ry, 0))
        m.box(P(0, 0.1, d / 2 + 0.55), (w, 0.08, 1.1), 'plank', det=1, rot=(0, ry, 0))
        m.window(P(-w * 0.25, 1.15, d / 2), ry, 0.6, 0.8, 'white', det=0)
        m.door(P(w * 0.2, 0.12, d / 2), ry, 0.7, 1.5, 'darkwood', 'white', det=0)
        m.window(P(0, h - 0.6, d / 2), ry, 0.5, 0.6, 'white', det=0)
    frontier(-2.4, -2.0, 2.8, 2.8, 2.6, 'oldwood', 'cream', 0.0, 'paint_red')
    frontier(2.3, -2.1, 3.0, 2.4, 2.6, 'wood', 'paint_green', 0.0, 'black')
    frontier(-2.6, 2.4, 2.6, 2.3, 2.4, 'oldwood', 'oldwood', pi, 'rust')
    # smithy with open forge
    m.box((2.6, 1.0, 2.5), (2.6, 2.0, 2.2), 'fieldstone', det=2, bevel=0.03)
    m.gable_roof((2.6, 2.0, 2.5), 2.9, 2.6, 0.9, 'shingle', rows=2, ends=(1.1, 2.6), endmat='oldwood')
    m.box((2.6, 0.7, 1.39), (1.0, 0.9, 0.05), 'fire', det=1); m.chimney(3.5, 2.0, 2.9, 1.4, 'fieldstone', 0.5)
    # water tower
    for sx in (-1, 1):
        for sz in (-1, 1): m.beam((-0.1 + sx * 0.6, 0, -4.0 + sz * 0.6), (-0.1 + sx * 0.45, 3.2, -4.0 + sz * 0.45), 0.12, 'oldwood', det=2)
    m.cyl((-0.1, 3.9, -4.0), 0.85, 0.85, 1.4, 'wood', 10, det=2)
    m.cone((-0.1, 4.95, -4.0), 1.0, 0.7, 'shingle', 10, det=2)
    for y in (3.4, 4.3): m.cyl((-0.1, y, -4.0), 0.88, 0.88, 0.07, 'iron', 10, det=0, caps=False)
    # flagpole, well, wagon
    m.flag(0.0, 0.0, 0.2, 4.6, det=2, size=(1.2, 0.75))
    m.cyl((0.0, 0.15, 0.2), 0.5, 0.6, 0.3, 'stone', 8, det=1)
    m.cyl((-0.3, 0.35, 1.4), 0.45, 0.45, 0.7, 'fieldstone', 8, det=1)
    m.box((-0.3, 1.25, 1.4), (1.1, 0.08, 0.5), 'shingle', det=0, top=(0.1, 1))
    m.box((1.3, 0.75, 0.6), (0.9, 0.45, 1.8), 'plank', det=1)
    for sx in (-1, 1):
        for sz in (-0.6, 0.6): m.cyl((1.3 + sx * 0.5, 0.42, 0.6 + sz), 0.4, 0.4, 0.06, 'darkwood', 10, axis='x', det=0)
    m.cyl((1.3, 1.15, 0.6), 0.6, 0.6, 1.7, 'canvas', 8, axis='z', det=0, caps=False)

# =====================================================================================  FACTION VERSIONS
# Comanche --------------------------------------------------------------
@building('townhall_comanche')
def great_camp(m):
    # Great Camp: a large painted council tipi among four lodges, a central fire, drying racks and a lance stand
    tipi(m, 0, -0.6, 2.3, 6.2, 'hide', det=2, door_ry=0.0)
    for k, (x, z) in enumerate(((-3.3, 1.6), (3.3, 1.6), (-3.2, -3.0), (3.2, -3.0))):
        tipi(m, x, z, 1.25, 3.6, 'hide' if k % 2 else 'darkhide', det=2 if k < 2 else 1, door_ry=math.atan2(-x, -z + 0.6))
    m.cyl((0, 0.08, 2.6), 0.7, 0.8, 0.16, 'fieldstone', 8, det=1)
    m.cone((0, 0.35, 2.6), 0.45, 0.6, 'fire', 6, det=1)
    for k in range(5):
        a = k / 5 * TAU
        m.rod((math.cos(a) * 0.55, 0.12, 2.6 + math.sin(a) * 0.55), (math.cos(a) * 0.1, 0.5, 2.6 + math.sin(a) * 0.1), 0.05, 'darkwood', 4, det=0)
    for sx in (-1, 1):
        m.box((1.8 * sx, 0.8, 3.7), (0.08, 1.6, 0.08), 'darkwood', det=1)
    m.box((0, 1.55, 3.7), (3.7, 0.07, 0.07), 'darkwood', det=1)
    for k in range(6): m.box((-1.5 + k * 0.6, 1.25, 3.7), (0.38, 0.55, 0.03), 'darkhide' if k % 2 else 'hide', det=0)
    m.box((-1.6, 1.6, -3.6), (0.07, 3.2, 0.07), 'darkwood', det=1, rot=(0.1, 0, 0))
    m.box((-1.6, 2.8, -3.48), (0.45, 0.9, 0.03), 'team', det=1)
    for k in range(3): m.box((-1.6, 3.15 - k * 0.32, -3.45), (0.12, 0.12, 0.08), 'bone', det=0)
    m.flag(1.9, 0, -3.8, 3.2, det=2)

@building('house_comanche')
def lodge_tents(m):
    tipi(m, -0.6, -0.3, 1.35, 3.8, 'hide', det=2, door_ry=0.3)
    tipi(m, 1.25, 0.9, 0.9, 2.6, 'darkhide', det=1, door_ry=-0.4)
    for sx in (-1, 1): m.box((-1.2 + sx * 0.7, 0.6, 1.6), (0.06, 1.2, 0.06), 'darkwood', det=0)
    m.box((-1.2, 1.15, 1.6), (1.5, 0.05, 0.05), 'darkwood', det=0)
    for k in range(3): m.box((-1.65 + k * 0.45, 0.9, 1.6), (0.3, 0.45, 0.03), 'darkhide', det=0)
    m.cyl((0.6, 0.06, 1.8), 0.35, 0.4, 0.12, 'fieldstone', 6, det=0)

@building('stables_comanche')
def horse_herds(m):
    # Horse Herds: brush corral, shade arbour and the herd
    n = 14; R = 3.4
    for k in range(n):
        a = k / n * TAU
        if 0.22 < (a / TAU) < 0.28: continue
        x, z = math.cos(a) * R, math.sin(a) * R
        m.box((x, 0.6, z), (0.14, 1.2, 0.14), 'darkwood', det=1 if k % 2 == 0 else 0)
        a1 = (k + 1) / n * TAU
        if 0.22 < (a1 / TAU) < 0.28: continue
        x1, z1 = math.cos(a1) * R, math.sin(a1) * R
        for y in (0.45, 0.95): m.beam((x, y, z), (x1, y, z1), 0.07, 'oldwood', det=0 if y < 0.9 else 1, h=0.1)
    for sx in (-1, 1):
        for sz in (-1, 1): m.box((-1.6 + sx * 1.0, 1.1, -1.6 + sz * 0.9), (0.12, 2.2, 0.12), 'darkwood', det=2)
    m.box((-1.6, 2.25, -1.6), (2.4, 0.1, 2.2), 'darkwood', det=2)
    for k in range(7): m.box((-1.6, 2.35, -2.5 + k * 0.3), (2.6, 0.12, 0.22), 'hay', det=0, jit=m.tone(0.1))
    for k, (x, z, ry, col) in enumerate(((0.6, 0.8, 0.5, 'darkhide'), (1.6, -0.6, 2.2, 'hide'), (-0.6, 1.9, -1.0, 'black'), (1.8, 1.8, 3.6, 'bone'))):
        horse(m, x, z, ry, col, det=2 if k == 0 else 1 if k < 3 else 0)
    hay_bale(m, -2.0, 0, 0.6, 0.3, det=1); hay_bale(m, -1.4, 0, 1.0, 1.2, det=0)
    m.box((-2.6, 1.3, -1.8), (0.06, 2.6, 0.06), 'darkwood', det=1); m.box((-2.6, 2.25, -1.62), (0.4, 0.8, 0.03), 'team', det=1)

@building('chapel_comanche')
def healing_lodge(m):
    # Healing Lodge: a hide-covered dome lodge with a brush arbour, drying herbs and a painted tipi
    for k in range(5):
        y0 = k * 0.42; r0 = 2.1 * math.cos(k / 5 * pi / 2); r1 = 2.1 * math.cos((k + 1) / 5 * pi / 2)
        m.cyl((-0.4, y0 + 0.21, -0.6), r0, max(0.0, r1), 0.42, 'hide' if k % 2 == 0 else 'darkhide', 12, det=2 if k < 3 else 1, caps=False)
    for k in range(6):
        a = k / 6 * TAU
        m.cyl((-0.4 + math.cos(a) * 2.12, 0.5, -0.6 + math.sin(a) * 2.12), 0.06, 0.06, 1.0, 'darkwood', 4, det=0)
    m.box((-0.4, 0.55, 1.45), (0.7, 1.1, 0.4), 'darkhide', det=1)
    m.cyl((-0.4, 1.7, 1.25), 0.4, 0.4, 0.04, 'team', 10, axis='z', det=1)
    tipi(m, 2.2, -1.4, 1.0, 3.0, 'hide', det=1, door_ry=-0.6)
    for sx in (-1, 1):
        for sz in (1.6, 2.8): m.box((1.6 + sx * 0.9, 0.9, sz), (0.1, 1.8, 0.1), 'darkwood', det=1)
    m.box((1.6, 1.85, 2.2), (2.2, 0.1, 1.6), 'thatch', det=1)
    for k in range(4): m.box((0.9 + k * 0.45, 1.55, 2.2), (0.12, 0.5, 0.12), 'sod', det=0)
    m.cyl((-0.4, 0.08, 2.6), 0.5, 0.55, 0.16, 'fieldstone', 8, det=0)

# Black Hat Syndicate --------------------------------------------------
@building('townhall_outlaws')
def hideout(m):
    # Hideout: a fortified two-storey roadhouse, lookout on the roof, barricades of wagons and sandbags
    m.stone_footing(6.6, 5.0, 0.3)
    m.box((0, 1.9, -0.4), (6.2, 3.6, 4.2), 'oldwood', det=2, bevel=0.03)
    m.battens((0, 1.9, 1.7), 6.2, 3.5, 0, 0.6); m.battens((0, 1.9, -2.5), 6.2, 3.5, pi, 0.6)
    m.gable_roof((0, 3.7, -0.4), 6.6, 4.7, 1.2, 'tin', rows=3, ends=(2.1, 6.2), endmat='oldwood')
    false_front(m, 6.6, 5.2, 1.82, 'darkwood', 'black', 0.0, sign=False)
    m.box((0, 4.5, 1.97), (3.6, 0.7, 0.05), 'team', det=1)
    m.box((0, 4.5, 2.0), (0.9, 0.35, 0.04), 'black', det=0); m.box((0, 4.78, 2.0), (0.5, 0.25, 0.04), 'black', det=0)
    for x in (-2.0, 2.0):
        m.box((x, 1.3, 1.95), (0.9, 0.9, 0.05), 'darkwood', det=1)
        for r in (0.6, -0.6): m.box((x, 1.3, 2.0), (1.1, 0.12, 0.04), 'oldwood', det=0, rot=(0, 0, r))
        m.box((x, 3.0, 1.95), (0.6, 0.3, 0.05), 'glass', det=0)
    m.door((0, 0.3, 1.93), 0, 1.1, 1.7, 'black', 'darkwood')
    # lookout
    for sx in (-1, 1):
        for sz in (-1, 1): m.box((2.0 + sx * 0.5, 5.5, -1.2 + sz * 0.5), (0.12, 1.8, 0.12), 'darkwood', det=2)
    m.box((2.0, 6.0, -1.2), (1.3, 0.6, 1.3), 'oldwood', det=2)
    m.box((2.0, 6.55, -1.2), (1.6, 0.1, 1.6), 'tin', det=1, rot=(0.15, 0, 0))
    # barricades
    for (x, z, ry) in ((-2.4, 3.2, 0.2), (2.6, 3.0, -0.3)):
        m.box((x, 0.65, z), (2.0, 0.6, 0.9), 'plank', det=2, rot=(0, ry, 0))
        for sx in (-1, 1):
            m.cyl((x + sx * 0.7 * math.cos(ry), 0.45, z - sx * 0.7 * math.sin(ry) + 0.5), 0.45, 0.45, 0.07, 'darkwood', 10, axis='z', det=0, rot=(0, ry, 0))
    for k in range(5): m.box((-0.5 + k * 0.28, 0.2 + (k % 2) * 0.32, 3.3), (0.42, 0.3, 0.35), 'canvas', det=0, bevel=0.05)
    m.barrel(-3.3, 0, 1.9, 0.8); m.barrel(-3.0, 0, 2.4, 0.8, mat='paint_red')

@building('house_outlaws')
def shacks(m):
    m.box((0, 0.1, 0), (3.2, 0.2, 2.8), 'plank', det=2)
    m.box((-0.3, 1.1, -0.2), (2.4, 1.9, 2.0), 'oldwood', det=2, top=(1, 1), rot=(0, 0, 0.02))
    m.battens((-0.3, 1.1, 0.8), 2.4, 1.85, 0, 0.45, 'darkwood')
    m.box((-0.3, 2.15, -0.1), (2.8, 0.1, 2.5), 'tin', det=2, rot=(0.18, 0, 0.04))
    m.box((0.2, 2.25, -0.4), (1.0, 0.1, 1.0), 'rust', det=0, rot=(0.18, 0, 0.04))
    m.box((1.45, 0.75, -0.2), (0.9, 1.3, 1.6), 'rust', det=1)
    m.box((1.45, 1.45, -0.2), (1.1, 0.08, 1.8), 'tin', det=1, rot=(0, 0, -0.25))
    m.cyl((-1.1, 2.6, -0.7), 0.08, 0.08, 1.2, 'iron', 6, det=1)
    m.door((0.3, 0.2, 0.82), 0, 0.6, 1.4, 'darkwood', 'oldwood', det=0)
    m.box((-0.8, 1.2, 0.83), (0.45, 0.4, 0.05), 'glass', det=0)
    m.box((-0.8, 1.2, 0.87), (0.5, 0.06, 0.03), 'oldwood', det=0, rot=(0, 0, 0.5))
    m.box((-1.2, 0.55, 1.2), (0.06, 0.9, 0.06), 'darkwood', det=0); m.box((-1.0, 0.95, 1.2), (0.5, 0.35, 0.03), 'team', det=0)
    m.barrel(1.3, 0, 1.0, 0.65, mat='rust')

@building('chapel_outlaws')
def saloon(m):
    # Saloon: false front with a balcony, swinging doors, lamps, a hitching rail and the Syndicate's sign
    m.stone_footing(5.0, 5.4, 0.25)
    m.box((0, 2.0, -0.5), (4.6, 3.8, 4.6), 'wood', det=2, bevel=0.03)
    for s in (-1, 1): m.siding((s * 2.3, 2.0, -0.5), 4.6, 3.7, s * pi / 2, 0.36, 'wood')
    m.gable_roof((0, 3.9, -0.5), 5.0, 5.0, 0.9, 'shingle', rows=3, ends=(2.3, 4.6), endmat='wood', ry=pi / 2)
    false_front(m, 5.0, 5.6, 1.86, 'cream', 'paint_red', 0.0, sign=False)
    m.box((0, 4.9, 2.0), (3.8, 0.7, 0.05), 'team', det=1)
    for k in range(6): m.box((-1.4 + k * 0.56, 4.9, 2.04), (0.34, 0.36, 0.02), 'black', det=0)
    # balcony
    m.box((0, 2.35, 2.55), (4.9, 0.14, 1.3), 'plank', det=2)
    for k in range(5): m.box((-2.3 + k * 1.15, 1.17, 3.1), (0.14, 2.3, 0.14), 'cream', det=1 if k % 4 else 2)
    m.box((0, 2.9, 3.18), (4.8, 0.08, 0.08), 'cream', det=1)
    for k in range(13): m.box((-2.3 + k * 0.385, 2.65, 3.18), (0.05, 0.5, 0.05), 'cream', det=0)
    for x in (-1.3, 1.3): m.window((x, 3.2, 1.97), 0, 0.6, 0.9, 'paint_red', det=1)
    m.window((-1.4, 1.2, 1.97), 0, 1.0, 1.0, 'paint_red', det=0); m.window((1.4, 1.2, 1.97), 0, 1.0, 1.0, 'paint_red', det=0)
    for s in (-1, 1): m.box((s * 0.3, 1.05, 2.02), (0.55, 0.8, 0.05), 'paint_red', det=1, rot=(0, s * 0.35, 0))
    m.box((0, 0.95, 1.95), (1.3, 1.9, 0.03), 'glass', det=1)
    for x in (-0.9, 0.9): m.lantern(x, 2.0, 2.1, det=1)
    m.box((0, 0.75, 3.7), (4.0, 0.07, 0.07), 'oldwood', det=0)
    for x in (-1.9, 1.9): m.box((x, 0.4, 3.7), (0.1, 0.8, 0.1), 'oldwood', det=0)
    horse(m, -1.0, 4.3, pi / 2 + 0.1, 'black', det=0)
    m.barrel(2.3, 0, 3.6, 0.7)

@building('academy_outlaws')
def assay_office(m):
    # Assay Office: squat stone office with barred windows, a big brass scale sign, a safe and ore sacks
    m.box((0, 1.6, -0.4), (6.0, 3.2, 4.4), 'fieldstone', det=2, bevel=0.05)
    m.box((0, 3.25, -0.4), (6.2, 0.2, 4.6), 'stone', det=1)
    m.box((0, 3.55, -0.4), (6.0, 0.4, 4.4), 'stone', det=1, top=(0.98, 0.98))
    for x in (-2.0, 2.0):
        m.window((x, 1.6, 1.81), 0, 0.9, 1.1, 'darkwood', det=1)
        for k in range(4): m.box((x - 0.33 + k * 0.22, 1.6, 1.92), (0.04, 1.1, 0.04), 'iron', det=0)
    m.door((0, 0.0, 1.81), 0, 1.0, 2.0, 'iron', 'stone')
    m.box((0, 2.75, 1.86), (3.4, 0.5, 0.05), 'team', det=1)
    # scale sign on the roof
    m.box((0, 4.4, 0.6), (0.1, 1.3, 0.1), 'iron', det=1)
    m.box((0, 5.0, 0.6), (2.0, 0.08, 0.08), 'brass', det=1)
    for s in (-1, 1):
        m.rod((s * 0.95, 5.0, 0.6), (s * 0.95, 4.45, 0.6), 0.015, 'brass', 4, det=0)
        m.cyl((s * 0.95, 4.42, 0.6), 0.35, 0.2, 0.12, 'brass', 8, det=1)
    m.box((2.2, 0.5, 2.6), (0.9, 1.0, 0.8), 'black', det=1, bevel=0.04); m.cyl((2.2, 0.55, 3.02), 0.15, 0.15, 0.05, 'brass', 8, axis='z', det=0)
    for k in range(4): m.box((-2.3 + k * 0.4, 0.22, 2.6 + (k % 2) * 0.2), (0.36, 0.44, 0.3), 'canvas', det=0, bevel=0.06)
    m.box((-0.6, 0.6, 2.9), (0.7, 0.45, 0.9), 'rust', det=0, top=(1.1, 1.1))
    m.cone((-0.6, 0.95, 2.9), 0.3, 0.3, 'stone', 5, det=0)
    m.chimney(-2.2, 3.4, -1.8, 1.2, 'fieldstone', 0.5)

@building('gazette_outlaws')
def wanted_board(m):
    # Wanted Board: a telegraph shack with a long notice wall plastered in posters, and a telegraph pole
    m.box((-0.9, 1.1, -0.6), (2.6, 2.0, 2.4), 'oldwood', det=2, bevel=0.03)
    m.battens((-0.9, 1.1, 0.6), 2.6, 1.95, 0, 0.5)
    m.gable_roof((-0.9, 2.1, -0.6), 2.9, 2.8, 0.8, 'shingle', rows=2, ends=(1.2, 2.6), endmat='oldwood')
    m.door((-0.4, 0.1, 0.61), 0, 0.7, 1.5, 'darkwood', 'oldwood', det=0); m.window((-1.5, 1.2, 0.61), 0, 0.5, 0.6, 'oldwood', det=0)
    # the board
    for x in (0.9, 2.7): m.box((x, 1.3, 1.2), (0.16, 2.6, 0.16), 'darkwood', det=2)
    m.box((1.8, 1.6, 1.2), (2.0, 1.5, 0.08), 'oldwood', det=2)
    m.box((1.8, 2.5, 1.25), (2.3, 0.3, 0.4), 'shingle', det=1, rot=(0.3, 0, 0))
    m.box((1.8, 2.25, 1.27), (1.6, 0.22, 0.03), 'team', det=1)
    for k in range(7):
        r, c = k // 4, k % 4
        m.box((1.15 + c * 0.42 + r * 0.2, 1.65 - r * 0.6, 1.25), (0.34, 0.46, 0.02), 'paper', det=1 if k < 3 else 0, rot=(0, 0, 0.06 * ((k * 5) % 3 - 1)))
        m.box((1.15 + c * 0.42 + r * 0.2, 1.72 - r * 0.6, 1.265), (0.16, 0.16, 0.01), 'black', det=0)
    # telegraph pole + wire spool
    m.cyl((-2.6, 2.4, 1.2), 0.1, 0.12, 4.8, 'darkwood', 6, det=2)
    m.box((-2.6, 4.4, 1.2), (1.2, 0.1, 0.1), 'darkwood', det=1)
    for s in (-1, 1): m.cyl((-2.6 + s * 0.5, 4.5, 1.2), 0.05, 0.05, 0.14, 'glass', 6, det=0)
    m.cyl((0.4, 0.35, 2.4), 0.35, 0.35, 0.5, 'darkwood', 8, axis='x', det=0)
    m.barrel(-2.0, 0, -1.6, 0.7)

# Cherokee -------------------------------------------------------------
@building('townhall_cherokee')
def council_house(m):
    # Council House: a seven-sided log townhouse with a conical bark roof and smoke hole, an open summer arbour, the Nation's flag
    n = 7; R0 = 3.0
    m.cyl((0, 0.3, -0.5), R0 + 0.6, R0 + 0.8, 0.6, 'earth', 7, det=2)
    m.cyl((0, 1.5, -0.5), R0, R0, 1.9, 'wood', 7, det=2, phase=0.5) if False else m.cyl((0, 1.55, -0.5), R0, R0, 1.9, 'wood', 7, det=2)
    for i in range(5): m.cyl((0, 0.8 + i * 0.36, -0.5), R0 + 0.05, R0 + 0.05, 0.14, 'darkwood' if i % 2 else 'wood', 7, det=0, caps=False, jit=m.tone(0.06))
    for k in range(n):
        a = (k + 0.5) / n * TAU
        m.box((math.cos(a) * R0, 1.55, -0.5 + math.sin(a) * R0), (0.24, 2.0, 0.24), 'darkwood', det=1)
    m.cone((0, 3.7, -0.5), R0 + 0.9, 2.5, 'thatch', 7, det=2)
    for i in range(3): m.cyl((0, 2.95 + i * 0.6, -0.5), (R0 + 0.9) * (1 - (0.45 + i * 0.6) / 2.5) + 0.05, (R0 + 0.9) * (1 - (0.6 + i * 0.6) / 2.5) + 0.05, 0.1, 'darkwood', 7, det=0, caps=False)
    m.cyl((0, 5.0, -0.5), 0.45, 0.35, 0.3, 'darkwood', 7, det=1)
    # entry passage toward +z
    m.box((0, 0.95, R0 - 0.1), (1.4, 1.9, 1.6), 'wood', det=2)
    m.gable_roof((0, 1.9, R0 - 0.1), 1.8, 1.7, 0.6, 'thatch', ry=pi / 2, rows=0)
    m.box((0, 0.75, R0 + 0.71), (0.8, 1.5, 0.05), 'black', det=1)
    m.box((0, 1.75, R0 + 0.72), (1.0, 0.25, 0.05), 'team', det=1)
    # summer arbour
    for sx in (-1, 1):
        for sz in (-1, 1): m.box((3.2 + sx * 0.9, 0.95, 2.6 + sz * 0.8), (0.12, 1.9, 0.12), 'darkwood', det=2)
    m.box((3.2, 1.95, 2.6), (2.2, 0.12, 1.9), 'sod', det=2)
    m.box((3.2, 0.35, 2.6), (1.6, 0.12, 0.4), 'plank', det=0)
    m.flag(-3.3, 0, 2.2, 4.2, det=2)
    m.cyl((-1.6, 0.08, 3.6), 0.5, 0.55, 0.16, 'fieldstone', 8, det=0)

@building('chapel_cherokee')
def healing_house(m):
    # Healing House: dogtrot log cabin with a herb garden and drying racks
    for x in (-1.5, 1.5):
        m.box((x, 0.95, -0.6), (2.0, 1.8, 2.6), 'wood', det=2, bevel=0.03)
        for i in range(5): m.box((x, 0.25 + i * 0.36, -0.6), (2.08, 0.14, 2.68), 'darkwood' if i % 2 else 'wood', det=0, jit=m.tone(0.06))
        m.window((x, 1.1, 0.71), 0, 0.5, 0.55, 'oldwood', det=0)
    m.box((0, 0.12, -0.6), (1.2, 0.14, 2.6), 'plank', det=1)
    m.gable_roof((0, 1.85, -0.6), 5.6, 3.3, 1.1, 'shingle', rows=3, ends=(1.3, 5.0), endmat='wood')
    m.chimney(-2.6, 0.0, -0.6, 3.6, 'fieldstone', 0.6)
    # garden beds and racks
    for k in range(3):
        m.box((-1.6 + k * 1.6, 0.12, 2.0), (1.2, 0.24, 1.0), 'soil', det=1)
        for j in range(3): m.cone((-1.95 + k * 1.6 + j * 0.35, 0.42, 2.0), 0.16, 0.4, 'sod' if j % 2 else 'crop', 5, det=0)
    for sx in (-1, 1): m.box((2.5 + sx * 0.6, 0.7, 1.0), (0.06, 1.4, 0.06), 'darkwood', det=0)
    m.box((2.5, 1.35, 1.0), (1.3, 0.05, 0.05), 'darkwood', det=0)
    for k in range(4): m.box((2.05 + k * 0.3, 1.1, 1.0), (0.12, 0.45, 0.12), 'thatch', det=0)
    m.box((0, 1.6, 0.75), (1.0, 0.22, 0.05), 'team', det=1)

# Union ----------------------------------------------------------------
@building('chapel_union')
def meeting_house(m):
    # Meeting House: plain white two-tier New England meeting house with a small belfry
    m.stone_footing(5.4, 4.6, 0.3)
    m.box((0, 2.1, -0.2), (5.0, 3.8, 4.2), 'white', det=2, bevel=0.03)
    for s in (-1, 1): m.siding((s * 2.5, 2.1, -0.2), 4.2, 3.7, s * pi / 2, 0.38, 'white')
    m.gable_roof((0, 4.0, -0.2), 5.4, 4.7, 1.5, 'slate', rows=4, ends=(2.1, 5.0), endmat='white')
    for x in (-1.6, 0, 1.6):
        for y in (1.4, 3.0):
            if x == 0 and y < 2: continue
            m.window((x, y, 1.91), 0, 0.55, 0.95, 'white', det=1 if y < 2 else 0)
        m.window((x, 2.2, -2.31), pi, 0.55, 0.95, 'white', det=0)
    m.door((0, 0.3, 1.91), 0, 1.0, 1.8, 'paint_green', 'white')
    m.prism([(-0.75, 0), (0.75, 0), (0, 0.45)], 0.12, (0, 2.2, 1.98), 'white', det=1)
    m.box((0, 2.05, 1.96), (1.0, 0.12, 0.05), 'team', det=1)
    m.box((0, 5.85, -0.2), (1.0, 0.8, 1.0), 'white', det=2)
    m.box((0, 6.3, -0.2), (1.15, 0.1, 1.15), 'cream', det=1)
    m.cone((0, 6.75, -0.2), 0.75, 0.8, 'slate', 4, det=1, phase=0.0, rot=(0, pi / 4, 0))
    m.box((0, 7.35, -0.2), (0.05, 0.5, 0.05), 'iron', det=0)
    m.box((0, 0.36, 2.35), (1.6, 0.12, 0.7), 'stone', det=1)

# fort_union (Federal Redoubt): rebuilt in 2.7, see works.py

# ------------------------------------------------------------------ construction scaffold and rubble (shared, scaled per building)
@building('scaffold')
def scaffold(m):
    # unit scaffold: 1 x 1 x 1 frame (scaled to each building's bounds while it is built)
    for sx in (-1, 0, 1):
        for sz in (-1, 0, 1):
            if sx == 0 and sz == 0: continue
            m.box((sx * 0.5, 0.5, sz * 0.5), (0.025, 1.0, 0.025), 'oldwood', det=2 if (sx and sz) else 1)
    for y in (0.33, 0.66, 0.98):
        for s in (-1, 1):
            m.box((0, y, s * 0.5), (1.0, 0.018, 0.04), 'plank', det=2 if y > 0.9 else 1)
            m.box((s * 0.5, y, 0), (0.04, 0.018, 1.0), 'plank', det=2 if y > 0.9 else 1)
    for s in (-1, 1):
        m.beam((-0.5, 0.0, s * 0.51), (0.0, 0.33, s * 0.51), 0.015, 'darkwood', det=0)
        m.beam((0.5, 0.33, s * 0.51), (0.0, 0.66, s * 0.51), 0.015, 'darkwood', det=0)
        m.beam((s * 0.51, 0.0, -0.5), (s * 0.51, 0.33, 0.0), 0.015, 'darkwood', det=0)
        m.beam((s * 0.51, 0.33, 0.5), (s * 0.51, 0.66, 0.0), 0.015, 'darkwood', det=0)

@building('rubble')
def rubble(m):
    # unit rubble heap (radius ~1): broken timbers, stones, a scorched beam
    m.cone((0, 0.18, 0), 1.0, 0.36, 'earth', 9, det=2, jit=0.8)
    for k in range(9):
        a = k * 2.3; r = 0.25 + (k % 4) * 0.18
        m.box((math.cos(a) * r, 0.2 + (k % 3) * 0.05, math.sin(a) * r), (0.5 - (k % 3) * 0.1, 0.08, 0.09), 'darkwood' if k % 2 else 'black', det=1 if k < 4 else 0,
              rot=(0.3 * ((k * 7) % 3 - 1), a, 0.4 * ((k * 3) % 3 - 1)))
    for k in range(6):
        a = k * 1.7 + 0.4; r = 0.4 + (k % 3) * 0.2
        m.box((math.cos(a) * r, 0.12, math.sin(a) * r), (0.18, 0.14, 0.16), 'fieldstone', det=1 if k < 3 else 0, rot=(0.2, a, 0.3))
    m.beam((-0.5, 0.05, -0.2), (0.35, 0.5, 0.15), 0.07, 'black', det=1)
