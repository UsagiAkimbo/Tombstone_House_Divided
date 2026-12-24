# Ashes to Ashes: Dead Reckoning - 3.4 faction kits for Free Play. Each power keeps the same rules but builds in its own
# style: the Robber Barons in company brick, the Union in army whitewash, the Apache-Cherokee Alliance in hewn logs,
# Rival Plantation Owners in Greek Revival, and Outsiders (other states) in their own militia stone and dogtrot cabins.
# Game coords: x right, y up, +z front. Windows made with m.window() become window posts (tools/pack_interiors.mjs).
import math
from math import pi
from buildings import building, steps, porch, false_front, log_wall, fence


def mansard(m, c, w, d, h, mat='slate', trim='cream'):
    # a steep mansard storey: sloped faces all round, a flat deck and a cresting rail
    x, y, z = c
    m.box((x, y + h / 2, z), (w, h, d), mat, det=2, top=((w - 0.7) / w, (d - 0.7) / d))
    m.box((x, y + h + 0.05, z), (w - 0.6, 0.1, d - 0.6), 'tin', det=1)
    m.box((x, y + 0.04, z), (w + 0.12, 0.1, d + 0.12), trim, det=1)
    for s in (-1, 1): m.box((x, y + h + 0.18, z + s * (d / 2 - 0.32)), (w - 0.7, 0.05, 0.04), 'iron', det=0)


def dormer(m, x, y, z, ry=0.0, mat='slate', frame='cream'):
    c, s = math.cos(ry), math.sin(ry)
    m.box((x + s * 0.05, y + 0.35, z + c * 0.05), (0.7, 0.7, 0.5), 'cream', det=1, rot=(0, ry, 0))
    m.prism([(-0.42, 0), (0.42, 0), (0, 0.32)], 0.6, (x, y + 0.7, z), mat, ry=ry, det=1)
    m.window((x + s * 0.31, y + 0.38, z + c * 0.31), ry, 0.36, 0.5, frame, det=0, sill=False)


