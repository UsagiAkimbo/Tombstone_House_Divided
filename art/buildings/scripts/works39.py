# Tombstone: House Divided - 3.9 state monuments for Free Play: one great work for each of the eleven Southern states,
# raised once a game by the first power of that state to finish it (src/monuments.js). Each is the state's own landmark
# of the age, rebuilt after the Black Noon with a touch of moonglass. Game coords: x right, y up, +z front.
import math
from math import pi
from buildings import building, steps
from works37 import dome


def columns(m, xs, z, y0, h, r=0.2, mat='white', det=1):
    for x in xs:
        m.cyl((x, y0 + h / 2, z), r, r * 0.88, h, mat, 10, det=det)
        m.box((x, y0 + 0.06, z), (r * 2.4, 0.12, r * 2.4), 'stone', det=0)
        m.box((x, y0 + h - 0.06, z), (r * 2.4, 0.14, r * 2.4), 'cream', det=0)


def pediment(m, x, y, z, w, d, h, mat='white'):
    m.prism([(-w / 2, 0), (w / 2, 0), (0, h)], d, (x, y, z), mat, det=2)


def plinth(m, w, d, h=0.5, mat='stone'):
    m.stone_footing(w, d, h, mat=mat)


# ----------------------------------------------------------------------------------------------- Mississippi
@building('monument_MS')
def natchez_landing(m):
    # The Natchez Landing: a timber wharf on piers by a slip of river water, a two-deck sternwheel steamboat moored
    # alongside with tall twin stacks, a pilot house and a red wheel, cotton bales and a freight shed on the wharf.
    m.box((0, 0.02, -0.6), (11.0, 0.08, 4.6), 'slate', det=2)                       # the slip of river water
    m.box((0, 0.06, -0.6), (10.6, 0.04, 4.2), 'glass', det=1)
    m.box((0, 0.5, 3.0), (11.0, 0.25, 3.0), 'plank', det=2)                         # wharf deck
    for x in (-5, -2.5, 0, 2.5, 5):
        for z in (1.7, 4.3): m.cyl((x, 0.2, z), 0.15, 0.15, 0.6, 'darkwood', 6, det=1 if z < 2 else 0)
    # the steamboat: hull, main deck, boiler deck, texas deck, pilot house, stacks, sternwheel
    bz = -0.6
    m.box((0, 0.35, bz), (8.4, 0.6, 2.6), 'white', det=2, top=(0.98, 1), bot=(0.92, 0.8))
    m.box((4.5, 0.4, bz), (1.2, 0.5, 1.8), 'white', det=1, top=(0.2, 1))               # bow
    m.box((0, 1.05, bz), (7.8, 0.8, 2.5), 'cream', det=2)
    for x in (-3.4, -2.2, -1.0, 0.2, 1.4, 2.6):
        for s in (-1, 1): m.box((x, 1.15, bz + s * 1.26), (0.5, 0.35, 0.04), 'lamp', det=0)
    m.box((0, 1.5, bz), (8.0, 0.08, 2.8), 'white', det=1)
    m.box((-0.4, 1.9, bz), (6.6, 0.75, 2.3), 'white', det=2)
    for x in (-3.0, -1.8, -0.6, 0.6, 1.8):
        for s in (-1, 1): m.box((x, 1.95, bz + s * 1.16), (0.4, 0.32, 0.04), 'lamp', det=0)
    m.box((-0.4, 2.32, bz), (6.8, 0.08, 2.5), 'white', det=1)
    m.box((0.6, 2.65, bz), (2.6, 0.6, 1.4), 'white', det=1)                           # texas deck
    m.box((1.4, 3.25, bz), (0.9, 0.7, 0.9), 'white', det=1)                           # pilot house
    m.box((1.4, 3.25, bz + 0.46), (0.7, 0.3, 0.02), 'glass', det=0)
    m.prism([(-0.55, 0), (0.55, 0), (0, 0.3)], 1.0, (1.4, 3.6, bz), 'team', det=1)
    for s in (-1, 1):
        m.cyl((2.9, 4.0, bz + s * 0.55), 0.22, 0.22, 3.4, 'black', 10, det=2)
        m.cyl((2.9, 5.75, bz + s * 0.55), 0.38, 0.22, 0.25, 'gold', 10, det=1)        # feathered crowns
    m.box((2.9, 3.0, bz), (0.08, 0.08, 1.1), 'iron', det=0)
    m.cyl((-4.6, 0.95, bz), 1.0, 1.0, 2.2, 'paint_red', 14, axis='z', det=2)           # sternwheel
    for k in range(6): m.box((-4.6, 0.95, bz), (2.1, 0.1, 2.3), 'paint_red', det=0, rot=(0, 0, k * pi / 6))
    m.box((1.9, 0.62, bz + 1.3), (0.8, 0.06, 0.3), 'moon', det=0)                     # moonglass boiler glow
    # wharf: cotton bales, a freight shed, a bollard and a lamp post
    for i, (x, z) in enumerate(((-4.0, 2.6), (-3.2, 2.6), (-3.6, 3.4), (-3.6, 2.9))):
        m.box((x, 0.95 if i < 3 else 1.55, z), (0.7, 0.6, 0.8), 'canvas', det=1 if i == 0 else 0)
    m.box((2.6, 1.6, 3.4), (3.4, 2.0, 2.0), 'oldwood', det=2)
    m.gable_roof((2.6, 2.6, 3.4), 3.7, 2.3, 0.7, 'tin', rows=2, ends=(1.0, 3.4), endmat='oldwood')
    m.door((2.6, 0.62, 4.41), 0, 1.4, 1.5, 'darkwood', 'oldwood')
    m.box((2.6, 2.3, 4.42), (2.2, 0.35, 0.04), 'paper', det=1)
    m.flag(-5.0, 0.62, 4.2, 3.0, det=1)


