# Tombstone: House Divided - 3.8 the railroad victory: Locomotive Works (a roundhouse with a turntable and a water tower),
# heavy steel rail on a stone ballast bed, and the through train (a lodestar locomotive, its tender and two cars).
# Track and train run along local x (front of the train at +x), as the 3.3 track does. Game coords: x right, y up.
import math
from math import pi
from buildings import building
from works33 import L, G


def wheel(m, x, y, z, r, det=1, spokes=True):
    m.cyl((x, y, z), r, r, 0.12, 'iron', 14 if r > 0.4 else 10, axis='z', det=det)
    m.cyl((x, y, z), r * 0.2, r * 0.2, 0.16, 'brass', 6, axis='z', det=0)
    if spokes and r > 0.4:
        for k in range(4):
            a = k * pi / 4
            m.box((x, y, z + (0.07 if z > 0 else -0.07)), (r * 1.8, 0.05, 0.02), 'team', det=0, rot=(0, 0, a))


@building('rail_heavy')
def rail_heavy(m):
    # heavy steel rail: taller T rails on tie plates, seven ties closer together, a crushed-stone ballast shoulder
    m.box((0, 0.08, 0), (L, 0.2, 2.5), 'fieldstone', det=0, top=(1, 0.82), jit=m.tone(0.05))
    m.box((0, 0.025, 0), (L, 0.05, 2.9), 'stone', det=1, top=(1, 0.9))
    for i in range(7):
        x = -L / 2 + 0.2 + i * (L - 0.4) / 6
        m.box((x, 0.21, 0), (0.22, 0.13, 2.0), 'darkwood', det=1 if i % 3 == 0 else 2, jit=m.tone(0.06))
        for s in (-1, 1): m.box((x, 0.285, s * G), (0.2, 0.02, 0.24), 'iron', det=2)
    for s in (-1, 1):
        m.box((0, 0.33, s * G), (L, 0.1, 0.05), 'iron', det=0)
        m.box((0, 0.39, s * G), (L, 0.04, 0.12), 'tin', det=1)
        m.box((0, 0.3, s * G), (L, 0.03, 0.14), 'iron', det=2)