# =====================================================================================  ROBBER BARONS
@building('townhall_barons')
def townhall_barons(m):
    # Company headquarters: a three-storey brick office with a mansard roof and a clock tower, the company water tank
    # and a short siding with a boxcar at the side, a paymaster's window by the door.
    W, D = 6.2, 5.0
    m.stone_footing(W + 0.5, D + 0.4, 0.45, mat='stone')
    m.box((0, 0.45 + 2.6, -0.6), (W, 5.2, D), 'brick', det=2, bevel=0.04)
    for y in (2.15, 3.85): m.box((0, y, -0.6), (W + 0.08, 0.14, D + 0.08), 'cream', det=1)
    m.box((0, 5.7, -0.6), (W + 0.3, 0.22, D + 0.3), 'cream', det=2)
    mansard(m, (0, 5.75, -0.6), W + 0.2, D + 0.2, 1.4)
    for x in (-2.0, 0.0, 2.0): dormer(m, x, 6.0, -0.6 + (D + 0.2) / 2 - 0.35)
    # clock tower over the entrance
    m.box((0, 7.7, 1.4), (1.6, 2.4, 1.6), 'brick', det=2, bevel=0.03)
    m.box((0, 8.95, 1.4), (1.8, 0.16, 1.8), 'cream', det=1)
    m.box((0, 9.6, 1.4), (1.5, 1.1, 1.5), 'slate', det=2, top=(0.25, 0.25))
    m.rod((0, 10.1, 1.4), (0, 10.95, 1.4), 0.04, 'iron', 5, det=1)
    for ry in (0, pi / 2, pi, -pi / 2):
        cx, cz = math.sin(ry) * 0.81, 1.4 + math.cos(ry) * 0.81
        m.cyl((cx, 8.1, cz), 0.48, 0.48, 0.05, 'white', 14, axis='z' if ry in (0, pi) else 'x', det=1 if ry == 0 else 0)
        m.cyl((cx + math.sin(ry) * 0.01, 8.1, cz + math.cos(ry) * 0.01), 0.52, 0.52, 0.03, 'gold', 14, axis='z' if ry in (0, pi) else 'x', det=0)
    m.box((0, 8.1, 2.23), (0.04, 0.34, 0.02), 'black', det=1, rot=(0, 0, 0.6))
    m.box((0, 8.1, 2.23), (0.03, 0.24, 0.02), 'black', det=1, rot=(0, 0, -1.2))
    # front: granite steps, double doors under a balcony, company sign, paymaster window, gas lamps
    zf = -0.6 + D / 2
    steps(m, 0, zf, 2.6, n=3, rise=0.15, run=0.3, mat='stone')
    m.door((0, 0.9, zf + 0.01), 0, 1.3, 2.0, 'darkwood', 'cream')
    m.box((0, 3.0, zf + 0.35), (2.6, 0.12, 0.7), 'stone', det=1)
    for x in (-1.2, 1.2): m.rod((x, 3.06, zf + 0.68), (x, 3.6, zf + 0.68), 0.03, 'iron', 4, det=0)
    m.box((0, 3.6, zf + 0.68), (2.5, 0.04, 0.04), 'iron', det=0)
    m.box((0, 5.25, zf + 0.04), (3.6, 0.55, 0.06), 'black', det=1)
    m.box((0, 5.25, zf + 0.08), (3.3, 0.08, 0.02), 'gold', det=1)
    m.box((0, 5.42, zf + 0.08), (3.3, 0.04, 0.02), 'team', det=1)
    m.window((-1.9, 1.3, zf + 0.01), 0, 0.6, 0.8, 'cream', det=1)
    m.box((-1.9, 0.95, zf + 0.12), (0.8, 0.06, 0.24), 'stone', det=0)
    for x in (-2.4, 2.4): m.lantern(x, 2.2, zf + 0.3)
    for x in (1.6, 2.6): m.window((x, 1.4, zf + 0.01), 0, 0.5, 0.8, 'cream', det=1 if x < 2 else 0)
    for fy in (3.0, 4.6):
        for x in (-2.2, -0.8, 0.8, 2.2): m.window((x, fy, zf + 0.01), 0, 0.5, 0.85, 'cream', det=1 if fy < 4 else 0)
    for s in (-1, 1):
        for z in (-2.2, -0.6, 1.0):
            for fy in (1.4, 3.0, 4.6): m.window((s * (W / 2 + 0.01), fy, z), s * pi / 2, 0.5, 0.8, 'cream', det=0)
    for x in (-1.6, 1.6): m.window((x, 3.0, -0.6 - D / 2 - 0.01), pi, 0.5, 0.8, 'cream', det=0)
    m.chimney(-2.3, 5.7, -2.4, 1.8, 'brick', 0.5); m.chimney(2.3, 5.7, -2.4, 1.8, 'brick', 0.5)
    # water tank on stilts and the company siding with a boxcar, to the right
    tx, tz = 4.3, -2.4
    for dx in (-0.6, 0.6):
        for dz in (-0.6, 0.6): m.box((tx + dx, 1.6, tz + dz), (0.16, 3.2, 0.16), 'darkwood', det=1 if dx < 0 else 0)
    m.cyl((tx, 3.95, tz), 0.95, 0.95, 1.5, 'wood', 12, det=2)
    for y in (3.4, 4.0, 4.6): m.cyl((tx, y, tz), 0.97, 0.97, 0.05, 'iron', 12, det=0)
    m.cone((tx, 5.05, tz), 1.05, 0.55, 'shingle', 12, det=1)
    m.rod((tx - 0.9, 3.4, tz), (tx - 1.4, 2.4, tz), 0.06, 'iron', 5, det=0)
    for z in (0.3, 2.8):
        m.box((4.25, 0.06, z), (0.2, 0.1, 2.6), 'darkwood', det=0)
    for sx in (3.75, 4.75): m.box((sx, 0.14, 1.55), (0.07, 0.07, 3.8), 'iron', det=0)
    m.box((4.25, 1.15, 1.6), (1.4, 1.5, 3.2), 'paint_red', det=2)
    m.box((4.25, 1.95, 1.6), (1.5, 0.1, 3.3), 'black', det=1)
    m.box((3.53, 1.15, 1.6), (0.04, 1.2, 1.0), 'darkwood', det=1)
    for z in (0.5, 2.7):
        for sx in (3.85, 4.65): m.cyl((sx, 0.3, z), 0.24, 0.24, 0.07, 'iron', 8, axis='x', det=0)
    m.flag(-3.6, 0, 2.4, 5.2, det=2, size=(1.1, 0.7))
    m.post(0.0, 0.0, -1.6, 0, 1, 'shelter', sec=3)


@building('house_barons')
def house_barons(m):
    # Company row house: a brick duplex for company families, two doors on stoops, one shared chimney, a low hip roof
    m.stone_footing(3.5, 2.7, 0.3, mat='stone')
    m.box((0, 1.4, -0.15), (3.3, 2.2, 2.5), 'darkbrick', det=2, bevel=0.03)
    m.box((0, 2.52, -0.15), (3.45, 0.12, 2.65), 'cream', det=1)
    m.hip_roof((0, 2.58, -0.15), 3.6, 2.8, 0.9, 'slate')
    m.box((0, 1.4, 1.11), (0.12, 2.2, 0.06), 'brick', det=0)                  # party wall line
    for s in (-1, 1):
        m.door((s * 0.55, 0.45, 1.11), 0, 0.62, 1.5, 'darkwood', 'cream')
        m.window((s * 1.2, 1.55, 1.11), 0, 0.42, 0.7, 'cream', det=1 if s < 0 else 0)
        m.box((s * 0.55, 0.36, 1.3), (0.8, 0.12, 0.45), 'stone', det=1)
        m.box((s * 0.55, 0.18, 1.45), (0.8, 0.12, 0.45), 'stone', det=0)
        m.window((s * 1.66, 1.55, -0.15), s * pi / 2, 0.42, 0.7, 'cream', det=0)
        m.window((s * 0.9, 1.55, -1.41), pi, 0.42, 0.7, 'cream', det=0)
    m.box((0, 2.3, 1.16), (3.0, 0.14, 0.06), 'team', det=1)                   # company number board
    m.chimney(0, 2.5, -0.3, 1.5, 'brick', 0.5)
    m.barrel(1.65, 0.0, 1.75, 0.6); m.box((-1.6, 0.3, 1.8), (0.35, 0.6, 0.35), 'iron', det=0)  # ash can