# ----------------------------------------------------------------------------------------------- Alabama
@building('monument_AL')
def tannehill_furnace(m):
    # The Tannehill Furnace: a tall battered sandstone blast furnace stack against a hillside, a timber casting shed at
    # its foot where the iron runs glowing, a charging bridge from the hill to the furnace top, a blowing engine house.
    plinth(m, 10.6, 9.0, 0.35, 'fieldstone')
    m.box((-1.0, 0.35 + 3.0, -1.2), (4.4, 6.0, 4.4), 'stone', det=2, top=(0.62, 0.62), bevel=0.04, jit=m.tone(0.1))
    for y in (1.6, 3.2, 4.8): m.box((-1.0, y, -1.2), (4.6 - (y - 0.3) * 0.28, 0.12, 4.6 - (y - 0.3) * 0.28), 'fieldstone', det=1)
    m.box((-1.0, 6.6, -1.2), (2.9, 0.6, 2.9), 'brick', det=1)
    m.cyl((-1.0, 7.0, -1.2), 1.0, 0.9, 0.3, 'fire', 10, det=1)                      # the throat glowing
    # tuyere arch at the front with molten iron running out
    m.box((-1.0, 1.0, 1.02), (1.3, 1.3, 0.06), 'black', det=1)
    m.cyl((-1.0, 1.65, 1.03), 0.65, 0.65, 0.06, 'black', 10, axis='z', det=0)
    m.box((-1.0, 0.4, 2.0), (0.4, 0.06, 2.2), 'fire', det=1)
    for x in (-2.0, -1.0, 0.0): m.box((x, 0.4, 3.2), (0.5, 0.06, 1.2), 'fire', det=0)
    # casting shed over the sand floor
    for x in (-3.0, 1.0):
        for z in (0.9, 4.0): m.box((x, 1.6, z), (0.22, 2.5, 0.22), 'wood', det=1)
    m.gable_roof((-1.0, 2.85, 2.45), 4.6, 3.6, 1.0, 'shingle', rows=3, ry=pi / 2)
    # the hill behind and the charging bridge to the furnace top
    m.box((3.0, 1.9, -2.6), (3.6, 3.8, 3.4), 'redearth', det=2, top=(0.55, 0.8), tshift=(-0.4, 0))
    m.box((1.6, 5.8, -1.2), (2.8, 0.25, 1.1), 'oldwood', det=1)
    for x in (2.4, 3.0): m.box((x, 4.4, -1.2), (0.2, 2.7, 0.2), 'wood', det=1)
    m.box((3.3, 4.2, -2.4), (1.6, 0.8, 1.2), 'black', det=1)                          # ore heap
    for k in range(4): m.box((2.9 + k * 0.25, 4.7, -2.7 + k * 0.2), (0.16, 0.1, 0.14), 'moon', det=0)
    # blowing engine house with a stack
    m.box((3.4, 1.3, 2.3), (2.4, 1.9, 2.0), 'brick', det=2)
    m.gable_roof((3.4, 2.25, 2.3), 2.6, 2.2, 0.7, 'tin', rows=2, ends=(1.0, 2.4), endmat='brick')
    m.chimney(4.2, 2.25, 1.7, 3.2)
    m.window((3.4, 1.4, 3.31), 0, 0.5, 0.7, 'cream', det=1); m.door((2.6, 0.35, 3.31), 0, 0.7, 1.3, 'darkwood', 'cream')
    m.flag(-4.8, 0.35, 3.8, 3.4, det=1)


