# Ashes to Ashes: Dead Reckoning - 2.8 military and management buildings, each with an interior that matters in a fight.
# Game coords: x right, y up, +z front (door, gate or the way the guns point). Windows built with m.window() become
# window posts automatically (tools/pack_interiors.mjs); loopholes, embrasures, platforms, cellars and cots are placed
# by hand with m.post(). Post kinds and what they are worth: src/garrison.js.
import math
from math import pi
from buildings import building, porch
from works import face, stone

S2 = math.sqrt(0.5)

def wall_tent(m, x, z, w, d, h_wall=1.1, h_ridge=2.3, ry=0.0, mat='canvas', det=2, open_front=False):
    """army wall tent: short canvas walls, a ridge roof, a fly pole at each end; ridge along local z (front to back)"""
    from mathutils import Matrix, Vector
    R = Matrix.Rotation(ry, 3, 'Y'); C = Vector((x, 0, z))
    def P(px, py, pz): return R @ Vector((px, py, pz)) + C
    for s in (-1, 1):
        m.box(P(s * w / 2, h_wall / 2, 0), (0.05, h_wall, d), mat, det=det, rot=(0, ry, 0))
    m.box(P(0, h_wall / 2, -d / 2), (w, h_wall, 0.05), mat, det=det, rot=(0, ry, 0))
    if not open_front: m.box(P(0, h_wall / 2, d / 2), (w, h_wall, 0.05), mat, det=det, rot=(0, ry, 0))
    m.prism([(-w / 2 - 0.08, h_wall - 0.05), (w / 2 + 0.08, h_wall - 0.05), (0, h_ridge)], d + 0.2, P(0, 0, 0), mat, ry=ry, det=det, jit=m.tone(0.04))
    for s in (-1, 1):
        m.rod(P(0, 0, s * (d / 2 + 0.05)), P(0, h_ridge + 0.25, s * (d / 2 + 0.05)), 0.04, 'darkwood', 5, det=1)
        for t in (-1, 1):   # guy ropes from the eaves to stakes
            a = P(t * (w / 2 + 0.08), h_wall, s * d * 0.3); b = P(t * (w / 2 + 0.7), 0.05, s * d * 0.3)
            m.rod(a, b, 0.012, 'rope', 3, det=0)
    return P

def wagon(m, x, z, ry=0.0, cover=True, det=0):
    from mathutils import Matrix, Vector
    R = Matrix.Rotation(ry, 3, 'Y'); C = Vector((x, 0, z))
    def P(px, py, pz): return R @ Vector((px, py, pz)) + C
    m.box(P(0, 0.95, 0), (1.2, 0.45, 2.6), 'plank', det=max(1, det), rot=(0, ry, 0))
    for sx in (-1, 1):
        for sz, r in ((-0.85, 0.55), (0.85, 0.45)):
            m.cyl(P(sx * 0.68, r, sz), r, r, 0.08, 'darkwood', 10, axis='x', det=det, rot=(0, ry, 0))
            m.cyl(P(sx * 0.68, r, sz), 0.08, 0.08, 0.14, 'iron', 6, axis='x', det=0, rot=(0, ry, 0))
    if cover:
        for i in range(3):
            m.box(P(0, 1.65, -0.9 + i * 0.9), (1.3, 1.1, 0.75), 'canvas', det=max(1, det) if i == 1 else det, top=(0.55, 1), rot=(0, ry, 0))
    m.beam(P(0, 0.75, 1.3), P(0, 0.35, 2.6), 0.08, 'darkwood', det=det)