@building('barracks_barons')
def barracks_barons(m):
    # Agency barracks: a hard brick block for the company guards, barred windows, a lamp-lit gate yard behind an iron
    # railing, the agency's all-seeing eye board over the door and a telegraph pole.
    W, D = 7.2, 3.8
    m.stone_footing(W + 0.4, D + 0.4, 0.35, mat='stone')
    m.box((0, 1.95, -0.5), (W, 3.2, D), 'darkbrick', det=2, bevel=0.04)
    m.box((0, 3.6, -0.5), (W + 0.25, 0.2, D + 0.25), 'stone', det=2)
    for i in range(9): m.box((-W / 2 + 0.2 + i * (W - 0.4) / 8, 3.85, -0.5 + D / 2 + 0.05), (0.35, 0.3, 0.2), 'stone', det=1 if i % 2 else 0)  # parapet
    m.box((0, 3.75, -0.5), (W - 0.2, 0.1, D - 0.2), 'tin', det=1)
    zf = -0.5 + D / 2
    for i in range(6):
        x = -2.9 + i * 1.16
        if abs(x) < 0.7: continue
        for fy in (1.2, 2.7):
            m.window((x, fy, zf + 0.01), 0, 0.45, 0.65, 'stone', det=1 if fy < 2 else 0)
            for b in (-0.12, 0.0, 0.12): m.box((x + b, fy, zf + 0.06), (0.025, 0.62, 0.025), 'iron', det=0)
    for s in (-1, 1):
        for z in (-1.4, 0.2): m.window((s * (W / 2 + 0.01), 2.0, z), s * pi / 2, 0.45, 0.65, 'stone', det=0)
    for x in (-2.0, 0.0, 2.0): m.window((x, 2.0, -0.5 - D / 2 - 0.01), pi, 0.45, 0.65, 'stone', det=0)
    m.door((0, 0.35, zf + 0.01), 0, 1.1, 1.8, 'iron', 'stone')
    m.box((0, 2.55, zf + 0.05), (1.5, 0.75, 0.06), 'black', det=1)
    m.cyl((0, 2.55, zf + 0.09), 0.22, 0.22, 0.03, 'white', 12, axis='z', det=1)   # the eye
    m.cyl((0, 2.55, zf + 0.11), 0.1, 0.1, 0.03, 'team', 10, axis='z', det=1)
    m.box((0, 2.2, zf + 0.08), (1.3, 0.06, 0.02), 'gold', det=0)
    # railed yard in front with a gate and lamps
    yd = zf + 1.8
    for i in range(15):
        x = -3.5 + i * 0.5
        if abs(x) < 0.8: continue
        m.rod((x, 0.0, yd), (x, 1.05, yd), 0.025, 'iron', 4, det=0 if i % 3 else 1)
    for s in (-1, 1):
        m.box((s * 2.15, 0.95, yd), (2.7, 0.05, 0.05), 'iron', det=0)
        m.box((s * 2.15, 0.35, yd), (2.7, 0.05, 0.05), 'iron', det=0)
        m.box((s * 0.85, 0.7, yd), (0.22, 1.4, 0.22), 'stone', det=1)
        m.lantern(s * 0.85, 1.5, yd)
        for k in range(8): m.rod((s * 3.5, 0.0, zf + 0.2 + k * 0.2), (s * 3.5, 1.05, zf + 0.2 + k * 0.2), 0.025, 'iron', 4, det=0)
    # telegraph pole and rifle rack
    m.rod((3.3, 0, -2.7), (3.3, 5.0, -2.7), 0.09, 'darkwood', 6, det=1)
    m.box((3.3, 4.7, -2.7), (1.0, 0.08, 0.08), 'darkwood', det=0)
    for x in (2.9, 3.7): m.cyl((x, 4.8, -2.7), 0.05, 0.05, 0.12, 'glass', 6, det=0)
    for j in range(4): m.box((-2.6 + j * 0.14, 0.75, zf + 0.6), (0.04, 1.3, 0.04), 'darkwood', det=0, rot=(0.12, 0, 0))
    m.box((-2.4, 0.45, zf + 0.62), (0.8, 0.05, 0.1), 'oldwood', det=0)


