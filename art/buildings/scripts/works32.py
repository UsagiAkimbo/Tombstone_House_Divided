# Ashes to Ashes: Dead Reckoning - 3.2 cultural buildings for Free Play: the Opera House and the Military Lyceum.
# Both make renown, and renown brings exceptional individuals (src/notables.js). Game coords: x right, y up, +z front.
# Windows built with m.window() become window posts (tools/pack_interiors.mjs), so both can be held in a fight.
import math
from math import pi
from buildings import building, steps
from works import face

@building('opera')
def opera(m):
    # Brick opera house: a tall temple front with four columns, a pediment with a gilt lyre, arched windows down both
    # sides, a fly tower rising behind the roof (the stage house), playbill boards and gas lamps at the doors.
    W, D, H = 6.4, 7.0, 4.6
    m.stone_footing(W + 0.6, D + 0.4, 0.4)
    m.box((0, 0.4 + H / 2, -0.3), (W, H, D), 'brick', det=2, bevel=0.04)
    m.box((0, 0.4 + H + 0.1, -0.3), (W + 0.2, 0.2, D + 0.2), 'cream', det=1)
    m.box((0, 2.6, -0.3), (W + 0.06, 0.12, D + 0.06), 'cream', det=1)                  # string course between floors
    m.gable_roof((0, 0.4 + H + 0.2, -0.3), D + 0.5, W + 0.4, 1.4, 'slate', rows=4, ry=pi / 2, ends=(W / 2, D), endmat='brick')  # ridge front to back
    # fly tower over the stage at the back
    m.box((0, 0.4 + H + 1.6, -2.6), (4.4, 3.2, 2.2), 'darkbrick', det=2, bevel=0.03)
    m.box((0, 0.4 + H + 3.25, -2.6), (4.6, 0.18, 2.4), 'cream', det=1)
    m.gable_roof((0, 0.4 + H + 3.34, -2.6), 4.7, 2.5, 0.7, 'slate', rows=2, ends=(1.0, 4.4), endmat='darkbrick')
    for x in (-1.2, 1.2): m.window((x, 0.4 + H + 1.9, -1.49), 0, 0.5, 0.7, 'cream', det=0)
    # temple front: portico, columns, pediment, lyre
    zf = D / 2 - 0.3
    m.box((0, 0.5, zf + 1.0), (W - 0.6, 0.2, 2.0), 'stone', det=2)
    steps(m, 0, zf + 2.0, W - 1.4, n=3, rise=0.14, run=0.28)
    for x in (-2.2, -0.75, 0.75, 2.2):
        m.cyl((x, 0.6 + 1.85, zf + 1.65), 0.2, 0.17, 3.7, 'white', 10, det=1, mindet=0)
        m.box((x, 0.62, zf + 1.65), (0.48, 0.12, 0.48), 'stone', det=0)
        m.box((x, 4.35, zf + 1.65), (0.48, 0.14, 0.48), 'cream', det=0)
    m.box((0, 4.55, zf + 1.0), (W - 0.4, 0.3, 2.15), 'cream', det=2)
    m.prism([(-(W - 0.4) / 2, 0), ((W - 0.4) / 2, 0), (0, 1.25)], 2.15, (0, 4.7, zf + 1.0), 'white', det=2)
    m.box((0, 4.62, zf + 2.09), (W - 0.6, 0.12, 0.04), 'team', det=1)
    # the lyre in the pediment: two gilt horns and strings
    for s in (-1, 1):
        m.rod((s * 0.18, 4.95, zf + 2.1), (s * 0.36, 5.55, zf + 2.1), 0.05, 'gold', 5, det=1)
    m.rod((-0.36, 5.55, zf + 2.1), (0.36, 5.55, zf + 2.1), 0.04, 'gold', 5, det=1)
    for i in range(4): m.rod((-0.12 + i * 0.08, 4.98, zf + 2.11), (-0.18 + i * 0.12, 5.53, zf + 2.11), 0.01, 'gold', 3, det=0)
    # three tall doors under the portico, playbills between them, lamps
    for x in (-1.5, 0.0, 1.5): m.door((x, 0.6, zf + 0.01), 0, 0.95, 2.1, 'darkwood', 'cream')
    for x in (-0.75, 0.75): m.box((x, 1.5, zf + 0.04), (0.45, 0.75, 0.03), 'paper', det=0)
    for x in (-2.6, 2.6): m.lantern(x, 2.4, zf + 1.65)
    for x in (-1.6, 0.0, 1.6): m.window((x, 3.4, zf + 0.01), 0, 0.6, 1.0, 'cream', det=1)
    # arched windows down both sides, two floors
    for s in (-1, 1):
        for z in (-2.6, -1.0, 0.6, 2.0):
            m.window((s * (W / 2 + 0.01), 1.6, z), s * pi / 2, 0.55, 1.1, 'cream', det=1 if z > 0 else 0)
            m.window((s * (W / 2 + 0.01), 3.6, z), s * pi / 2, 0.5, 0.9, 'cream', det=0)
            m.cyl((s * (W / 2 + 0.02), 2.2, z), 0.3, 0.3, 0.06, 'cream', 8, axis='x', det=0)   # arch heads
    for x in (-2.0, 2.0): m.window((x, 1.6, -D / 2 - 0.31), pi, 0.55, 0.9, 'cream', det=0)
    m.door((2.6, 0.4, -D / 2 - 0.31), pi, 0.9, 1.8, 'darkwood', 'cream')                # stage door
    m.flag(0, 0.4 + H + 3.6, -2.6, h=1.6)
    m.chimney(-2.6, 0.4 + H, -2.8, 1.2, 'brick', 0.45)
    # the boxes inside: upper side windows get the best view (handled by the post kinds), a cellar under the stage
    for x in (-1.2, 0.0, 1.2): m.post(x, 0.0, -2.6, 0, 1, 'shelter', sec=3)

