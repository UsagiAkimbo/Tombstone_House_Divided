# Tombstone: House Divided - 3.7 research buildings for the Free Play tech tree (src/techtree.js): the Observatory and
# the Galvanic Laboratory. Both make research points. Game coords: x right, y up, +z front. Windows built with
# m.window() become window posts (tools/pack_interiors.mjs), so both can be held in a fight.
import math
from math import pi
from buildings import building, steps


def dome(m, c, r, h, mat='copper', bands=4, seg=16, det=2, slit=None):
    # a dome from stacked bands (a quarter ellipse), optional observing slit (a dark strip with a shutter) facing +z
    x, y, z = c
    for i in range(bands):
        a0, a1 = i / bands * pi / 2, (i + 1) / bands * pi / 2
        r0, r1 = r * math.cos(a0), r * math.cos(a1)
        y0, y1 = h * math.sin(a0), h * math.sin(a1)
        m.cyl((x, y + (y0 + y1) / 2, z), r0, max(r1, 0.04), y1 - y0, mat, seg if det >= 1 else 10, det=det if i < bands - 1 else max(0, det - 1))
    if slit:
        w = slit
        for i in range(bands):
            a0 = (i + 0.5) / bands * pi / 2
            rr, yy = r * math.cos(a0), h * math.sin(a0)
            m.box((x, y + yy, z + rr * 0.99), (w, h / bands * 1.35, 0.06), 'black', det=1, rot=(-a0, 0, 0))
        m.box((x + w * 0.85, y + h * 0.55, z + r * 0.62), (0.08, h * 0.9, 0.08), 'iron', det=0, rot=(-0.7, 0, 0))


@building('observatory')
def observatory(m):
    # A domed observatory on a stone drum: a copper dome on a rotating ring with its slit open and a long brass
    # telescope pointing up at the changed sky, a moonglass lens glowing at its eye end. A two-storey brick wing for the
    # observers with a gallery of windows, a weather mast with an anemometer and a moonglass light on the gallery rail.
    m.stone_footing(7.0, 5.6, 0.4, mat='stone')
    # drum: a round stone tower
    m.cyl((-0.9, 0.4 + 1.9, -0.3), 2.1, 2.0, 3.8, 'stone', 18, det=2, bevel=0.02)
    m.cyl((-0.9, 4.25, -0.3), 2.25, 2.25, 0.2, 'cream', 18, det=1)
    m.cyl((-0.9, 4.45, -0.3), 2.05, 2.05, 0.2, 'iron', 16, det=1)      # the turning ring
    dome(m, (-0.9, 4.55, -0.3), 2.0, 2.0, 'copper', bands=5, seg=18, slit=0.55)
    m.cyl((-0.9, 6.6, -0.3), 0.12, 0.08, 0.3, 'brass', 8, det=1)
    # the telescope through the slit
    m.rod((-0.9, 5.0, -0.6), (-0.9, 7.0, 1.6), 0.24, 'brass', 10, det=1)
    m.rod((-0.9, 7.0, 1.6), (-0.9, 7.35, 1.98), 0.3, 'darkwood', 10, det=1)
    m.cyl((-0.9, 7.45, 2.08), 0.2, 0.2, 0.06, 'moon', 10, axis='z', det=1, rot=(0.83, 0, 0))
    for i in range(3): m.cyl((-0.9, 5.4 + i * 0.6, -0.15 + i * 0.66), 0.27, 0.27, 0.08, 'iron', 10, axis='z', det=0, rot=(0.83, 0, 0))
    # drum windows (lancet slits) and a door
    for a in (0.4, 1.3, 2.4, -0.5, -1.4):
        cx, cz = -0.9 + math.sin(a) * 2.06, -0.3 + math.cos(a) * 2.06
        m.window((cx, 2.9, cz), a, 0.3, 0.9, 'cream', det=1 if abs(a) < 1 else 0, sill=False)
    m.door((-0.9 + math.sin(0.0) * 2.05, 0.45, -0.3 + 2.05), 0, 0.9, 1.7, 'darkwood', 'cream')
    steps(m, -0.9, 1.9, 1.4, n=2, rise=0.14, run=0.28)
    # observers' wing: brick, two storeys, hipped roof
    m.box((2.05, 0.4 + 1.65, -0.6), (2.6, 3.3, 3.4), 'brick', det=2, bevel=0.03)
    m.box((2.05, 2.05, -0.6), (2.68, 0.1, 3.48), 'cream', det=1)
    m.hip_roof((2.05, 3.7, -0.6), 2.9, 3.7, 1.0, 'slate')
    m.chimney(2.6, 3.7, -1.6, 1.2)
    for z in (-1.6, -0.6, 0.4):
        m.window((3.36, 1.25, z), pi / 2, 0.45, 0.75, 'cream', det=1 if z > -1 else 0)
        m.window((3.36, 2.85, z), pi / 2, 0.45, 0.7, 'cream', det=0)
    for x in (1.5, 2.6): m.window((x, 1.25, 1.11), 0, 0.45, 0.75, 'cream', det=1); m.window((x, 2.85, 1.11), 0, 0.45, 0.7, 'cream', det=0)
    for x in (1.5, 2.6): m.window((x, 2.85, -2.31), pi, 0.45, 0.7, 'cream', det=0)
    m.door((2.05, 0.45, 1.11), 0, 0.8, 1.6, 'darkwood', 'cream')
    # gallery round the drum at the dome's foot, with a rail and a moonglass lamp
    m.cyl((-0.9, 4.1, -0.3), 2.6, 2.6, 0.1, 'darkwood', 18, det=1)
    for i in range(16):
        a = i / 16 * 2 * pi
        m.rod((-0.9 + math.sin(a) * 2.55, 4.15, -0.3 + math.cos(a) * 2.55), (-0.9 + math.sin(a) * 2.55, 4.7, -0.3 + math.cos(a) * 2.55), 0.025, 'iron', 4, det=0 if i % 2 else 1)
    m.cyl((-0.9, 4.7, -0.3), 2.56, 2.56, 0.04, 'iron', 18, det=1, caps=False)
    m.cyl((-3.4, 4.95, 0.3), 0.12, 0.12, 0.3, 'moon', 8, det=1)
    # weather mast with a cup anemometer
    m.rod((3.0, 4.3, -1.9), (3.0, 7.2, -1.9), 0.05, 'iron', 6, det=1)
    for a in range(3):
        aa = a * 2 * pi / 3
        m.rod((3.0, 7.0, -1.9), (3.0 + math.cos(aa) * 0.45, 7.0, -1.9 + math.sin(aa) * 0.45), 0.02, 'iron', 4, det=0)
        m.cyl((3.0 + math.cos(aa) * 0.45, 7.0, -1.9 + math.sin(aa) * 0.45), 0.09, 0.05, 0.12, 'brass', 6, det=0)
    m.flag(-3.3, 0.4, 1.6, 3.4, det=1, size=(0.9, 0.55))
    m.crate(1.2, 0.4, 2.0, 0.55, 0.3); m.crate(1.75, 0.4, 2.15, 0.45, -0.2)