@building('market_barons')
def market_barons(m):
    # Company store: a two-storey brick store with big display windows under an iron-posted awning, scrip prices on
    # a board, a freight dock with crates and a platform scale at the side.
    W, D = 6.4, 4.0
    m.stone_footing(W + 0.3, D + 0.3, 0.3, mat='stone')
    m.box((0, 1.85, -0.6), (W, 3.1, D), 'brick', det=2, bevel=0.03)
    false_front(m, W + 0.2, 1.5, -0.6 + D / 2 + 0.02, mat='brick', trim='cream', y0=3.35, sign=False)
    m.box((0, 4.1, -0.6 + D / 2 + 0.08), (3.6, 0.55, 0.06), 'black', det=1)
    m.box((0, 4.1, -0.6 + D / 2 + 0.12), (3.3, 0.07, 0.02), 'gold', det=1)
    m.box((0, 3.4, -0.6), (W - 0.2, 0.1, D - 0.2), 'tin', det=1, rot=(0.06, 0, 0))
    zf = -0.6 + D / 2
    for x in (-2.0, 2.0):
        m.box((x, 1.25, zf + 0.02), (1.7, 1.5, 0.05), 'glass', det=1)
        m.box((x, 1.25, zf + 0.04), (1.8, 1.6, 0.03), 'cream', det=0)
        m.box((x, 0.55, zf + 0.1), (1.8, 0.1, 0.2), 'cream', det=0)
    m.door((0, 0.3, zf + 0.01), 0, 1.1, 1.8, 'darkwood', 'cream')
    for x in (-2.2, -0.7, 0.7, 2.2): m.window((x, 2.75, zf + 0.01), 0, 0.5, 0.7, 'cream', det=1 if abs(x) < 1 else 0)
    # awning on iron posts with team stripes
    m.box((0, 2.25, zf + 0.85), (W + 0.2, 0.06, 1.7), 'canvas', det=2, rot=(0.14, 0, 0))
    for i in range(5): m.box((-W / 2 + 0.6 + i * (W - 1.2) / 4, 2.15, zf + 1.66), (0.5, 0.18, 0.04), 'team', det=1 if i % 2 else 0)
    for x in (-3.0, -1.0, 1.0, 3.0): m.rod((x, 0.3, zf + 1.6), (x, 2.12, zf + 1.6), 0.04, 'iron', 5, det=1 if abs(x) < 2 else 0)
    m.box((0, 0.36, zf + 0.85), (W + 0.2, 0.12, 1.7), 'plank', det=2)
    m.box((-3.4, 1.4, zf + 0.6), (0.06, 0.9, 0.7), 'black', det=1)         # price board
    for k in range(4): m.box((-3.44, 1.65 - k * 0.18, zf + 0.6), (0.02, 0.04, 0.5), 'paper', det=0)
    for s in (-1, 1):
        for z in (-1.7, 0.1): m.window((s * (W / 2 + 0.01), 1.6, z), s * pi / 2, 0.5, 0.7, 'cream', det=0)
    # freight dock and scale on the right side, chimney behind
    m.box((W / 2 + 0.7, 0.55, -1.0), (1.4, 0.1, 2.6), 'plank', det=2)
    for z in (-2.1, 0.1): m.box((W / 2 + 1.3, 0.25, z), (0.14, 0.5, 0.14), 'darkwood', det=0)
    m.door((W / 2 + 0.01, 0.6, -1.0), pi / 2, 1.2, 1.7, 'plank', 'cream')
    for i, (dx, dz) in enumerate(((0.3, -1.7), (0.9, -1.7), (0.6, -1.1))): m.crate(W / 2 + dx, 0.6 + (0.35 if i == 2 else 0), dz, 0.6, ry=0.2 * i)
    m.box((W / 2 + 0.9, 0.66, 0.0), (0.7, 0.12, 0.7), 'iron', det=1)
    m.rod((W / 2 + 1.2, 0.7, 0.0), (W / 2 + 1.2, 1.6, 0.0), 0.04, 'brass', 5, det=0)
    m.box((W / 2 + 1.0, 1.6, 0.0), (0.5, 0.04, 0.04), 'brass', det=0)
    m.chimney(-2.4, 3.3, -2.0, 1.6, 'brick', 0.45)
    m.barrel(-3.2, 0.0, zf + 1.3, 0.7); m.barrel(-2.75, 0.0, zf + 1.45, 0.7)