@building('lyceum')
def lyceum(m):
    # Military lyceum: a two-storey limestone hall with a bell tower over the entrance, a parade ground with a flagstaff
    # and a field gun kept for drill, a map room lit by a row of dormers, and a powder room under the hall.
    W, D, H = 7.2, 5.0, 4.2
    m.stone_footing(W + 0.5, D + 0.5, 0.35)
    m.box((0, 0.35 + H / 2, -0.6), (W, H, D), 'stone', det=2, bevel=0.05)
    m.box((0, 0.35 + H + 0.1, -0.6), (W + 0.25, 0.2, D + 0.25), 'mortar', det=1)
    m.box((0, 2.3, -0.6), (W + 0.06, 0.1, D + 0.06), 'mortar', det=1)
    m.hip_roof((0, 0.35 + H + 0.2, -0.6), W + 0.4, D + 0.4, 1.3, 'slate')
    for x in (-2.2, 0.0, 2.2):   # dormers of the map room
        m.box((x, 0.35 + H + 0.75, -0.6 + D / 2 - 0.25), (0.8, 0.7, 0.6), 'cream', det=1)
        m.window((x, 0.35 + H + 0.75, -0.6 + D / 2 + 0.06), 0, 0.45, 0.45, 'cream', det=0)
    zf = -0.6 + D / 2
    # windows: two floors round the hall
    for x in (-2.8, -1.6, 1.6, 2.8):
        m.window((x, 1.4, zf + 0.01), 0, 0.55, 0.85, 'cream', det=1)
        m.window((x, 3.4, zf + 0.01), 0, 0.55, 0.85, 'cream', det=0)
        m.window((x, 1.4, -0.6 - D / 2 - 0.01), pi, 0.55, 0.85, 'cream', det=0)
        m.window((x, 3.4, -0.6 - D / 2 - 0.01), pi, 0.55, 0.85, 'cream', det=0)
    for s in (-1, 1):
        for z in (-1.8, 0.6):
            m.window((s * (W / 2 + 0.01), 1.4, z), s * pi / 2, 0.55, 0.85, 'cream', det=0)
            m.window((s * (W / 2 + 0.01), 3.4, z), s * pi / 2, 0.55, 0.85, 'cream', det=0)
    # bell tower over the door
    m.box((0, 0.35 + H / 2 + 0.3, zf + 0.6), (2.0, H + 0.6, 1.2), 'stone', det=2, bevel=0.04)
    m.door((0, 0.45, zf + 1.21), 0, 1.0, 2.0, 'darkwood', 'mortar')
    m.box((0, 2.75, zf + 1.24), (1.6, 0.3, 0.05), 'team', det=1)
    m.window((0, 3.6, zf + 1.21), 0, 0.5, 0.8, 'cream', det=0)
    tb = 0.35 + H + 0.6
    m.box((0, tb + 0.9, zf + 0.6), (1.5, 1.8, 1.0), 'white', det=2)
    for k in range(4):
        ry, P = face(k)
        p = P(0, 0.76)
        m.box((p[0], tb + 1.0, zf + 0.6 + p[1] * (0.5 / 0.76) - 0.0), (0.6, 1.0, 0.05), 'black', det=1, rot=(0, ry, 0))
    m.cyl((0, tb + 1.0, zf + 0.6), 0.28, 0.38, 0.5, 'brass', 10, det=1)
    m.hip_roof((0, tb + 1.85, zf + 0.6), 1.8, 1.3, 1.0, 'copper')
    m.cyl((0, tb + 3.1, zf + 0.6), 0.03, 0.03, 0.6, 'iron', 4, det=0)
    m.cyl((0, tb + 0.35, zf + 1.11), 0.35, 0.35, 0.04, 'white', 12, axis='z', det=1)   # clock
    m.box((0, tb + 0.4, zf + 1.14), (0.04, 0.24, 0.02), 'black', det=0)
    m.post(0, tb, zf + 0.6, 0, 1, 'belfry', sec=2)
    # parade ground: flagstaff and a drill gun on the lawn in front
    m.box((0, 0.02, zf + 3.0), (6.0, 0.04, 2.6), 'earth', det=1)
    m.cyl((-2.4, 2.3, zf + 3.2), 0.05, 0.04, 4.6, 'white', 6, det=1)
    m.flag(-2.4, 4.4, zf + 3.2, h=0.2, size=(0.9, 0.55))
    for s in (-1, 1): m.cyl((1.9 + s * 0.38, 0.38, zf + 3.0), 0.38, 0.38, 0.06, 'darkwood', 12, axis='x', det=1)
    m.cyl((1.9, 0.55, zf + 3.3), 0.09, 0.12, 1.5, 'iron', 8, det=1, rot=(pi / 2 - 0.1, 0, 0))
    m.box((1.9, 0.4, zf + 2.55), (0.18, 0.16, 1.0), 'darkwood', det=0)
    for i in range(5): m.box((-0.8 + i * 0.4, 0.15, zf + 2.4), (0.25, 0.3, 0.25), 'iron', det=0)  # shot pyramid
    # powder room and map room
    for x in (-2.0, -0.7, 0.7, 2.0): m.post(x, 0.0, -1.6, 0, 1, 'shelter', sec=3)
    m.chimney(-3.0, 0.35 + H, -2.6, 1.3, 'stone', 0.45); m.chimney(3.0, 0.35 + H, -2.6, 1.3, 'stone', 0.45)