# ----------------------------------------------------------------------------------------------- Georgia
@building('monument_GA')
def augusta_powder_works(m):
    # The Augusta Powder Works chimney: a tall obelisk-like brick chimney rising from a Gothic Revival refinery building
    # with crenellated towers and lancet windows; powder magazines with earth roofs either side.
    plinth(m, 10.4, 8.2, 0.35, 'stone')
    m.box((0, 0.35 + 1.8, -0.8), (6.2, 3.6, 3.2), 'brick', det=2, bevel=0.03)
    for x in (-3.3, 3.3):
        m.box((x, 0.35 + 2.4, -0.8), (1.3, 4.8, 1.3), 'brick', det=2)
        for dx in (-0.45, 0.0, 0.45):
            for dz in (-0.45, 0.45): m.box((x + dx, 5.3, -0.8 + dz), (0.3, 0.4, 0.3), 'brick', det=0 if dx else 1)
    for x in (-2.0, -0.7, 0.7, 2.0):
        m.window((x, 2.2, 0.81), 0, 0.42, 1.5, 'stone', det=1, sill=False)
        m.prism([(-0.25, 0), (0.25, 0), (0, 0.35)], 0.08, (x, 2.95, 0.82), 'stone', det=0)
    for x in (-2.4, -1.2, 0.0, 1.2, 2.4): m.box((x, 4.15, 0.75), (0.5, 0.4, 0.2), 'brick', det=0)   # battlements
    m.door((0, 0.35, 0.81), 0, 1.2, 1.9, 'darkwood', 'stone')
    steps(m, 0, 0.81, 1.8, n=2, rise=0.15, run=0.3)
    # the chimney: square brick shaft tapering, stone bands, a cap, rising from behind
    m.box((0, 0.35 + 5.5, -2.0), (1.7, 11.0, 1.7), 'brick', det=2, top=(0.62, 0.62), bevel=0.03)
    for y in (4.2, 7.4, 10.0): m.box((0, y, -2.0), (1.8 - y * 0.06, 0.18, 1.8 - y * 0.06), 'stone', det=1)
    m.box((0, 11.55, -2.0), (1.3, 0.5, 1.3), 'stone', det=1)
    m.box((0, 11.85, -2.0), (0.8, 0.15, 0.8), 'black', det=0)
    m.box((0, 9.0, -1.43), (0.5, 0.5, 0.04), 'moon', det=1)                          # the black-noon lamp
    # powder magazines either side
    for x in (-4.2, 4.2):
        m.box((x, 0.8, 2.6), (1.6, 0.9, 2.0), 'stone', det=1)
        m.box((x, 1.4, 2.6), (1.9, 0.5, 2.3), 'sod', det=1, top=(0.5, 0.8))
        m.door((x, 0.35, 3.61), 0, 0.6, 0.8, 'iron', 'stone', det=0)
    for k, (dx, dz) in enumerate(((0.0, 0.0), (0.55, 0.1), (0.27, 0.05))): m.barrel(-1.8 + dx, 0.35 if k < 2 else 0.97, 2.6 + dz, 0.6)
    m.flag(2.6, 4.4, -0.8, 2.4, det=1)