# =====================================================================================  THE UNION
@building('townhall_union')
def townhall_union(m):
    # Federal headquarters: a whitewashed two-storey frame house with a columned portico, a tall garrison flag, wall
    # tents of the headquarters guard, a pyramid of shot by a field gun and a signal lantern on the roof.
    W, D = 6.0, 4.4
    m.stone_footing(W + 0.4, D + 0.4, 0.4)
    m.box((0, 2.0, -0.8), (W, 3.2, D), 'white', det=2, bevel=0.03)
    m.siding((0, 2.0, -0.8 + D / 2 + 0.01), W, 3.1, 0, mat='white')
    for s in (-1, 1): m.siding((s * (W / 2 + 0.01), 2.0, -0.8), D, 3.1, s * pi / 2, mat='white')
    m.gable_roof((0, 3.6, -0.8), W + 0.5, D + 0.6, 1.4, 'slate', rows=4, ends=(D / 2 + 0.2, W), endmat='white')
    zf = -0.8 + D / 2
    # portico: four columns, pediment with a team band, steps
    m.box((0, 0.48, zf + 0.9), (3.8, 0.16, 1.8), 'stone', det=2)
    steps(m, 0, zf + 1.8, 2.4, n=3, rise=0.14, run=0.26)
    for x in (-1.6, -0.55, 0.55, 1.6): m.cyl((x, 0.56 + 1.5, zf + 1.6), 0.15, 0.13, 3.0, 'white', 10, det=1, mindet=0)
    m.box((0, 3.65, zf + 0.9), (4.0, 0.25, 1.9), 'white', det=2)
    m.prism([(-2.0, 0), (2.0, 0), (0, 0.8)], 1.9, (0, 3.78, zf + 0.9), 'white', det=2)
    m.box((0, 3.7, zf + 1.86), (3.8, 0.1, 0.04), 'team', det=1)
    m.cyl((0, 4.1, zf + 1.86), 0.22, 0.22, 0.04, 'gold', 10, axis='z', det=1)   # eagle medallion
    m.door((0, 0.55, zf + 0.01), 0, 1.1, 2.0, 'darkwood', 'white')
    for x in (-2.2, -1.1, 1.1, 2.2):
        m.window((x, 1.4, zf + 0.01), 0, 0.5, 0.85, 'white', shutters='paint_green' if abs(x) > 2 else None, det=1 if abs(x) < 2 else 0)
        m.window((x, 3.0, zf + 0.01), 0, 0.5, 0.8, 'white', shutters='paint_green' if abs(x) > 2 else None, det=0)
    for s in (-1, 1):
        for z in (-2.2, -0.6):
            for fy in (1.4, 3.0): m.window((s * (W / 2 + 0.02), fy, z), s * pi / 2, 0.5, 0.8, 'white', det=0)
    for x in (-1.5, 1.5): m.window((x, 1.4, -0.8 - D / 2 - 0.02), pi, 0.5, 0.8, 'white', det=0)
    m.chimney(-2.2, 3.5, -1.8, 2.0, 'brick', 0.5); m.chimney(2.2, 3.5, -1.8, 2.0, 'brick', 0.5)
    m.box((0, 5.3, -0.8), (0.7, 0.4, 0.7), 'white', det=1)              # roof walk with a signal lantern
    m.box((0, 5.55, -0.8), (0.85, 0.08, 0.85), 'slate', det=0)
    m.lantern(0, 5.75, -0.8)
    # garrison flag on a tall staff
    m.rod((-3.6, 0, 3.0), (-3.6, 7.0, 3.0), 0.06, 'white', 6, det=1)
    m.flag(-3.6, 3.6, 3.0, 3.4, det=2, size=(1.5, 0.95))
    m.box((-3.6, 0.15, 3.0), (0.8, 0.3, 0.8), 'stone', det=1)
    # wall tents of the guard to the right, a field gun with stacked shot
    for i, z in enumerate((-2.2, -0.4)):
        m.box((4.1, 0.45, z), (1.4, 0.9, 1.5), 'canvas', det=2 if i == 0 else 1)
        m.prism([(-0.75, 0), (0.75, 0), (0, 0.6)], 1.5, (4.1, 0.9, z), 'canvas', det=1)
        m.box((4.1, 0.5, z + 0.76), (0.5, 0.8, 0.02), 'darkhide', det=0)
    m.cyl((3.6, 0.5, 2.6), 0.12, 0.16, 1.5, 'iron', 8, axis='z', det=1, rot=(0.1, 0, 0))
    for sx in (3.25, 3.95): m.cyl((sx, 0.42, 2.4), 0.4, 0.4, 0.06, 'wood', 10, axis='x', det=0)
    m.box((3.6, 0.3, 1.8), (0.25, 0.18, 1.2), 'darkwood', det=0)
    for dx, dy in ((0, 0), (0.18, 0), (0.09, 0.15)): m.box((4.4 + dx, 0.09 + dy, 3.2), (0.16, 0.16, 0.16), 'iron', det=0)
    m.post(0.0, 0.0, -1.8, 0, 1, 'shelter', sec=3)


@building('barracks_union')
def barracks_union(m):
    # Federal barracks: a long whitewashed one-storey pavilion with a deep veranda, a cupola vent on the ridge, a row of
    # wall tents for the overflow and a stand of arms on the parade.
    W, D = 7.6, 3.4
    m.stone_footing(W + 0.3, D + 0.3, 0.3)
    m.box((0, 1.3, -0.8), (W, 2.0, D), 'white', det=2, bevel=0.03)
    m.siding((0, 1.3, -0.8 + D / 2 + 0.01), W, 1.95, 0, mat='white')
    m.gable_roof((0, 2.3, -0.8), W + 0.4, D + 0.5, 1.2, 'shingle', rows=5, ends=(D / 2 + 0.2, W), endmat='white')
    m.box((0, 3.7, -0.8), (0.8, 0.5, 0.8), 'white', det=1)
    m.prism([(-0.5, 0), (0.5, 0), (0, 0.35)], 0.95, (0, 3.95, -0.8), 'shingle', det=1)
    zf = -0.8 + D / 2
    m.box((0, 0.36, zf + 0.75), (W, 0.12, 1.5), 'plank', det=2)
    for i in range(7):
        x = -W / 2 + 0.25 + i * (W - 0.5) / 6
        m.box((x, 1.3, zf + 1.4), (0.13, 1.9, 0.13), 'white', det=1 if i % 3 else 2)
    m.box((0, 2.32, zf + 0.75), (W + 0.3, 0.08, 1.75), 'shingle', det=2, rot=(0.14, 0, 0))
    m.box((0, 2.2, zf + 1.6), (W + 0.3, 0.16, 0.05), 'team', det=1)
    for i in range(6):
        x = -3.0 + i * 1.2
        if abs(x) < 0.7: m.door((x, 0.4, zf + 0.01), 0, 0.9, 1.6, 'darkwood', 'white'); continue
        m.window((x, 1.4, zf + 0.01), 0, 0.5, 0.7, 'white', det=1 if i % 2 else 0)
        m.window((x, 1.4, -0.8 - D / 2 - 0.01), pi, 0.5, 0.7, 'white', det=0)
    for s in (-1, 1): m.window((s * (W / 2 + 0.01), 1.4, -0.8), s * pi / 2, 0.5, 0.7, 'white', det=0)
    m.chimney(-2.6, 2.2, -1.6, 1.8, 'brick', 0.42); m.chimney(2.6, 2.2, -1.6, 1.8, 'brick', 0.42)
    # stand of arms (stacked rifles) and a flag on the parade
    for cx in (-1.8, 1.8):
        for k in range(3):
            a = k * 2 * pi / 3
            m.rod((cx + math.cos(a) * 0.3, 0.0, zf + 2.6 + math.sin(a) * 0.3), (cx, 1.2, zf + 2.6), 0.03, 'darkwood', 4, det=0)
    m.flag(3.4, 0, zf + 2.6, 4.4, det=2, size=(1.1, 0.7))
    # overflow wall tents behind
    for i, x in enumerate((-2.4, 0.0, 2.4)):
        m.box((x, 0.4, -3.2), (1.3, 0.8, 1.2), 'canvas', det=1 if i != 1 else 2)
        m.prism([(-0.7, 0), (0.7, 0), (0, 0.55)], 1.2, (x, 0.8, -3.2), 'canvas', det=1)