@building('loco')
def loco_works(m):
    # A brick roundhouse: a quarter circle of five engine stalls with arched doors facing a turntable pit, a monitor roof
    # with smoke jacks, a tall water tower on iron legs, a coaling stage, a lodestar-glass furnace glow in the stalls.
    m.stone_footing(10.6, 10.0, 0.35, mat='stone')
    cx, cz, R0, R1 = -3.6, -3.4, 2.6, 7.4     # the arc's centre is behind and left; stalls face the turntable
    n = 5
    for i in range(n):
        a0, a1 = (i / n) * pi / 2, ((i + 1) / n) * pi / 2
        am = (a0 + a1) / 2
        ux, uz = math.cos(am), math.sin(am)
        mx, mz = cx + ux * (R0 + R1) / 2, cz + uz * (R0 + R1) / 2
        ry = math.atan2(ux, uz)
        w = (R0 + R1) / 2 * (a1 - a0) + 0.05
        m.box((mx, 0.35 + 1.6, mz), (w, 3.2, R1 - R0), 'brick', det=2, rot=(0, ry, 0), bevel=0.02)
        m.box((mx, 3.65, mz), (w + 0.1, 0.18, R1 - R0 + 0.2), 'cream', det=1, rot=(0, ry, 0))
        # sloped roof down to the outer wall, a monitor strip with a smoke jack per stall
        m.box((mx, 3.95, mz), (w + 0.1, 0.45, R1 - R0 + 0.3), 'slate', det=2, rot=(0, ry, 0), top=(1, 0.55))
        jx, jz = cx + ux * (R0 + 1.4), cz + uz * (R0 + 1.4)
        m.cyl((jx, 4.6, jz), 0.22, 0.3, 0.9, 'iron', 8, det=1 if i % 2 == 0 else 0)
        # the arched door on the inner face (toward the turntable), lit from inside
        dx, dz = cx + ux * (R0 - 0.02), cz + uz * (R0 - 0.02)
        ry_in = math.atan2(-ux, -uz)
        m.box((dx, 0.35 + 1.25, dz), (1.5, 2.5, 0.06), 'darkwood', det=1, rot=(0, ry_in, 0))
        m.box((dx - ux * 0.02, 1.6, dz - uz * 0.02), (0.5, 0.8, 0.04), 'moon' if i == 2 else 'lamp', det=0, rot=(0, ry_in, 0))
        m.cyl((dx, 2.85, dz), 0.78, 0.78, 0.08, 'cream', 10, axis='z', det=0, rot=(0, ry_in, 0))
        wx, wz = cx + ux * (R1 + 0.01), cz + uz * (R1 + 0.01)
        m.window((wx, 2.0, wz), math.atan2(ux, uz), 0.55, 1.0, 'cream', det=1 if i in (1, 3) else 0)
    # the turntable: a round pit with a deck and a short length of track
    tx, tz = 2.2, 2.0
    m.cyl((tx, 0.2, tz), 2.3, 2.3, 0.3, 'stone', 20, det=2)
    m.cyl((tx, 0.33, tz), 2.1, 2.1, 0.06, 'earth', 18, det=1)
    m.box((tx, 0.42, tz), (4.3, 0.12, 0.9), 'darkwood', det=1, rot=(0, -0.6, 0))
    for s in (-1, 1): m.box((tx + math.sin(-0.6) * s * G, 0.52, tz + math.cos(-0.6) * s * G), (4.3, 0.06, 0.08), 'tin', det=1, rot=(0, -0.6, 0))
    for i in range(5):
        a = (i + 0.5) / 5 * pi / 2
        ux, uz = math.cos(a), math.sin(a)
        p0 = (cx + ux * (R0 - 0.1), cz + uz * (R0 - 0.1)); p1 = (tx - ux * 2.0, tz - uz * 2.0)
        d = math.hypot(p1[0] - p0[0], p1[1] - p0[1]); ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
        if d > 0.3:
            m.box(((p0[0] + p1[0]) / 2, 0.38, (p0[1] + p1[1]) / 2), (d, 0.08, 1.7), 'oldwood', det=0, rot=(0, -ang, 0))
    # water tower on iron legs, with a spout
    wx, wz = 4.2, -2.6
    for sx in (-1, 1):
        for sz in (-1, 1): m.rod((wx + sx * 0.8, 0.35, wz + sz * 0.8), (wx + sx * 0.6, 4.2, wz + sz * 0.6), 0.08, 'iron', 5, det=1)
    m.cyl((wx, 5.2, wz), 1.2, 1.2, 2.0, 'wood', 14, det=2)
    for y in (4.5, 5.2, 5.9): m.cyl((wx, y, wz), 1.23, 1.23, 0.06, 'iron', 14, det=0, caps=False)
    m.cone((wx, 6.6, wz), 1.35, 0.8, 'shingle', 14, det=2)
    m.rod((wx - 1.1, 4.6, wz + 0.2), (wx - 2.0, 4.0, wz + 0.9), 0.1, 'iron', 6, det=1)
    # coaling stage: a timber trestle with heaped lodestar coal glinting blue
    m.box((4.3, 1.3, 1.6), (1.4, 0.2, 2.4), 'oldwood', det=1)
    for sx in (-1, 1):
        for sz in (-1, 1): m.box((4.3 + sx * 0.55, 0.8, 1.6 + sz * 1.0), (0.15, 1.0, 0.15), 'wood', det=1)
    m.box((4.3, 1.65, 1.6), (1.2, 0.5, 2.1), 'black', det=1, top=(0.6, 0.8))
    for k in range(4): m.box((3.9 + k * 0.25, 1.95, 1.0 + k * 0.35), (0.16, 0.1, 0.12), 'moon', det=0)
    m.flag(-4.8, 0.35, 4.4, 3.2, det=1, size=(0.9, 0.55))
    m.barrel(1.0, 0.35, 4.3, 0.6); m.barrel(1.5, 0.35, 4.5, 0.6); m.crate(0.3, 0.35, 4.4, 0.6, 0.3)