@building('galvlab')
def galvlab(m):
    # Galvanic Laboratory: a long brick workshop with a monitor roof of skylights, a tall iron tower with a Tesla-style
    # coil and a crown of lightning rods, Leyden jars glowing violet and moonglass-blue in racks along the front, copper
    # cables slung on poles, a water-wheel race for power at the side, and a lightning-blackened sign over the door.
    W, D = 6.4, 4.0
    m.stone_footing(W + 0.6, D + 0.6, 0.4)
    m.box((0, 0.4 + 1.6, -0.4), (W, 3.2, D), 'brick', det=2, bevel=0.03)
    m.box((0, 3.65, -0.4), (W + 0.2, 0.18, D + 0.2), 'cream', det=1)
    m.gable_roof((0, 3.7, -0.4), W + 0.3, D + 0.4, 0.9, 'tin', rows=3, ends=(D / 2, W), endmat='brick')
    # monitor: a raised strip of skylights along the ridge
    m.box((0, 4.75, -0.4), (W - 1.2, 0.7, 1.1), 'darkwood', det=1)
    for x in (-2.0, -1.0, 0.0, 1.0, 2.0):
        m.box((x, 4.75, 0.17), (0.7, 0.45, 0.05), 'moon', det=1 if x == 0 else 0)
        m.box((x, 4.75, -0.97), (0.7, 0.45, 0.05), 'moon', det=0)
    m.box((0, 5.15, -0.4), (W - 1.0, 0.1, 1.4), 'tin', det=1)
    # front: tall arched windows, door, sign
    zf = -0.4 + D / 2
    for x in (-2.4, -1.2, 1.2, 2.4):
        m.window((x, 1.55, zf + 0.01), 0, 0.6, 1.3, 'cream', det=1)
        m.cyl((x, 2.25, zf + 0.02), 0.34, 0.34, 0.06, 'cream', 8, axis='z', det=0)
    m.door((0, 0.4, zf + 0.01), 0, 1.2, 2.0, 'darkwood', 'cream')
    m.box((0, 3.0, zf + 0.06), (2.6, 0.5, 0.06), 'black', det=1)
    m.box((0, 3.0, zf + 0.1), (2.2, 0.08, 0.02), 'moon', det=1)
    steps(m, 0, zf, 1.6, n=2, rise=0.15, run=0.3)
    for s in (-1, 1):
        for z in (-1.6, -0.2):
            m.window((s * (W / 2 + 0.01), 1.55, z), s * pi / 2, 0.55, 1.2, 'cream', det=0)
    for x in (-2.0, 0.0, 2.0): m.window((x, 1.55, -0.4 - D / 2 - 0.01), pi, 0.55, 1.2, 'cream', det=0)
    # Leyden jar racks along the front
    for k, x in enumerate((-2.9, -1.8, 1.8, 2.9)):
        m.box((x, 0.75, zf + 0.55), (0.9, 0.7, 0.5), 'darkwood', det=1 if k % 2 else 0)
        for j in range(3):
            jx = x - 0.28 + j * 0.28
            m.cyl((jx, 1.25, zf + 0.55), 0.1, 0.1, 0.32, 'violet' if (j + k) % 2 else 'moon', 8, det=0 if j else 1)
            m.cyl((jx, 1.45, zf + 0.55), 0.03, 0.03, 0.12, 'brass', 4, det=0)
    # the coil tower at the back corner
    tx, tz = -2.4, -2.2
    for sx in (-1, 1):
        for sz in (-1, 1):
            m.rod((tx + sx * 0.75, 0.4, tz + sz * 0.75), (tx + sx * 0.25, 7.6, tz + sz * 0.25), 0.07, 'iron', 5, det=1)
    for i, y in enumerate((1.8, 3.4, 5.0, 6.4)):
        w = 0.75 - (y - 0.4) / 7.2 * 0.5
        for sz in (-1, 1): m.box((tx, y, tz + sz * w), (w * 2, 0.05, 0.05), 'iron', det=0 if i % 2 else 1)
        for sx in (-1, 1): m.box((tx + sx * w, y, tz), (0.05, 0.05, w * 2), 'iron', det=0)
    m.cyl((tx, 8.0, tz), 0.35, 0.35, 0.9, 'copper', 10, det=1)                 # the coil
    for i in range(5): m.cyl((tx, 7.65 + i * 0.18, tz), 0.38, 0.38, 0.04, 'brass', 10, det=0, caps=False)
    m.cyl((tx, 8.75, tz), 0.55, 0.55, 0.3, 'tin', 14, det=1)                    # the torus cap (a fat ring)
    m.cyl((tx, 8.75, tz), 0.2, 0.2, 0.32, 'moon', 8, det=1)
    for a in range(6):
        aa = a * pi / 3
        m.rod((tx + math.cos(aa) * 0.4, 8.85, tz + math.sin(aa) * 0.4), (tx + math.cos(aa) * 0.62, 9.7, tz + math.sin(aa) * 0.62), 0.025, 'brass', 4, det=1 if a % 2 == 0 else 0)
    # cables on poles from the tower to the shop roof, and to a pole by the door
    m.rod((tx + 0.3, 6.8, tz + 0.2), (-2.2, 5.1, -0.9), 0.03, 'copper', 4, det=1)
    m.rod((-1.0, 5.1, 0.15), (2.6, 3.6, 2.4), 0.03, 'copper', 4, det=0)
    m.rod((2.6, 0.4, 2.4), (2.6, 3.7, 2.4), 0.07, 'wood', 6, det=1)
    m.box((2.6, 3.55, 2.4), (0.6, 0.06, 0.08), 'wood', det=0)
    # water race and a small overshot wheel on the right side for power
    m.box((W / 2 + 0.9, 0.55, -0.6), (0.7, 0.3, 3.2), 'oldwood', det=1)
    m.cyl((W / 2 + 0.55, 1.4, -0.9), 1.05, 1.05, 0.35, 'wood', 14, axis='x', det=1)
    for i in range(8):
        a = i / 8 * 2 * pi
        m.box((W / 2 + 0.55, 1.4 + math.sin(a) * 0.95, -0.9 + math.cos(a) * 0.95), (0.4, 0.06, 0.22), 'oldwood', det=0, rot=(a, 0, 0))
    m.cyl((W / 2 + 0.55, 1.4, -0.9), 0.14, 0.14, 0.5, 'iron', 8, axis='x', det=0)
    m.barrel(-W / 2 - 0.7, 0.4, 1.0, 0.65, mat='wood')
    m.crate(-W / 2 - 0.7, 0.4, 0.2, 0.55, 0.4)