# =====================================================================================  APACHE-CHEROKEE ALLIANCE
@building('barracks_cherokee')
def barracks_cherokee(m):
    # Lighthorse hall: a long hewn-log hall with a shake roof and a covered dog-trot porch, a painted war shield
    # over the door, a brush arbour for drilling in the shade and a rifle rack of the Lighthorse.
    W, D, H = 7.0, 3.4, 2.1
    m.stone_footing(W + 0.3, D + 0.3, 0.25)
    for z in (-0.8 + D / 2, -0.8 - D / 2): log_wall(m, (-W / 2, z), (W / 2, z), H + 0.25, r=0.15)
    for x in (-W / 2, W / 2): log_wall(m, (x, -0.8 - D / 2), (x, -0.8 + D / 2), H + 0.25, r=0.15)
    m.box((0, 0.25 + H / 2, -0.8), (W - 0.2, H, D - 0.2), 'darkwood', det=1)
    m.gable_roof((0, 0.25 + H, -0.8), W + 0.6, D + 0.8, 1.3, 'shingle', rows=5, ends=(D / 2 + 0.3, W), endmat='wood')
    zf = -0.8 + D / 2
    m.door((0, 0.3, zf + 0.12), 0, 0.95, 1.6, 'hide', 'darkwood')
    for x in (-2.4, -1.2, 1.2, 2.4): m.window((x, 1.4, zf + 0.12), 0, 0.42, 0.45, 'darkwood', det=1 if abs(x) < 2 else 0)
    for x in (-1.8, 1.8): m.window((x, 1.4, -0.8 - D / 2 - 0.12), pi, 0.42, 0.45, 'darkwood', det=0)
    for s in (-1, 1): m.window((s * (W / 2 + 0.12), 1.4, -0.8), s * pi / 2, 0.42, 0.45, 'darkwood', det=0)
    m.cyl((0, 2.25, zf + 0.2), 0.42, 0.42, 0.06, 'hide', 14, axis='z', det=1)       # painted shield
    m.cyl((0, 2.25, zf + 0.24), 0.26, 0.26, 0.03, 'team', 12, axis='z', det=1)
    m.cyl((0, 2.25, zf + 0.26), 0.1, 0.1, 0.03, 'paint_red', 8, axis='z', det=0)
    for s in (-1, 1): m.rod((s * 0.38, 2.0, zf + 0.22), (s * 0.5, 1.5, zf + 0.25), 0.02, 'bone', 3, det=0)  # feathers
    # porch on log posts
    m.box((0, 0.3, zf + 0.8), (W - 1.0, 0.1, 1.3), 'plank', det=2)
    for x in (-3.0, -1.0, 1.0, 3.0): m.rod((x, 0.3, zf + 1.35), (x, 2.0, zf + 1.35), 0.09, 'wood', 6, det=1 if abs(x) < 2 else 0)
    m.box((0, 2.05, zf + 0.8), (W - 0.6, 0.07, 1.5), 'shingle', det=2, rot=(0.18, 0, 0))
    m.chimney(-2.8, 1.4, -1.8, 2.4, 'fieldstone', 0.6)
    # brush arbour and rifle rack in front
    ax, az = 2.4, zf + 3.0
    for dx in (-1.0, 1.0):
        for dz in (-0.7, 0.7): m.rod((ax + dx, 0, az + dz), (ax + dx, 1.9, az + dz), 0.06, 'wood', 5, det=0)
    m.box((ax, 1.98, az), (2.3, 0.18, 1.7), 'thatch', det=1)
    for j in range(4): m.box((-2.7 + j * 0.14, 0.75, zf + 2.4), (0.04, 1.3, 0.04), 'darkwood', det=0, rot=(0.12, 0, 0))
    m.box((-2.5, 0.45, zf + 2.42), (0.8, 0.05, 0.1), 'wood', det=0)
    m.flag(-3.6, 0, zf + 2.6, 4.0, det=1, size=(0.9, 0.6))