# ----------------------------------------------------------------------------------------------- Florida
@building('monument_FL')
def fort_jefferson(m):
    # Fort Jefferson: a hexagonal brick sea fort with two tiers of casemate arches, a moat ringed by a low counterscarp
    # wall, a lighthouse on the corner bastion and a flag over the parade ground.
    m.cyl((0, 0.03, 0), 6.0, 6.0, 0.06, 'glass', 6, det=2)                          # moat water
    m.cyl((0, 0.18, 0), 6.15, 6.15, 0.36, 'stone', 6, det=1, caps=False)            # counterscarp
    R, H = 4.6, 3.2
    for k in range(6):
        a0, a1 = k * pi / 3, (k + 1) * pi / 3
        p0 = (math.cos(a0) * R, math.sin(a0) * R); p1 = (math.cos(a1) * R, math.sin(a1) * R)
        mx, mz = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
        L = math.hypot(p1[0] - p0[0], p1[1] - p0[1]); ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
        m.box((mx, 0.1 + H / 2, mz), (L, H, 1.1), 'brick', det=2, rot=(0, -ang, 0), bevel=0.03)
        m.box((mx, H + 0.2, mz), (L + 0.2, 0.2, 1.3), 'stone', det=1, rot=(0, -ang, 0))
        nx, nz = mx / math.hypot(mx, mz), mz / math.hypot(mx, mz)
        for t in (-0.3, 0.0, 0.3):
            ax, az = mx + math.cos(ang) * L * t + nx * 0.56, mz + math.sin(ang) * L * t + nz * 0.56
            m.window((ax, 1.0, az), math.atan2(nx, nz), 0.45, 0.8, 'stone', det=1 if (k == 1 and t == 0) else 0, sill=False)
            m.window((ax, 2.4, az), math.atan2(nx, nz), 0.4, 0.6, 'stone', det=0, sill=False)
        bx, bz = math.cos(a0) * (R + 0.2), math.sin(a0) * (R + 0.2)
        m.box((bx, 0.1 + (H + 0.3) / 2, bz), (1.7, H + 0.3, 1.7), 'brick', det=1, rot=(0, -a0, 0))   # corner bastions
    m.cyl((0, 0.12, 0), 3.9, 3.9, 0.06, 'sod', 6, det=1)                            # parade ground
    m.flag(0.0, 0.1, 0.0, 4.6, det=2, size=(1.1, 0.7))
    # the lighthouse on a bastion
    lx, lz = math.cos(pi / 3) * (R + 0.2), math.sin(pi / 3) * (R + 0.2)
    m.cyl((lx, H + 1.6, lz), 0.5, 0.42, 2.8, 'iron', 10, det=2)
    m.cyl((lx, H + 3.25, lz), 0.6, 0.6, 0.1, 'iron', 10, det=1)
    m.cyl((lx, H + 3.6, lz), 0.38, 0.38, 0.6, 'moon', 10, det=1)
    m.cone((lx, H + 4.15, lz), 0.5, 0.5, 'iron', 10, det=1)
    for k in range(5): m.barrel(-1.5 + (k % 3) * 0.6, 0.15, -1.6 + (k // 3) * 0.6, 0.55)


# ----------------------------------------------------------------------------------------------- South Carolina
@building('monument_SC')
def charleston_exchange(m):
    # The Charleston Exchange: a Georgian exchange and customs house of two storeys on an arcaded ground floor, a
    # pedimented portico, a balustrade and a tall octagonal cupola; the harbour scales and bales by the steps.
    plinth(m, 9.0, 7.4, 0.4, 'stone')
    W, D = 7.0, 5.0
    m.box((0, 0.4 + 1.1, -0.4), (W, 2.2, D), 'stone', det=2, bevel=0.03)                # arcaded base
    for x in (-2.6, -1.3, 0.0, 1.3, 2.6):
        m.box((x, 1.2, 2.11), (0.8, 1.4, 0.06), 'darkwood', det=1 if x == 0 else 0)
        m.cyl((x, 1.9, 2.12), 0.4, 0.4, 0.06, 'darkwood', 10, axis='z', det=0)
    m.box((0, 0.4 + 2.2 + 1.3, -0.4), (W, 2.6, D), 'cream', det=2, bevel=0.03)
    for x in (-2.6, -1.3, 1.3, 2.6): m.window((x, 3.9, 2.11), 0, 0.6, 1.3, 'white', det=1)
    for s in (-1, 1):
        for z in (-2.0, -0.4, 1.2): m.window((s * (W / 2 + 0.01), 3.9, z), s * pi / 2, 0.6, 1.3, 'white', det=0)
    columns(m, (-1.4, -0.47, 0.47, 1.4), 2.45, 2.6, 2.7, r=0.18)
    m.box((0, 5.4, 2.4), (3.6, 0.3, 0.8), 'white', det=1)
    pediment(m, 0, 5.55, 2.4, 3.8, 0.9, 1.0)
    m.box((0, 5.5, -0.4), (W + 0.2, 0.3, D + 0.2), 'white', det=1)                     # cornice
    m.hip_roof((0, 5.65, -0.4), W - 0.2, D - 0.2, 1.1, 'slate')
    for x in [(-W / 2 + 0.3) + i * 0.4 for i in range(int(W / 0.4))]: m.box((x, 5.85, D / 2 - 0.4), (0.08, 0.35, 0.08), 'white', det=0)  # balustrade
    # octagonal cupola
    m.cyl((0, 7.3, -0.4), 0.9, 0.9, 1.3, 'white', 8, det=2)
    for k in range(4): m.window((math.sin(k * pi / 2) * 0.91, 7.35, -0.4 + math.cos(k * pi / 2) * 0.91), k * pi / 2, 0.36, 0.7, 'cream', det=0 if k else 1, sill=False)
    m.cyl((0, 8.05, -0.4), 1.0, 1.0, 0.16, 'cream', 8, det=1)
    m.cone((0, 8.7, -0.4), 0.85, 1.2, 'copper', 8, det=2)
    m.rod((0, 9.2, -0.4), (0, 9.9, -0.4), 0.04, 'gold', 5, det=1)
    m.cyl((0, 9.95, -0.4), 0.12, 0.12, 0.12, 'moon', 8, det=1)
    steps(m, 0, 2.1, 3.2, n=3, rise=0.13, run=0.28)
    for k, (dx, dz) in enumerate(((0, 0), (0.75, 0.1), (0.35, 0.05))): m.box((-3.4 + dx, 0.75 if k < 2 else 1.35, 3.0 + dz), (0.7, 0.6, 0.8), 'canvas', det=0)
    m.flag(3.6, 0.4, 3.0, 3.6, det=1)


# ----------------------------------------------------------------------------------------------- North Carolina
@building('monument_NC')
def hatteras_light(m):
    # Cape Hatteras Light: a very tall brick lighthouse painted in its black and white spiral bands, a granite base, an
    # iron gallery and a lantern with a moonglass lens, the keepers' double house beside it with a picket fence.
    plinth(m, 9.0, 8.0, 0.35, 'stone')
    m.cyl((-1.4, 0.9, -1.0), 1.55, 1.5, 1.2, 'stone', 8, det=2)                     # octagonal granite base
    H, r0, r1, n = 11.0, 1.15, 0.78, 22
    for i in range(n):
        y0 = 1.5 + i * H / n; t0, t1 = i / n, (i + 1) / n
        ra, rb = r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1
        m.cyl((-1.4, y0 + H / n / 2, -1.0), ra, rb, H / n, 'white', 14, det=2 if i % 4 == 0 else 1, caps=False)
    # the spiral: dark bands wound twice round the tower (short tilted slabs)
    for i in range(40):
        t = i / 40; y = 1.6 + t * H * 0.96; a = t * 4 * pi; rr = r0 + (r1 - r0) * t + 0.01
        for off in (0, pi):
            m.box((-1.4 + math.cos(a + off) * rr, y, -1.0 + math.sin(a + off) * rr), (0.7, 0.55, 0.05), 'black', det=1 if i % 3 == 0 else 0,
                  rot=(0.0, -(a + off) - pi / 2, 0.55))
    yt = 1.5 + H
    m.cyl((-1.4, yt + 0.1, -1.0), 1.15, 1.15, 0.16, 'iron', 12, det=1)
    for k in range(12):
        a = k / 12 * 2 * pi
        m.rod((-1.4 + math.cos(a) * 1.1, yt + 0.15, -1.0 + math.sin(a) * 1.1), (-1.4 + math.cos(a) * 1.1, yt + 0.7, -1.0 + math.sin(a) * 1.1), 0.025, 'iron', 4, det=0)
    m.cyl((-1.4, yt + 0.75, -1.0), 0.62, 0.62, 1.1, 'moon', 10, det=1)
    m.cone((-1.4, yt + 1.6, -1.0), 0.75, 0.6, 'black', 10, det=1)
    m.cyl((-1.4, yt + 2.0, -1.0), 0.1, 0.1, 0.2, 'brass', 6, det=0)
    # keepers' house
    m.box((2.4, 0.35 + 1.2, 1.2), (3.2, 2.4, 2.6), 'white', det=2)
    m.gable_roof((2.4, 2.75, 1.2), 3.5, 2.9, 1.0, 'shingle', rows=3, ends=(1.3, 3.2), endmat='white')
    m.chimney(2.4, 2.75, 1.2, 1.0)
    for x in (1.6, 3.2): m.window((x, 1.5, 2.51), 0, 0.45, 0.7, 'darkwood', shutters='paint_green', det=1)
    m.door((2.4, 0.35, 2.51), 0, 0.7, 1.4, 'paint_green', 'white')
    for x in [-4.0 + i * 0.5 for i in range(17)]: m.box((x, 0.65, 3.7), (0.08, 0.6, 0.06), 'white', det=0)
    m.box((0, 0.85, 3.7), (8.2, 0.06, 0.05), 'white', det=0)


# ----------------------------------------------------------------------------------------------- Tennessee
@building('monument_TN')
def tennessee_capitol(m):
    # The Tennessee State Capitol: a Greek Revival limestone temple on a hill, Ionic porticos with pediments front and
    # back, and a tall square tower rising from the roof crowned with a round cupola of columns.
    plinth(m, 10.4, 8.6, 0.6, 'stone')
    W, D = 6.0, 7.0
    m.box((0, 0.6 + 2.0, 0), (W, 4.0, D), 'stone', det=2, bevel=0.03, jit=m.tone(0.05))
    m.box((0, 4.75, 0), (W + 0.3, 0.3, D + 0.3), 'cream', det=1)
    m.gable_roof((0, 4.9, 0), D + 0.3, W + 0.3, 1.0, 'tin', rows=3, ry=pi / 2, ends=(W / 2, D), endmat='stone')
    for s in (-1, 1):
        z = s * (D / 2 + 0.9)
        m.box((0, 0.7, z), (W - 0.4, 0.2, 1.8), 'stone', det=1)
        columns(m, (-2.2, -1.32, -0.44, 0.44, 1.32, 2.2), z + s * 0.5, 0.8, 3.8, r=0.2, mat='stone')
        m.box((0, 4.75, z), (W - 0.2, 0.32, 1.9), 'cream', det=1)
        pediment(m, 0, 4.9, z, W - 0.2, 1.9, 1.05, 'stone')
        m.door((0, 0.8, s * (D / 2 + 0.01)), 0 if s > 0 else pi, 1.0, 2.2, 'darkwood', 'cream', det=1 if s > 0 else 0)
    for s in (-1, 1):
        for z in (-2.2, -0.7, 0.8, 2.2):
            m.window((s * (W / 2 + 0.01), 2.0, z), s * pi / 2, 0.5, 1.1, 'cream', det=1 if z == 0.8 else 0)
            m.window((s * (W / 2 + 0.01), 3.7, z), s * pi / 2, 0.45, 0.8, 'cream', det=0)
    # the tower and the cupola of columns
    m.box((0, 6.7, 0), (2.0, 2.4, 2.0), 'stone', det=2)
    m.box((0, 7.95, 0), (2.3, 0.2, 2.3), 'cream', det=1)
    for k in range(8):
        a = k / 8 * 2 * pi
        m.cyl((math.cos(a) * 0.85, 8.85, math.sin(a) * 0.85), 0.1, 0.09, 1.6, 'stone', 8, det=1 if k % 2 == 0 else 0)
    m.cyl((0, 8.85, 0), 0.6, 0.6, 1.6, 'moon', 8, det=1)
    m.cyl((0, 9.75, 0), 1.05, 1.05, 0.2, 'cream', 12, det=1)
    dome(m, (0, 9.85, 0), 0.95, 0.75, 'stone', bands=3, seg=12)
    m.cyl((0, 10.75, 0), 0.08, 0.06, 0.4, 'gold', 6, det=0)
    steps(m, 0, D / 2 + 1.8, 4.0, n=3, rise=0.15, run=0.3)
    m.flag(3.6, 0.6, 3.4, 3.0, det=1)


# ----------------------------------------------------------------------------------------------- Virginia
@building('monument_VA')
def rotunda(m):
    # The Rotunda of the Old Dominion: a red-brick drum under a white dome with an oculus glowing moonglass, a portico
    # of six white columns with a pediment, and low colonnaded wings either side, steps down to a lawn.
    plinth(m, 11.0, 8.4, 0.45, 'stone')
    cz = -0.8
    m.cyl((0, 0.45 + 2.2, cz), 2.9, 2.9, 4.4, 'brick', 20, det=2)
    m.cyl((0, 4.75, cz), 3.05, 3.05, 0.3, 'white', 20, det=1)
    for k in range(10):
        a = (k + 0.5) / 10 * 2 * pi
        if math.sin(a) > 0.6: continue
        m.window((math.cos(a) * 2.91, 2.0, cz + math.sin(a) * 2.91), math.atan2(math.cos(a), math.sin(a)), 0.5, 1.0, 'white', det=1 if k % 3 == 0 else 0)
        m.window((math.cos(a) * 2.91, 3.7, cz + math.sin(a) * 2.91), math.atan2(math.cos(a), math.sin(a)), 0.45, 0.6, 'white', det=0)
    dome(m, (0, 4.9, cz), 2.95, 2.2, 'white', bands=5, seg=20)
    m.cyl((0, 7.1, cz), 0.5, 0.5, 0.12, 'moon', 12, det=1)
    # portico
    zf = cz + 2.9
    m.box((0, 0.6, zf + 0.9), (5.0, 0.3, 2.0), 'stone', det=1)
    columns(m, (-2.0, -1.2, -0.4, 0.4, 1.2, 2.0), zf + 1.6, 0.75, 3.6, r=0.2)
    m.box((0, 4.5, zf + 0.9), (5.0, 0.35, 2.0), 'white', det=1)
    pediment(m, 0, 4.67, zf + 0.9, 5.0, 2.0, 1.1)
    m.door((0, 0.75, zf - 0.05), 0, 1.0, 2.2, 'darkwood', 'white')
    steps(m, 0, zf + 1.9, 4.6, n=3, rise=0.14, run=0.3)
    # wings with colonnades
    for s in (-1, 1):
        wx = s * 4.3
        m.box((wx, 0.45 + 1.2, cz + 0.6), (2.2, 2.4, 3.0), 'brick', det=2)
        m.box((wx, 2.9, cz + 0.6), (2.4, 0.2, 3.2), 'white', det=1)
        m.hip_roof((wx, 3.0, cz + 0.6), 2.4, 3.2, 0.6, 'tin')
        columns(m, (wx - 0.7, wx, wx + 0.7), cz + 2.4, 0.45, 2.4, r=0.13, det=0)
        m.box((wx, 2.9, cz + 2.4), (2.2, 0.15, 0.4), 'white', det=0)
        m.window((wx, 1.6, cz + 2.11), 0, 0.45, 0.9, 'white', det=0)
    m.flag(5.0, 0.45, 3.4, 3.0, det=1)


# ----------------------------------------------------------------------------------------------- Louisiana
@building('monument_LA')
def st_louis_cathedral(m):
    # St. Louis Cathedral: a white stucco front of three spires, the tall middle one over a clock, slate cones on hexagonal
    # towers, arched doors and round windows; a little square with an iron fence and gas lamps before it.
    plinth(m, 9.0, 8.6, 0.35, 'stone')
    W = 6.4
    m.box((0, 0.35 + 2.6, -1.2), (W, 5.2, 4.4), 'white', det=2, bevel=0.03)
    m.gable_roof((0, 5.55, -1.6), 4.8, W - 0.4, 1.3, 'slate', rows=4, ry=pi / 2, ends=(W / 2 - 0.2, 4.8), endmat='white')
    zf = 1.0
    m.box((0, 0.35 + 2.9, zf), (W + 0.2, 5.8, 0.4), 'white', det=2)                  # facade
    for x in (-2.0, 0.0, 2.0):
        m.door((x, 0.35, zf + 0.21), 0, 0.9 if x else 1.2, 1.9 if x else 2.4, 'darkwood', 'cream')
        m.cyl((x, 0.35 + (1.9 if x else 2.4), zf + 0.22), 0.45 if x else 0.6, 0.45 if x else 0.6, 0.06, 'cream', 10, axis='z', det=0)
    for x in (-1.4, 1.4): m.window((x, 3.6, zf + 0.21), 0, 0.5, 0.9, 'cream', det=1)
    m.box((0, 6.25, zf), (W + 0.3, 0.2, 0.5), 'cream', det=1)
    # side towers: hexagonal belfries with slate cones
    for s in (-1, 1):
        tx = s * (W / 2 - 0.3)
        m.box((tx, 0.35 + 3.4, zf - 0.1), (1.2, 6.8, 1.2), 'white', det=2)
        m.cyl((tx, 7.9, zf - 0.1), 0.62, 0.62, 1.4, 'white', 6, det=2)
        m.window((tx, 7.9, zf + 0.52), 0, 0.3, 0.8, 'black', det=0, sill=False)
        m.cone((tx, 9.4, zf - 0.1), 0.7, 1.6, 'slate', 6, det=2)
        m.rod((tx, 10.2, zf - 0.1), (tx, 10.7, zf - 0.1), 0.03, 'gold', 4, det=0)
    # the middle spire over the clock
    m.box((0, 7.4, zf - 0.1), (1.6, 2.2, 1.6), 'white', det=2)
    m.cyl((0, 7.4, zf + 0.72), 0.5, 0.5, 0.06, 'white', 14, axis='z', det=1)
    m.cyl((0, 7.4, zf + 0.75), 0.42, 0.42, 0.04, 'moon', 14, axis='z', det=1)
    m.box((0, 7.4, zf + 0.78), (0.04, 0.36, 0.02), 'black', det=0)
    m.cyl((0, 9.0, zf - 0.1), 0.72, 0.72, 1.1, 'white', 6, det=2)
    m.cone((0, 11.0, zf - 0.1), 0.82, 3.0, 'slate', 6, det=2)
    m.rod((0, 12.4, zf - 0.1), (0, 13.2, zf - 0.1), 0.04, 'gold', 4, det=1)
    m.box((0, 12.95, zf - 0.1), (0.4, 0.05, 0.05), 'gold', det=0)
    # the square: iron fence and lamps
    for x in [-4.2 + i * 0.4 for i in range(22)]: m.rod((x, 0.35, 3.8), (x, 1.0, 3.8), 0.02, 'iron', 4, det=0)
    m.box((0, 0.95, 3.8), (8.6, 0.05, 0.05), 'iron', det=0)
    for x in (-3.0, 3.0): m.lantern(x, 2.2, 3.0)


# ----------------------------------------------------------------------------------------------- Arkansas
@building('monument_AR')
def hot_springs(m):
    # The Hot Springs bathhouses: a row of three bathhouses (stucco and brick, one with a dome and a stained-glass
    # skylight), a long arcaded promenade before them, and the steaming spring pool glowing moonglass blue.
    plinth(m, 11.0, 8.6, 0.35, 'stone')
    for i, (x, mat, roof) in enumerate(((-3.6, 'cream', 'tin'), (0.0, 'white', 'dome'), (3.6, 'brick', 'tin'))):
        h = 3.0 if i != 1 else 3.4
        m.box((x, 0.35 + h / 2, -1.6), (3.3, h, 3.6), mat, det=2, bevel=0.03)
        m.box((x, 0.35 + h + 0.1, -1.6), (3.5, 0.2, 3.8), 'cream' if mat != 'cream' else 'white', det=1)
        for wx in (-0.9, 0.0, 0.9): m.window((x + wx, 1.4, 0.21), 0, 0.5, 1.1, 'cream', det=1 if wx == 0 else 0)
        for wx in (-0.9, 0.9): m.window((x + wx, 2.7, 0.21), 0, 0.45, 0.7, 'cream', det=0)
        if roof == 'dome':
            m.cyl((x, 0.35 + h + 0.4, -1.6), 1.3, 1.3, 0.6, 'white', 12, det=1)
            dome(m, (x, 0.35 + h + 0.7, -1.6), 1.25, 1.1, 'copper', bands=4, seg=12)
            m.cyl((x, 0.35 + h + 1.85, -1.6), 0.3, 0.2, 0.3, 'moon', 8, det=1)
        else:
            m.hip_roof((x, 0.35 + h + 0.2, -1.6), 3.4, 3.7, 0.9, 'tin')
    # arcaded promenade
    m.box((0, 0.5, 1.0), (10.6, 0.3, 1.4), 'stone', det=1)
    for x in [-5.0 + i * 1.0 for i in range(11)]:
        m.box((x, 1.4, 1.6), (0.22, 1.6, 0.22), 'cream', det=1 if i % 2 else 0)
    m.box((0, 2.3, 1.2), (10.6, 0.2, 1.2), 'tin', det=1)
    # the spring pool and its steam glow
    m.cyl((0, 0.45, 3.2), 1.9, 1.9, 0.2, 'stone', 16, det=2)
    m.cyl((0, 0.56, 3.2), 1.7, 1.7, 0.04, 'moon', 16, det=1)
    for k in range(6):
        a = k / 6 * 2 * pi
        m.box((math.cos(a) * 1.2, 0.85 + k * 0.08, 3.2 + math.sin(a) * 1.2), (0.4, 0.4, 0.4), 'white', det=0, rot=(a, a, 0))
    for x in (-3.8, 3.8): m.lantern(x, 2.0, 3.6)
    m.flag(-5.0, 0.35, 3.8, 3.0, det=1)


# ----------------------------------------------------------------------------------------------- Texas
@building('monument_TX')
def alamo(m):
    # The Alamo: the limestone mission church with its curved parapet ("the hump") over a carved door between pairs of
    # pilasters and niches, the long barrack wall to one side, a cannon on a ramp and a live oak in the yard.
    plinth(m, 11.0, 8.4, 0.3, 'fieldstone')
    W = 5.4
    m.box((-1.2, 0.3 + 2.0, -1.2), (W, 4.0, 5.0), 'stone', det=2, bevel=0.04, jit=m.tone(0.08))
    zf = -1.2 + 2.5
    m.box((-1.2, 0.3 + 2.1, zf + 0.1), (W + 0.2, 4.2, 0.3), 'stone', det=2)
    # the hump: a curved parapet
    pts = [(-W / 2 - 0.1, 0)]
    for i in range(9):
        t = i / 8; x = -1.5 + 3.0 * t; pts.append((x, 0.9 * math.sin(t * pi) ** 0.8 + 0.35))
    pts.append((W / 2 + 0.1, 0))
    m.prism(pts, 0.3, (-1.2, 4.5, zf + 0.1), 'stone', det=2)
    m.door((-1.2, 0.3, zf + 0.26), 0, 1.2, 2.2, 'darkwood', 'stone')
    m.cyl((-1.2, 2.5, zf + 0.27), 0.6, 0.6, 0.06, 'stone', 10, axis='z', det=0)
    for s in (-1, 1):
        for dx in (0.95, 1.55): m.box((-1.2 + s * dx, 0.3 + 1.9, zf + 0.32), (0.22, 3.4, 0.12), 'cream', det=1 if dx < 1 else 0)
        m.box((-1.2 + s * 1.25, 1.6, zf + 0.27), (0.35, 0.8, 0.04), 'black', det=0)            # niches
        m.box((-1.2 + s * 1.25, 3.2, zf + 0.27), (0.35, 0.7, 0.04), 'black', det=0)
    m.window((-1.2, 3.4, zf + 0.26), 0, 0.5, 0.6, 'stone', det=1, sill=False)
    m.box((-1.2, 3.4, zf + 0.29), (0.3, 0.35, 0.02), 'moon', det=0)
    # the long barrack
    m.box((3.6, 0.3 + 1.3, -1.6), (3.6, 2.6, 2.8), 'stone', det=2, jit=m.tone(0.08))
    m.box((3.6, 2.95, -1.6), (3.8, 0.12, 3.0), 'oldwood', det=1)
    for x in (2.6, 3.6, 4.6): m.window((x, 1.4, -0.19), 0, 0.4, 0.7, 'darkwood', det=1 if x == 3.6 else 0, sill=False)
    m.door((2.0, 0.3, -0.19), 0, 0.8, 1.6, 'darkwood', 'stone', det=0)
    # a cannon on its ramp and the live oak
    m.box((3.0, 0.55, 2.3), (1.8, 0.5, 1.4), 'earth', det=1, top=(0.6, 1))
    m.cyl((3.0, 1.05, 2.3), 0.16, 0.12, 1.5, 'iron', 8, axis='x', det=1)
    for s in (-1, 1): m.cyl((2.9, 0.95, 2.3 + s * 0.32), 0.3, 0.3, 0.08, 'wood', 10, axis='z', det=0)
    m.cyl((-4.6, 1.2, 2.6), 0.22, 0.32, 1.8, 'darkwood', 8, det=1)
    for (dx, dy, dz, r) in ((0, 2.6, 0, 1.4), (0.8, 2.3, 0.4, 1.0), (-0.8, 2.4, -0.3, 1.1)):
        m.cyl((-4.6 + dx, dy, 2.6 + dz), r, r * 0.8, 1.0, 'sod', 8, det=1 if r > 1.2 else 0)
    m.flag(-4.8, 0.3, -2.2, 3.4, det=1)