@building('train_loco')
def train_loco(m):
    # A 4-4-0 locomotive re-made for the new world: a long boiler banded in brass with a lodestar firebox glowing
    # moonglass blue, a diamond stack, a cowcatcher, a cab with the power's colours, and the bell and headlamp.
    y0 = 0.45
    m.box((0, y0 + 0.25, 0), (4.6, 0.3, 1.3), 'iron', det=2)                                   # frame
    m.cyl((0.4, y0 + 1.2, 0), 0.62, 0.62, 3.4, 'iron', 16, axis='x', det=2)                     # boiler
    for x in (-0.8, 0.2, 1.2, 2.0): m.cyl((x, y0 + 1.2, 0), 0.65, 0.65, 0.08, 'brass', 16, axis='x', det=1 if x > 0 else 0, caps=False)
    m.cyl((2.12, y0 + 1.2, 0), 0.58, 0.58, 0.06, 'brass', 14, axis='x', det=1)                  # smokebox door
    m.cyl((1.4, y0 + 2.05, 0), 0.16, 0.2, 0.6, 'iron', 10, det=2)                               # stack
    m.cone((1.4, y0 + 2.55, 0), 0.42, 0.45, 'iron', 10, det=2, rot=(pi, 0, 0))
    m.cone((1.4, y0 + 2.62, 0), 0.42, 0.25, 'iron', 10, det=1)
    m.cyl((0.4, y0 + 1.95, 0), 0.2, 0.22, 0.3, 'brass', 10, det=1)                              # sand dome
    m.cyl((-0.4, y0 + 1.95, 0), 0.22, 0.24, 0.34, 'moon', 10, det=1)                            # lodestar dome
    m.box((2.05, y0 + 1.95, 0), (0.3, 0.4, 0.4), 'brass', det=1)                                # headlamp
    m.box((2.21, y0 + 1.95, 0), (0.03, 0.24, 0.24), 'lamp', det=1)
    m.cyl((0.9, y0 + 2.05, 0), 0.12, 0.16, 0.2, 'gold', 8, det=0)                               # bell
    # cab
    m.box((-1.75, y0 + 1.5, 0), (1.2, 1.7, 1.55), 'team', det=2, bevel=0.02)
    m.box((-1.75, y0 + 2.45, 0), (1.45, 0.12, 1.75), 'darkwood', det=1, top=(0.9, 1))
    for s in (-1, 1): m.window((-1.75, y0 + 1.85, s * 0.785), 0 if s > 0 else pi, 0.5, 0.45, 'darkwood', det=1, sill=False)
    m.box((-1.25, y0 + 1.1, 0), (0.15, 0.5, 0.9), 'moon', det=1)                                # firebox glow
    # cowcatcher
    m.box((2.55, y0 - 0.05, 0), (0.6, 0.5, 1.25), 'iron', det=2, top=(0.25, 0.9), tshift=(-0.22, 0))
    # wheels: two pairs of big drivers, a leading truck of four small wheels
    for s in (-1, 1):
        for x in (-0.9, 0.35): wheel(m, x, 0.62, s * 0.66, 0.62, det=2)
        for x in (1.45, 2.0): wheel(m, x, 0.33, s * 0.66, 0.33, det=1, spokes=False)
        m.box((-0.27, 0.62, s * 0.76), (1.35, 0.07, 0.05), 'tin', det=1)                        # side rod
        m.cyl((1.75, 0.95, s * 0.6), 0.16, 0.16, 0.6, 'iron', 8, axis='x', det=1)               # cylinder


@building('train_tender')
def train_tender(m):
    y0 = 0.45
    m.box((0, y0 + 0.25, 0), (3.2, 0.25, 1.4), 'iron', det=2)
    m.box((0, y0 + 0.95, 0), (3.2, 1.2, 1.55), 'team', det=2, bevel=0.02)
    m.box((0, y0 + 1.56, 0), (3.25, 0.06, 1.6), 'darkwood', det=1)
    m.box((0.5, y0 + 1.7, 0), (1.8, 0.35, 1.2), 'black', det=1, top=(0.7, 0.7))               # lodestar coal
    for k in range(5): m.box((0.0 + k * 0.25, y0 + 1.9, -0.3 + k * 0.15), (0.14, 0.09, 0.12), 'moon', det=0)
    m.box((-1.2, y0 + 1.75, 0), (0.6, 0.35, 1.3), 'iron', det=1)                               # water hatch
    for s in (-1, 1):
        for x in (-1.0, -0.5, 0.5, 1.0): wheel(m, x, 0.33, s * 0.66, 0.33, det=1 if abs(x) > 0.6 else 0, spokes=False)


@building('train_car')
def train_car(m):
    # a passenger car: clerestory roof, a row of windows lit warm, end platforms with railings, the line's name board
    y0 = 0.45
    m.box((0, y0 + 0.25, 0), (5.2, 0.22, 1.35), 'iron', det=2)
    m.box((0, y0 + 1.15, 0), (4.8, 1.5, 1.6), 'darkwood', det=2, bevel=0.02)
    m.box((0, y0 + 1.95, 0), (5.0, 0.12, 1.75), 'slate', det=1)
    m.box((0, y0 + 2.12, 0), (4.4, 0.22, 0.9), 'slate', det=1)
    m.box((0, y0 + 1.75, 0), (4.82, 0.12, 1.62), 'team', det=1)
    for s in (-1, 1):
        for i in range(6): m.box((-1.9 + i * 0.76, y0 + 1.25, s * 0.805), (0.42, 0.5, 0.03), 'lamp', det=1 if i % 2 == 0 else 0)
        for x in (-1.6, 1.6): wheel(m, x, 0.33, s * 0.66, 0.33, det=1, spokes=False)
        for x in (-2.3, 2.3): m.box((x, y0 + 0.8, s * 0.6), (0.4, 0.04, 0.04), 'iron', det=0)
    for x in (-2.5, 2.5): m.box((x, y0 + 0.4, 0), (0.4, 0.1, 1.3), 'oldwood', det=1)