# =====================================================================================  RIVAL PLANTATION OWNERS
@building('barracks_rival')
def barracks_rival(m):
    # Estate militia hall: a Greek Revival hall raised on brick piers, six white columns under a pediment, a double
    # gallery, green shutters, an iron bell for the muster and a hitching rail.
    W, D = 7.0, 3.8
    for x in (-3.2, -1.1, 1.1, 3.2):
        for z in (-2.3, -0.7): m.box((x, 0.45, z), (0.4, 0.9, 0.4), 'brick', det=1 if x < 0 else 0)
    m.box((0, 0.9 + 1.45, -1.5), (W, 2.9, D - 1.4), 'white', det=2, bevel=0.03)
    m.siding((0, 2.35, -1.5 + (D - 1.4) / 2 + 0.01), W, 2.8, 0, mat='white')
    m.box((0, 0.95, -0.8), (W + 0.2, 0.12, D + 0.2), 'plank', det=2)
    zf = -1.5 + (D - 1.4) / 2
    m.gable_roof((0, 3.8, -1.5), W + 0.4, D - 0.9, 1.0, 'slate', rows=3, ends=((D - 1.4) / 2 + 0.25, W), endmat='white')
    # portico with six columns and a pediment
    for i in range(6):
        x = -W / 2 + 0.35 + i * (W - 0.7) / 5
        m.cyl((x, 0.95 + 1.45, zf + 1.1), 0.15, 0.13, 2.9, 'white', 10, det=1 if i in (0, 5) else 0, mindet=0)
    m.box((0, 4.0, zf + 0.55), (W + 0.2, 0.3, 1.3), 'white', det=2)
    m.prism([(-(W + 0.2) / 2, 0), ((W + 0.2) / 2, 0), (0, 0.9)], 1.3, (0, 4.15, zf + 0.55), 'white', det=2)
    m.box((0, 4.06, zf + 1.21), (W, 0.12, 0.04), 'team', det=1)
    steps(m, 0, zf + 1.2, 2.0, n=6, rise=0.15, run=0.24, mat='brick')
    m.box((0, 2.35, zf + 0.6), (W, 0.08, 1.2), 'plank', det=1)                     # upper gallery floor
    m.box((0, 2.9, zf + 1.1), (W - 0.2, 0.05, 0.05), 'white', det=0)
    for i in range(12): m.box((-W / 2 + 0.3 + i * (W - 0.6) / 11, 2.65, zf + 1.1), (0.03, 0.5, 0.03), 'white', det=0)
    m.door((0, 0.98, zf + 0.01), 0, 1.0, 1.75, 'darkwood', 'white')
    m.door((0, 2.42, zf + 0.01), 0, 0.85, 1.45, 'darkwood', 'white', det=0)
    for x in (-2.4, -1.2, 1.2, 2.4):
        m.window((x, 1.75, zf + 0.01), 0, 0.5, 0.85, 'white', shutters='paint_green', det=1 if abs(x) < 2 else 0)
        m.window((x, 3.15, zf + 0.01), 0, 0.5, 0.75, 'white', shutters='paint_green', det=0)
    for s in (-1, 1):
        m.window((s * (W / 2 + 0.01), 1.75, -1.5), s * pi / 2, 0.5, 0.85, 'white', det=0)
        m.window((s * (W / 2 + 0.01), 3.15, -1.5), s * pi / 2, 0.5, 0.75, 'white', det=0)
    for x in (-1.8, 1.8): m.window((x, 1.75, -1.5 - (D - 1.4) / 2 - 0.01), pi, 0.5, 0.8, 'white', det=0)
    m.chimney(-2.8, 3.7, -1.8, 1.6, 'brick', 0.45); m.chimney(2.8, 3.7, -1.8, 1.6, 'brick', 0.45)
    # muster bell on a frame and a hitching rail
    bx, bz = -3.0, zf + 2.4
    for s in (-1, 1): m.box((bx + s * 0.4, 1.0, bz), (0.12, 2.0, 0.12), 'darkwood', det=0)
    m.box((bx, 2.0, bz), (1.0, 0.12, 0.14), 'darkwood', det=0)
    m.cone((bx, 1.45, bz), 0.28, 0.45, 'brass', 10, det=1)
    m.box((2.2, 0.85, zf + 2.6), (2.4, 0.08, 0.08), 'oldwood', det=0)
    for x in (1.1, 3.3): m.box((x, 0.45, zf + 2.6), (0.1, 0.9, 0.1), 'oldwood', det=0)