def sacks(m, x, y, z, n=4, det=0):
    for i in range(n):
        m.box((x + (i % 2) * 0.42 - 0.2, y + 0.16 + (i // 2) * 0.26, z + m.rng.uniform(-0.05, 0.05)), (0.4, 0.3, 0.62), 'canvas', det=det,
              rot=(0, m.rng.uniform(-0.25, 0.25), 0), bevel=0.06, jit=m.tone(0.08))

def cot(m, x, z, ry=0.0):
    from mathutils import Matrix, Vector
    R = Matrix.Rotation(ry, 3, 'Y'); C = Vector((x, 0, z))
    def P(px, py, pz): return R @ Vector((px, py, pz)) + C
    m.box(P(0, 0.42, 0), (0.62, 0.06, 1.75), 'canvas', det=0, rot=(0, ry, 0))
    m.box(P(0, 0.48, 0.25), (0.6, 0.06, 1.1), 'paper', det=0, rot=(0, ry, 0))
    for sx in (-1, 1):
        for sz in (-1, 1): m.box(P(sx * 0.27, 0.2, sz * 0.8), (0.04, 0.42, 0.04), 'darkwood', det=0, rot=(0, ry, 0))

# =====================================================================================  BRIGADE HEADQUARTERS
@building('hq')
def hq(m):
    # A brick farmhouse taken over as brigade headquarters: two storeys (16 windows), a staff porch, a cellar where the
    # staff and the wounded shelter, the brigade colours on a tall staff and a telegraph pole by the door.
    m.stone_footing(6.0, 4.4, h=0.42)
    W, D, F1, F2, EAVE = 5.8, 4.2, 0.42, 2.62, 4.82
    m.box((0, (F1 + EAVE) / 2, 0), (W, EAVE - F1, D), 'brick', det=2, bevel=0.03)
    m.box((0, F2, 0), (W + 0.06, 0.12, D + 0.06), 'darkbrick', det=1)             # floor band
    m.box((0, EAVE - 0.08, 0), (W + 0.14, 0.16, D + 0.14), 'cream', det=1)        # cornice
    for sx in (-1, 1):
        for sz in (-1, 1): m.box((sx * (W / 2 - 0.05), (F1 + EAVE) / 2, sz * (D / 2 - 0.05)), (0.16, EAVE - F1, 0.16), 'darkbrick', det=0)
    m.gable_roof((0, EAVE, 0), W + 0.5, D + 0.7, 1.55, 'slate', rows=5, ends=(D / 2, W), endmat='brick')
    m.chimney(-W / 2 + 0.5, EAVE - 0.2, 0, 2.0, 'brick', 0.5); m.chimney(W / 2 - 0.5, EAVE - 0.2, 0, 2.0, 'brick', 0.5)
    zf, zb, xs = D / 2 + 0.01, -D / 2 - 0.01, W / 2 + 0.01
    for x in (-1.8, 1.8): m.window((x, 1.75, zf), 0, 0.55, 0.85, 'cream', shutters='paint_green')
    for x in (-1.8, 0.0, 1.8): m.window((x, 3.75, zf), 0, 0.55, 0.8, 'cream', shutters='paint_green', det=1 if x == 0 else 0)
    for x in (-1.8, 1.8): m.window((x, 1.75, zb), pi, 0.55, 0.85, 'cream', det=0)
    for x in (-1.8, 0.0, 1.8): m.window((x, 3.75, zb), pi, 0.55, 0.8, 'cream', det=0)
    for s in (-1, 1):
        m.window((s * xs, 1.75, 0.0), s * pi / 2, 0.55, 0.85, 'cream', det=0)
        for z in (-0.95, 0.95): m.window((s * xs, 3.75, z), s * pi / 2, 0.55, 0.8, 'cream', det=0)
    m.door((0, F1, zf), 0, 1.0, 1.95, 'darkwood', 'cream')
    porch(m, 4.2, 1.35, zf, F1, posts=4, roofmat='tin', postmat='white', h=1.95)
    # staff table on the porch: a map, a lamp and a field desk
    m.box((-1.2, F1 + 0.78, zf + 0.6), (1.1, 0.05, 0.6), 'plank', det=0)
    m.box((-1.2, F1 + 0.82, zf + 0.6), (0.8, 0.01, 0.45), 'paper', det=0)
    for sx in (-1, 1): m.box((-1.2 + sx * 0.48, F1 + 0.38, zf + 0.6), (0.05, 0.76, 0.5), 'darkwood', det=0)
    m.lantern(-0.95, F1 + 0.92, zf + 0.7)
    m.box((1.35, F1 + 0.45, zf + 0.55), (0.6, 0.6, 0.45), 'darkwood', det=0)
    # sandbag horseshoe at the foot of the steps, a sentry box
    for k in range(7):
        a = -1.2 + k * 0.4
        m.box((1.9 + math.sin(a) * 0.95, 0.15 + (k % 2) * 0.0, zf + 2.2 + math.cos(a) * 0.65), (0.5, 0.25, 0.3), 'sandbag', det=0 if k % 2 else 1, rot=(0, a, 0), bevel=0.04)
    for k in range(5):
        a = -0.8 + k * 0.4
        m.box((1.9 + math.sin(a) * 0.95, 0.4, zf + 2.2 + math.cos(a) * 0.65), (0.5, 0.25, 0.3), 'sandbag', det=0, rot=(0, a, 0), bevel=0.04)
    for i, (x, z) in enumerate(((-2.6, zf + 0.4), (-2.6, zf + 1.4))):
        m.box((x, 0.45, z), (0.5, 0.9, 0.04), 'oldwood', det=0, rot=(0, 0.05 * i, 0))
    # the brigade colours on a tall staff and a telegraph pole with its wire running off the edge of the yard
    m.flag(2.55, 0, zf + 1.6, 6.6, det=2, size=(1.5, 0.95))
    m.rod((-2.55, 0, -D / 2 - 0.6), (-2.55, 5.6, -D / 2 - 0.6), 0.09, 'oldwood', 6, det=1)
    m.box((-2.55, 5.25, -D / 2 - 0.6), (1.2, 0.09, 0.09), 'oldwood', det=1)
    for x in (-3.0, -2.1): m.cyl((x, 5.36, -D / 2 - 0.6), 0.05, 0.05, 0.12, 'glass', 6, det=0)
    m.rod((-3.0, 5.36, -D / 2 - 0.6), (-W / 2 + 0.2, 3.8, -D / 2 + 0.02), 0.012, 'black', 3, det=0)
    m.rod((-2.1, 5.36, -D / 2 - 0.6), (-1.6, 4.4, -D / 2 - 1.9), 0.012, 'black', 3, det=0)
    # cellar: a slanted bulkhead door on the back wall; the staff and the hurt wait it out down there
    m.box((1.6, 0.42, zb - 0.55), (1.3, 0.12, 1.1), 'darkwood', det=1, rot=(0.42, 0, 0))
    m.box((1.6, 0.2, zb - 0.55), (1.45, 0.4, 1.15), 'fieldstone', det=1)
    for x in (-1.5, -0.5, 0.5, 1.5): m.post(x, 0.05, -0.8, 0, 1, 'shelter', sec=2)
    m.post(-1.0, 0.05, 0.6, 0, 1, 'shelter', sec=2); m.post(1.0, 0.05, 0.6, 0, 1, 'shelter', sec=2)
    # dressing: crates of dispatches, a hitching rail and a water trough
    m.crate(2.4, 0, -1.4, 0.5, 0.3); m.crate(2.55, 0.5, -1.35, 0.4, 0.8)
    m.box((-1.0, 0.85, zf + 2.6), (2.2, 0.08, 0.08), 'oldwood', det=0)
    for x in (-2.0, 0.0): m.box((x, 0.45, zf + 2.6), (0.1, 0.9, 0.1), 'oldwood', det=0)
    m.box((-1.0, 0.25, zf + 2.95), (1.6, 0.5, 0.45), 'plank', det=0)

# =====================================================================================  QUARTERMASTER'S DEPOT
@building('depot')
def depot(m):
    # Quartermaster's depot: a long board-and-batten storehouse on a raised loading dock, big sliding doors, stacks of
    # crates, barrels and sacks, cordwood and a supply wagon. Takes in every kind of goods; squads that rest here are
    # brought back up to strength (the logistics are left to the quartermaster).
    W, D, FL, H = 7.0, 3.6, 0.9, 2.9
    zc = -0.5
    for x in (-3.2, -1.6, 0.0, 1.6, 3.2):
        for z in (zc - 1.6, zc + 1.6): m.box((x, FL / 2 - 0.1, z), (0.3, FL + 0.2, 0.3), 'fieldstone', det=1)
    m.box((0, FL + H / 2, zc), (W, H, D), 'oldwood', det=2)
    m.box((0, FL - 0.06, zc), (W + 0.1, 0.14, D + 0.1), 'darkwood', det=1)
    m.battens((0, FL + H / 2, zc + D / 2 + 0.01), W, H, 0, 0.55, 'darkwood')
    m.battens((0, FL + H / 2, zc - D / 2 - 0.01), W, H, pi, 0.55, 'darkwood')
    for s in (-1, 1): m.battens((s * (W / 2 + 0.01), FL + H / 2, zc), D, H, s * pi / 2, 0.55, 'darkwood')
    m.gable_roof((0, FL + H, zc), W + 0.6, D + 0.9, 1.15, 'tin', rows=0, ends=(D / 2, W), endmat='oldwood', ridge='rust')
    # loading dock along the front
    zf = zc + D / 2
    m.box((0, FL / 2, zf + 0.75), (W + 0.4, FL, 1.5), 'plank', det=2)
    for i in range(3): m.box((-W / 2 - 0.45, 0.15 + i * 0.3, zf + 0.75 - i * 0.0), (0.5, 0.3 * (3 - i), 1.0), 'plank', det=0 if i else 1)
    for x in (-1.7, 1.7):   # sliding doors, one half open
        m.box((x, FL + 1.15, zf + 0.02), (1.6, 2.3, 0.06), 'black', det=2)
        m.box((x + (0.9 if x > 0 else -0.5), FL + 1.15, zf + 0.09), (1.1, 2.3, 0.07), 'paint_red', det=1)
        m.box((x, FL + 2.38, zf + 0.12), (2.6, 0.08, 0.08), 'iron', det=0)
    m.box((0, FL + H - 0.35, zf + 0.04), (2.4, 0.5, 0.05), 'team', det=1)          # Q.M. board in the banner colour
    # windows: three high in the front, four along the back, one at each end; the end ones look down the flanks
    for x in (-2.9, 0.0, 2.9): m.window((x, FL + 2.0, zf + 0.02), 0, 0.5, 0.55, 'oldwood', det=0 if x else 1)
    for x in (-2.6, -0.9, 0.9, 2.6): m.window((x, FL + 1.5, zc - D / 2 - 0.02), pi, 0.5, 0.6, 'oldwood', det=0)
    for s in (-1, 1): m.window((s * (W / 2 + 0.02), FL + 1.5, zc), s * pi / 2, 0.5, 0.6, 'oldwood', det=0)
    m.door((W / 2 + 0.02, FL, zc + 1.0), pi / 2, 0.8, 1.8, 'darkwood', 'darkwood', det=0)
    # stores on the dock and in the yard
    for i in range(3): m.crate(-3.0 + i * 0.62, FL, zf + 0.9, 0.55, 0.1 * i)
    m.crate(-2.7, FL + 0.55, zf + 0.85, 0.5, 0.4)
    for i in range(4): m.barrel(0.4 + i * 0.6, FL, zf + 1.05, 0.8, mat='wood' if i % 2 else 'darkwood')
    sacks(m, 2.95, FL, zf + 0.95, 4, det=0)
    for k in range(3):   # cordwood stacked against the west end
        m.box((-W / 2 - 0.65, 0.3 + k * 0.42, zc - 0.6), (0.9, 0.42, 1.9), 'wood', det=1 if k == 0 else 0, jit=m.tone(0.08))
    wagon(m, 1.9, zf + 2.25, ry=pi / 2 + 0.06, det=1)
    for i in range(2): m.barrel(-1.5 + i * 0.7, 0, zf + 2.6, 0.75)
    sacks(m, -2.6, 0, zf + 2.4, 4, det=1)

# =====================================================================================  FIELD HOSPITAL
@building('hospital')
def hospital(m):
    # Field hospital: two long ward tents with a fly between them over the surgeon's table, cots in the shade, water and
    # the yellow hospital flag. Nobody fires from here: men carried inside heal quickly, and squads nearby mend.
    for s in (-1, 1):
        wall_tent(m, s * 1.85, -0.3, 2.5, 5.2, 1.15, 2.45, det=2)
        m.box((s * 1.85, 0.06, -0.3), (2.4, 0.06, 5.1), 'plank', det=1)          # board floor
        m.box((s * 1.85, 0.6, 2.32), (0.8, 1.2, 0.04), 'black', det=1)          # tent door, tied back
        for i in range(3):
            for t in (-1, 1): cot(m, s * 1.85 + t * 0.62, -2.0 + i * 1.6)
            for t in (-1, 1): m.post(s * 1.85 + t * 0.62, 0.05, -2.0 + i * 1.6, 0, 1, 'shelter', sec=0 if s < 0 else 1, heal=4.0)
    # the fly: a canvas awning on poles between the tents, with the operating table and a basin under it
    m.box((0, 2.2, 0.8), (1.3, 0.04, 2.6), 'canvas', det=2, rot=(0.0, 0, 0.0))
    for z in (-0.45, 2.05): m.rod((0, 0, z), (0, 2.35, z), 0.04, 'darkwood', 5, det=1)
    m.box((0, 0.82, 1.1), (0.7, 0.06, 1.7), 'plank', det=0); m.box((0, 0.86, 1.1), (0.6, 0.02, 1.5), 'paper', det=0)
    for sz in (-1, 1): m.box((0, 0.4, 1.1 + sz * 0.7), (0.6, 0.8, 0.06), 'darkwood', det=0)
    m.cyl((0.45, 0.85, 2.0), 0.22, 0.18, 0.12, 'tin', 8, det=0)
    m.lantern(0, 2.0, 0.8)
    # cots in the open at the front, water barrels, a stretcher, the hospital flag (yellow, green H)
    for x in (-2.5, -1.2, 1.2, 2.5): cot(m, x, 3.35, pi / 2 + m.rng.uniform(-0.1, 0.1))
    for i in range(2): m.barrel(3.4, 0, 1.0 + i * 0.65, 0.75)
    m.box((-3.4, 0.12, 1.4), (0.55, 0.04, 1.9), 'canvas', det=0)
    for sx in (-1, 1): m.beam((-3.4 + sx * 0.3, 0.12, 0.4), (-3.4 + sx * 0.3, 0.12, 2.4), 0.05, 'wood', det=0)
    m.cyl((3.3, 2.6, -2.9), 0.05, 0.04, 5.2, 'darkwood', 6, det=2)
    m.box((3.75, 4.75, -2.9), (0.95, 0.62, 0.03), 'yellow', det=2)
    for x, w in ((3.52, 0.1), (3.98, 0.1), (3.75, 0.36)): m.box((x, 4.75, -2.88), (w, 0.36 if w < 0.2 else 0.08, 0.03), 'paint_green', det=1)
    m.flag(-3.3, 0, -2.9, 4.2, det=1, size=(0.85, 0.55))

# =====================================================================================  BANK
@building('bank')
def bank(m):
    # Brick bank on a granite plinth: a tall false front with a cornice and the name board, barred ground-floor windows,
    # offices above, and a stone vault behind with an iron door. Men in the vault are as safe as the silver.
    W, D, F1, F2, TOP = 4.8, 4.2, 0.45, 2.55, 4.7
    m.box((0, F1 / 2, 0), (W + 0.3, F1, D + 0.3), 'stone', det=2, bevel=0.04)
    m.box((0, (F1 + TOP) / 2, 0), (W, TOP - F1, D), 'brick', det=2, bevel=0.03)
    m.box((0, F2, 0), (W + 0.06, 0.1, D + 0.06), 'stone', det=1)
    zf = D / 2 + 0.01
    m.box((0, TOP + 0.45, D / 2 - 0.08), (W + 0.2, 0.9, 0.16), 'brick', det=2)    # false front above the roof line
    m.box((0, TOP + 0.95, D / 2 - 0.05), (W + 0.45, 0.16, 0.36), 'cream', det=2)
    m.box((0, TOP + 0.35, zf + 0.02), (3.2, 0.48, 0.06), 'team', det=1)
    m.box((0, TOP + 0.05, 0), (W - 0.2, 0.12, D - 0.2), 'black', det=2)            # tar roof
    for s in (-1, 1): m.box((s * (W / 2 - 0.06), TOP + 0.2, 0), (0.16, 0.4, D), 'brick', det=1)
    m.box((0, TOP + 0.2, -D / 2 + 0.06), (W, 0.4, 0.16), 'brick', det=1)
    for x in (-1.55, 1.55):  # tall barred windows either side of the door
        m.window((x, 1.55, zf), 0, 0.9, 1.35, 'cream', det=1)
        for i in range(4): m.box((x - 0.3 + i * 0.2, 1.55, zf + 0.09), (0.03, 1.35, 0.03), 'iron', det=0)
        m.box((x, 2.35, zf + 0.06), (1.15, 0.2, 0.12), 'stone', det=0)
    for x in (-1.6, 0.0, 1.6): m.window((x, 3.6, zf), 0, 0.6, 0.85, 'cream', det=0)
    for s in (-1, 1):
        m.window((s * (W / 2 + 0.01), 1.6, 0.9), s * pi / 2, 0.55, 0.9, 'cream', shutters='iron', det=0)
        for z in (-1.0, 0.9): m.window((s * (W / 2 + 0.01), 3.6, z), s * pi / 2, 0.55, 0.8, 'cream', det=0)
    for x in (-1.3, 1.3): m.window((x, 3.6, -D / 2 - 0.01), pi, 0.55, 0.8, 'cream', det=0)
    m.door((0, F1, zf), 0, 1.15, 2.0, 'darkwood', 'cream')
    for i in range(3): m.box((0, 0.08 + i * 0.15, zf + 0.75 - i * 0.22), (1.8, 0.16, 0.45), 'stone', det=1 if i else 0)
    m.lantern(0.85, 2.3, zf + 0.12); m.lantern(-0.85, 2.3, zf + 0.12)
    # the vault: a stone block at the back, an iron door with a wheel
    m.box((0, 1.35, -D / 2 - 0.65), (2.6, 2.7, 1.3), 'stone', det=2, bevel=0.04)
    m.box((0, 2.75, -D / 2 - 0.65), (2.8, 0.14, 1.45), 'mortar', det=1)
    m.box((0, 1.2, -D / 2 - 1.31), (1.0, 1.6, 0.05), 'iron', det=1)
    m.cyl((0, 1.25, -D / 2 - 1.36), 0.22, 0.22, 0.05, 'brass', 10, axis='z', det=0)
    for x in (-0.8, 0.8):
        for z in (-0.8, -0.1): m.post(x, 0.05, -D / 2 - 0.65 + z * 0.5, 0, 1, 'shelter', sec=2)
    # hitching rail and a strongbox wagon (the silver comes and goes)
    m.box((0, 0.85, zf + 1.7), (3.6, 0.08, 0.08), 'oldwood', det=0)
    for x in (-1.7, 1.7): m.box((x, 0.45, zf + 1.7), (0.1, 0.9, 0.1), 'oldwood', det=0)
    m.box((-2.2, 0.25, zf + 0.5), (0.5, 0.5, 0.4), 'iron', det=0)

# =====================================================================================  STOCKADE
SK = 4.6   # palisade line (footprint r 5.5)

def blockhouse(m, cx, cz, out):
    # two-storey corner blockhouse: log ground floor, the upper floor turned 45 degrees and overhanging so its loopholes
    # look straight down the palisade (flanking fire along both walls) and out past the corner
    m.box((cx, 1.2, cz), (2.1, 2.4, 2.1), 'wood', det=2)
    for i in range(7):
        y = 0.2 + i * 0.32
        for k in range(4):
            ry, P = face(k); a, b = P(-1.12, 1.06), P(1.12, 1.06)
            m.rod((cx + a[0], y, cz + a[1]), (cx + b[0], y, cz + b[1]), 0.15, 'wood', 6, det=0, jit=m.tone(0.08))
    m.box((cx, 3.25, cz), (2.6, 1.7, 2.6), 'oldwood', det=2, rot=(0, pi / 4, 0))
    m.box((cx, 2.43, cz), (2.75, 0.14, 2.75), 'darkwood', det=1, rot=(0, pi / 4, 0))
    m.hip_roof((cx, 4.1, cz), 3.0, 3.0, 1.0, 'shingle', ry=pi / 4)
    for k in range(4):
        a = pi / 4 + k * pi / 2
        nx, nz = math.sin(a), math.cos(a)
        m.box((cx + nx * 1.32, 3.25, cz + nz * 1.32), (0.34, 0.13, 0.05), 'black', det=1, rot=(0, a, 0))
        m.post(cx + nx * 0.95, 2.5, cz + nz * 0.95, nx, nz, 'loop', sec=1)

@building('stockade')
def stockade(m):
    # Frontier stockade: a square palisade of pointed logs with a firing walkway behind loopholes, two corner blockhouses
    # set on the diagonal so each sweeps two walls, a log storehouse, a well and a single gate.
    m.box((0, 0.03, 0), (2 * SK - 0.4, 0.06, 2 * SK - 0.4), 'soil', det=2)
    for k in range(4):
        ry, P = face(k)
        gate = k == 0
        n = 20
        for i in range(n):
            u = -SK + 0.23 + i * (2 * SK - 0.46) / (n - 1)
            if gate and abs(u) < 0.85: continue
            p = P(u, SK)
            h = 2.9 + m.rng.uniform(-0.12, 0.12)
            m.cyl((p[0], h / 2, p[1]), 0.17, 0.17, h, 'oldwood', 6, det=0, jit=m.tone(0.1))
            m.cone((p[0], h + 0.15, p[1]), 0.17, 0.3, 'oldwood', 4, det=0)
        segs = ((-SK, -0.85), (0.85, SK)) if gate else ((-SK, SK),)
        for (u0, u1) in segs:
            c = P((u0 + u1) / 2, SK); m.box((c[0], 1.45, c[1]), (u1 - u0, 2.9, 0.3), 'oldwood', det=2, rot=(0, ry, 0), mindet=1)
            # walkway behind the wall: men stand on it at 1.1 m and fire through loopholes at 2.0 m
            s0, s1 = max(u0, -SK + 1.6), min(u1, SK - 1.6)
            if s1 > s0:
                c = P((s0 + s1) / 2, SK - 0.55); m.box((c[0], 1.1, c[1]), (s1 - s0, 0.1, 0.75), 'plank', det=1, rot=(0, ry, 0))
                for j in range(int((s1 - s0) / 1.2) + 1):
                    p = P(s0 + 0.1 + j * 1.2, SK - 0.85); m.box((p[0], 0.53, p[1]), (0.12, 1.06, 0.12), 'darkwood', det=0)
        us = (-3.0, -1.7, 1.7) if gate else (-2.6, -0.9, 0.9, 2.6)
        if k == 2: us = (-2.6, -0.9, 0.9)
        for u in us:
            c = P(u, SK + 0.16); m.box((c[0], 1.95, c[1]), (0.3, 0.12, 0.05), 'black', det=1, rot=(0, ry, 0))
            p = P(u, SK - 0.55); m.post(p[0], 1.15, p[1], math.sin(ry), math.cos(ry), 'palisade', sec=0)
        if gate:
            for s in (-1, 1):
                g = P(s * 0.95, SK); m.box((g[0], 1.6, g[1]), (0.34, 3.2, 0.4), 'darkwood', det=2, rot=(0, ry, 0))
                d = P(s * 0.45, SK - 0.05); m.box((d[0], 1.25, d[1]), (0.85, 2.5, 0.12), 'oldwood', det=1, rot=(0, ry + s * 0.08, 0))
            g = P(0, SK); m.box((g[0], 3.25, g[1]), (2.3, 0.3, 0.45), 'darkwood', det=1, rot=(0, ry, 0))
            m.box((0, 2.95, SK + 0.24), (1.5, 0.4, 0.05), 'team', det=1)
    blockhouse(m, SK - 0.55, SK - 0.55, 1)
    blockhouse(m, -SK + 0.55, -SK + 0.55, -1)
    # log storehouse against the back-right corner, a well, the colours, firewood
    m.box((2.4, 1.1, -2.9), (2.6, 2.2, 1.9), 'wood', det=2)
    for i in range(6): m.rod((1.1, 0.2 + i * 0.36, -1.94), (3.7, 0.2 + i * 0.36, -1.94), 0.13, 'wood', 6, det=0)
    m.gable_roof((2.4, 2.2, -2.9), 2.9, 2.3, 0.7, 'shingle', rows=0, ends=(0.95, 2.6), endmat='wood')
    m.door((2.4, 0, -1.94), 0, 0.75, 1.6, 'darkwood', 'darkwood', det=0)
    m.cyl((-1.6, 0.35, 1.2), 0.45, 0.48, 0.7, 'fieldstone', 8, det=1)
    for s in (-1, 1): m.box((-1.6 + s * 0.45, 1.0, 1.2), (0.08, 1.3, 0.08), 'darkwood', det=0)
    m.box((-1.6, 1.62, 1.2), (1.05, 0.08, 0.08), 'darkwood', det=0)
    m.flag(0.6, 0, 0.0, 6.0, det=2, size=(1.2, 0.75))
    for k in range(2): m.box((-3.0, 0.25 + k * 0.4, 2.2), (1.4, 0.4, 0.6), 'wood', det=0)

# =====================================================================================  LUNETTE BATTERY
@building('emplacement')
def emplacement(m):
    # Lunette battery: a crescent of earth thrown up in front of three gun platforms, each firing through an embrasure
    # revetted with gabions and planking. The flanks have a fire step for infantry. Faces +z: the guns cover only the
    # ground in front of it, so place it toward the enemy.
    R0 = 3.0
    cuts = (-0.62, 0.0, 0.62)            # embrasure bearings (radians from +z)
    half = 0.11                          # half-width of an embrasure (radians at R0)
    segs = []
    a = -1.45
    for c in cuts:
        segs.append((a, c - half)); a = c + half
    segs.append((a, 1.45))
    def ring(b0, b1, rb0, rb1, rt0, rt1, y0, y1, mat, det, jit=None):
        """a piece of a ring between bearings b0..b1: inner/outer radius at the bottom (rb0, rb1) and top (rt0, rt1)"""
        P = lambda bb, r, y: (math.sin(bb) * r, y, math.cos(bb) * r)
        m.hexa([P(b0, rb0, y0), P(b1, rb0, y0), P(b1, rb1, y0), P(b0, rb1, y0),
                P(b0, rt0, y1), P(b1, rt0, y1), P(b1, rt1, y1), P(b0, rt1, y1)], mat, det=det, jit=jit)
    for (a0, a1) in segs:
        n = max(1, int(round((a1 - a0) / 0.14)))
        for i in range(n):
            b0 = a0 + (a1 - a0) * i / n; b1 = a0 + (a1 - a0) * (i + 1) / n
            ring(b0, b1, R0 - 0.33, R0 + 1.55, R0 - 0.33, R0 + 0.5, 0.0, 1.3, 'earth', 2, 0.95 * m.tone(0.03))
            ring(b0, b1, R0 - 0.3, R0 + 0.52, R0 - 0.3, R0 + 0.48, 1.28, 1.36, 'sod', 1)
            ring(b0, b1, R0 - 0.45, R0 - 0.33, R0 - 0.45, R0 - 0.33, 0.0, 1.26, 'oldwood', 1)
    for c in cuts:   # embrasure: a notch down to a sill at 0.55 m, plank cheeks, a gabion either side
        ring(c - half, c + half, R0 - 0.33, R0 + 1.55, R0 - 0.33, R0 + 1.2, 0.0, 0.55, 'earth', 2, 0.9)
        ring(c - half, c + half, R0 - 0.36, R0 + 1.0, R0 - 0.36, R0 + 1.0, 0.53, 0.58, 'darkwood', 1)
        for s in (-1, 1):
            b = c + s * half
            b0, b1 = (b - 0.02, b) if s > 0 else (b, b + 0.02)
            ring(b0, b1, R0 - 0.35, R0 + 0.55, R0 - 0.35, R0 + 0.5, 0.55, 1.3, 'plank', 1)
            gx, gz = math.sin(b + s * 0.09) * (R0 - 0.62), math.cos(b + s * 0.09) * (R0 - 0.62)
            m.cyl((gx, 0.55, gz), 0.3, 0.3, 1.1, 'oldwood', 8, det=1, jit=0.85)
            m.cyl((gx, 1.12, gz), 0.28, 0.28, 0.06, 'earth', 8, det=0)
        # gun platform of heavy planks, the gun stands on it at the embrasure
        px, pz = math.sin(c) * (R0 - 1.25), math.cos(c) * (R0 - 1.25)
        m.box((px, 0.08, pz), (1.6, 0.16, 2.0), 'plank', det=2, rot=(0, c, 0))
        m.post(math.sin(c) * (R0 - 1.0), 0.16, math.cos(c) * (R0 - 1.0), math.sin(c), math.cos(c), 'embrasure', sec=0, only=['art', 'elite'])
    # flank fire steps for infantry
    for s in (-1, 1):
        for b in (1.0, 1.2, 1.4):
            a = s * b
            x, z = math.sin(a) * (R0 - 0.65), math.cos(a) * (R0 - 0.65)
            m.post(x, 0.45, z, math.sin(a), math.cos(a), 'parapet', sec=1)
        a0, a1 = s * 0.92, s * 1.45
        am = (a0 + a1) / 2; L = R0 * abs(a1 - a0)
        x, z = math.sin(am) * (R0 - 0.7), math.cos(am) * (R0 - 0.7)
        m.box((x, 0.22, z), (L, 0.45, 0.6), 'earth', det=1, rot=(0, am, 0), jit=0.9)
    # magazine chest, sponge buckets, a pyramid of shot, a rammer leaning on the parapet
    m.box((0, 0.4, -1.4), (1.3, 0.8, 0.7), 'darkwood', det=1)
    m.box((0, 0.85, -1.4), (1.4, 0.1, 0.8), 'iron', det=0)
    for i, (ox, oy, oz) in enumerate(((0, 0.1, 0), (0.2, 0.1, 0), (0.1, 0.1, 0.18), (0.1, 0.27, 0.06))):
        m.cyl((1.3 + ox, oy, -1.0 + oz), 0.1, 0.1, 0.18, 'iron', 6, det=0)
    for x in (-1.6, 1.0): m.cyl((x, 0.18, 0.2), 0.16, 0.13, 0.35, 'darkwood', 8, det=0)
    m.rod((-2.2, 0.0, 1.6), (-2.1, 2.2, 2.0), 0.03, 'wood', 4, det=0)
    m.flag(-1.2, 0, -1.6, 3.6, det=1, size=(0.85, 0.55))

# =====================================================================================  SIGNAL TOWER
@building('signal')
def signal_tower(m):
    # Signal station: a tall braced timber tower (platform at 10.5 m) with a lookout's telescope and signal flags.
    # Men up there see over the woods and spot hidden troops; the guns it watches for shoot truer. Easily knocked down.
    TOP = 10.5
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.beam((sx * 1.45, -0.1, sz * 1.45), (sx * 0.85, TOP, sz * 0.85), 0.24, 'oldwood', det=2)
            m.box((sx * 1.45, 0.15, sz * 1.45), (0.5, 0.3, 0.5), 'fieldstone', det=1)
    for lv in range(4):
        y0, y1 = lv * 2.6 + 0.3, lv * 2.6 + 2.8
        f0, f1 = 1.45 - 0.6 * y0 / TOP, 1.45 - 0.6 * y1 / TOP
        for k in range(4):
            ry, P = face(k)
            a, b = P(-f0, f0), P(f1, f1); m.beam((a[0], y0, a[1]), (b[0], y1, b[1]), 0.09, 'darkwood', det=1 if lv < 2 else 0)
            a, b = P(f0, f0), P(-f1, f1); m.beam((a[0], y0, a[1]), (b[0], y1, b[1]), 0.09, 'darkwood', det=0)
            c = P(0, f1); m.box((c[0], y1, c[1]), (2 * f1, 0.12, 0.12), 'darkwood', det=1 if lv % 2 else 0, rot=(0, ry, 0))
    for sx in (-0.25, 0.25): m.beam((sx, 0, -0.3), (sx, TOP, -0.55), 0.06, 'wood', det=1)
    for i in range(18): m.box((0, 0.45 + i * 0.57, -0.31 - i * 0.0138), (0.5, 0.05, 0.05), 'wood', det=0)
    m.box((0, TOP + 0.08, 0), (2.4, 0.16, 2.4), 'plank', det=2)
    for k in range(4):
        ry, P = face(k)
        c = P(0, 1.15); m.box((c[0], TOP + 0.62, c[1]), (2.4, 0.08, 0.08), 'darkwood', det=1, rot=(0, ry, 0))
        c = P(0, 1.17); m.box((c[0], TOP + 0.35, c[1]), (2.4, 0.5, 0.04), 'oldwood', det=0, rot=(0, ry, 0))
    for sx in (-1, 1):
        for sz in (-1, 1): m.box((sx * 1.15, TOP + 0.45, sz * 1.15), (0.1, 0.9, 0.1), 'oldwood', det=1)
    # telescope on a tripod, signal flags: a white flag with a red square and the colours
    for k in range(3):
        a = k * 2.094
        m.rod((0.4, TOP + 0.16, 0.4), (0.4 + math.sin(a) * 0.35, TOP + 0.16 - 0.0 + 0.0, 0.4 + math.cos(a) * 0.35), 0.02, 'darkwood', 3, det=0)
        m.rod((0.4 + math.sin(a) * 0.35, TOP + 0.16, 0.4 + math.cos(a) * 0.35), (0.4, TOP + 1.25, 0.4), 0.02, 'darkwood', 3, det=0)
    m.cyl((0.45, TOP + 1.3, 0.55), 0.06, 0.04, 0.8, 'brass', 6, det=0, rot=(pi / 2 - 0.1, 0.3, 0))
    m.cyl((-1.15, TOP + 1.8, -1.15), 0.04, 0.03, 2.6, 'darkwood', 5, det=1)
    m.box((-0.75, TOP + 2.7, -1.15), (0.8, 0.8, 0.03), 'white', det=1)
    m.box((-0.75, TOP + 2.7, -1.13), (0.3, 0.3, 0.03), 'paint_red', det=1)
    m.flag(1.15, TOP + 0.9, -1.15, 1.7, det=1, size=(0.7, 0.45))
    m.lantern(-1.15, TOP + 1.05, 1.15)
    for (x, z) in ((0.55, 0.55), (-0.55, 0.55), (0.0, -0.45)):
        L = math.hypot(x, z)
        m.post(x, TOP + 0.16, z, x / L, z / L, 'signal', sec=0)

# =====================================================================================  BOMBPROOF
@building('bombproof')
def bombproof_shelter(m):
    # Bombproof: a log room buried under a metre of earth, entered down a short trench. Fourteen men wait out any
    # shelling inside; two loopholes at ground level watch the front.
    m.box((0, 0.95, -0.35), (4.6, 1.9, 4.0), 'earth', det=2, top=(0.72, 0.6), jit=0.95)
    m.box((0, 1.92, -0.35), (3.3, 0.08, 2.4), 'sod', det=1)
    for k in range(8):
        a = m.rng.uniform(0, 6.28); r = m.rng.uniform(0.3, 1.4)
        m.box((math.sin(a) * r, 1.98, -0.35 + math.cos(a) * r * 0.7), (0.3, 0.14, 0.25), 'sod' if k % 2 else 'redearth', det=0, rot=(0, a, 0))
    fz = 1.55
    m.box((0, 0.7, fz), (3.6, 1.4, 0.16), 'oldwood', det=2)
    for i in range(9): m.cyl((-1.6 + i * 0.4, 0.7, fz + 0.07), 0.12, 0.12, 1.4, 'oldwood', 5, det=0, jit=m.tone(0.1))
    m.box((0, 1.47, fz + 0.05), (3.8, 0.18, 0.3), 'darkwood', det=1)
    for x in (-1.25, 1.25):
        m.box((x, 0.95, fz + 0.12), (0.4, 0.14, 0.06), 'black', det=1)
        for s in (-1, 1): m.box((x + s * 0.45, 1.72, fz - 0.05), (0.5, 0.22, 0.32), 'sandbag', det=0, bevel=0.04)
        m.post(x, 0.0, fz - 0.4, 0, 1, 'loop', sec=0)
    m.box((0, 0.55, fz + 0.1), (0.8, 1.1, 0.05), 'black', det=1)
    # entrance trench: earth banks either side of a sunken path with a few steps
    for s in (-1, 1):
        m.box((s * 0.75, 0.35, fz + 1.0), (0.5, 0.7, 1.7), 'earth', det=1, top=(0.5, 1), jit=0.92)
        m.box((s * 0.55, 0.35, fz + 1.0), (0.06, 0.7, 1.6), 'plank', det=0)
    for i in range(3): m.box((0, 0.05 + i * 0.1, fz + 1.6 - i * 0.4), (0.9, 0.1, 0.38), 'plank', det=0)
    m.cyl((1.1, 2.25, -1.0), 0.08, 0.08, 0.7, 'iron', 6, det=1)
    m.cyl((1.1, 2.62, -1.0), 0.13, 0.13, 0.06, 'iron', 6, det=0)
    stone(m, (-1.9, 0.2, 1.9), (0.5, 0.4, 0.45), 'fieldstone', det=1, rot=(0, 0.5, 0))
    for x in (-1.2, -0.4, 0.4, 1.2):
        for z in (-1.4, -0.4): m.post(x, 0.0, z, 0, 1, 'shelter', sec=1)
    for x in (-1.2, -0.4, 0.4, 1.2): m.post(x, 0.0, 0.5, 0, 1, 'shelter', sec=1)