# =====================================================================================  OUTSIDERS (other states)
@building('barracks_outsider')
def barracks_outsider(m):
    # State militia armory: a castellated fieldstone armory with two crenellated corner towers, an arched sally port,
    # arrow-slit windows and the state colours over the gate.
    W, D, H = 6.6, 3.8, 3.0
    m.stone_footing(W + 0.4, D + 0.4, 0.3, mat='stone')
    m.box((0, 0.3 + H / 2, -0.5), (W, H, D), 'fieldstone', det=2, bevel=0.04)
    m.box((0, 0.3 + H + 0.03, -0.5), (W - 0.3, 0.06, D - 0.3), 'tin', det=1)
    zf = -0.5 + D / 2
    for i in range(9):
        x = -W / 2 + 0.25 + i * (W - 0.5) / 8
        for z in (zf - 0.1, -0.5 - D / 2 + 0.1): m.box((x, 0.3 + H + 0.2, z), (0.38, 0.4, 0.22), 'fieldstone', det=1 if i % 2 == 0 else 0)
    for s in (-1, 1):
        tx = s * (W / 2 + 0.1)
        m.box((tx, 2.2, zf - 0.1), (1.3, 4.4, 1.3), 'stone', det=2, bevel=0.03)
        for dx in (-0.45, 0.0, 0.45):
            for dz in (-0.45, 0.45): m.box((tx + dx, 4.55, zf - 0.1 + dz), (0.28, 0.3, 0.28), 'stone', det=1 if dx == 0 else 0)
        m.box((tx, 4.42, zf - 0.1), (1.1, 0.06, 1.1), 'tin', det=0)
        for fy in (1.5, 3.2): m.window((tx, fy, zf + 0.56), 0, 0.16, 0.6, 'stone', det=0, sill=False)
        m.window((tx + s * 0.66, 2.6, zf - 0.1), s * pi / 2, 0.16, 0.6, 'stone', det=0, sill=False)
        for z in (-1.6, -0.4): m.window((s * (W / 2 + 0.01), 1.9, z), s * pi / 2, 0.18, 0.7, 'stone', det=0, sill=False)
    # sally port: an arched gate with iron studded doors, the state colours above
    m.door((0, 0.3, zf + 0.01), 0, 1.3, 1.9, 'darkwood', 'stone')
    m.box((0, 2.3, zf + 0.06), (1.7, 0.22, 0.14), 'stone', det=1)
    for x in (-0.3, 0.0, 0.3):
        for y in (0.8, 1.4): m.box((x, y, zf + 0.06), (0.06, 0.06, 0.03), 'iron', det=0)
    m.box((0, 3.0, zf + 0.06), (1.8, 0.4, 0.06), 'team', det=1)
    m.box((0, 3.0, zf + 0.1), (1.4, 0.06, 0.02), 'white', det=0)
    for x in (-1.6, -0.9, 0.9, 1.6): m.window((x, 2.1, zf + 0.01), 0, 0.18, 0.7, 'stone', det=1 if abs(x) < 1 else 0, sill=False)
    for x in (-1.6, 0.0, 1.6): m.window((x, 2.1, -0.5 - D / 2 - 0.01), pi, 0.18, 0.7, 'stone', det=0, sill=False)
    m.flag(-W / 2 - 0.1, 4.7, zf - 0.1, 2.6, det=2, size=(1.0, 0.65))
    # a stack of powder kegs and a mounting block
    for k, (dx, dz) in enumerate(((0.0, 0.0), (0.55, 0.1), (0.27, 0.05))): m.barrel(2.2 + dx, 0.0 if k < 2 else 0.62, zf + 1.4 + dz, 0.6)
    m.box((-2.2, 0.25, zf + 1.3), (0.7, 0.5, 0.5), 'stone', det=0)


@building('house_outsider')
def house_outsider(m):
    # Dogtrot cabin: two hewn-log pens under one roof with an open breezeway between them, a long front porch, stick
    # and clay chimneys at both ends and a water bucket shelf in the breezeway.
    D, H = 2.3, 1.75
    for cx in (-1.2, 1.2):
        z0, z1 = -0.15 - D / 2, -0.15 + D / 2
        for z in (z0, z1): log_wall(m, (cx - 0.65, z), (cx + 0.65, z), H + 0.2, r=0.16)
        for x in (cx - 0.65, cx + 0.65): log_wall(m, (x, z0), (x, z1), H + 0.2, r=0.16)
        m.box((cx, 0.2 + H / 2, -0.15), (1.2, H, D - 0.15), 'darkwood', det=1)
        m.door((cx + (0.66 if cx < 0 else -0.66), 0.25, -0.15), pi / 2 if cx < 0 else -pi / 2, 0.6, 1.4, 'plank', 'darkwood', det=0)
        m.window((cx, 1.15, z1 + 0.1), 0, 0.42, 0.45, 'darkwood', shutters='plank', det=1 if cx < 0 else 0)
        m.window((cx, 1.15, z0 - 0.1), pi, 0.42, 0.45, 'darkwood', det=0)
    m.box((0, 0.22, -0.15), (1.1, 0.06, D), 'plank', det=1)                   # breezeway floor
    m.box((0, 1.0, -0.6), (0.9, 0.05, 0.3), 'plank', det=0)                  # bucket shelf
    m.cyl((0.2, 1.15, -0.6), 0.12, 0.1, 0.22, 'wood', 8, det=0)
    m.gable_roof((0, 0.2 + H, -0.15), 3.9, D + 0.5, 0.95, 'shingle', rows=4, ends=(D / 2 + 0.15, 3.6), endmat='oldwood')
    porch(m, 3.7, 0.8, -0.15 + D / 2 + 0.1, 0.18, posts=4, roofmat='shingle', postmat='oldwood', h=1.55)
    for s in (-1, 1):
        cx = s * 1.98
        m.box((cx, 0.9, -0.15), (0.45, 1.8, 0.7), 'fieldstone', det=1)
        m.box((cx, 2.4, -0.15), (0.34, 1.3, 0.4), 'clay', det=1, top=(0.8, 0.8))
    m.barrel(1.7, 0.0, 1.45, 0.6); m.box((-1.6, 0.3, 1.5), (0.6, 0.12, 0.3), 'oldwood', det=0)
