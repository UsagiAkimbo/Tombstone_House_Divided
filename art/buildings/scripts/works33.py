# Ashes to Ashes: Dead Reckoning - 3.3 railroad for the Free Play railroad victory. One stretch of track is 2.8 m long
# along local x (the game lays stretches end to end like berms, src/sim.js BERM_STEP), on a ballast bed; over water the
# same track runs on a timber trestle whose bents go down out of sight. Game coords: x along the track, y up.
from buildings import building

L = 2.9      # a little longer than the stretch so the rails meet
G = 0.72     # half gauge (scaled for the game's figures)

def track(m, y0):
    for i in range(5):   # cross ties
        x = -L / 2 + 0.29 + i * (L - 0.58) / 4
        m.box((x, y0 + 0.06, 0), (0.24, 0.12, 1.9), 'darkwood', det=1 if i % 2 == 0 else 2, jit=m.tone(0.08))
    for s in (-1, 1):    # rails: head on a web, then spikes at each tie
        m.box((0, y0 + 0.17, s * G), (L, 0.1, 0.09), 'iron', det=0)
        m.box((0, y0 + 0.215, s * G), (L, 0.035, 0.12), 'tin', det=1)
        for i in range(5):
            x = -L / 2 + 0.29 + i * (L - 0.58) / 4
            m.box((x, y0 + 0.13, s * (G + 0.09)), (0.06, 0.04, 0.06), 'iron', det=2)

@building('rail')
def rail(m):
    m.box((0, 0.06, 0), (L, 0.16, 2.3), 'stone', det=0, top=(1, 0.86), jit=m.tone(0.06))     # ballast bed, sloped sides
    m.box((0, 0.025, 0), (L, 0.05, 2.7), 'earth', det=1, top=(1, 0.9))
    track(m, 0.12)

@building('rail_bridge')
def rail_bridge(m):
    # timber trestle: a deck of stringers carries the track, one bent of four posts with cross bracing under each stretch
    m.box((0, 0.42, 0), (L, 0.16, 2.2), 'wood', det=0)
    for s in (-1, 1): m.box((0, 0.3, s * 0.85), (L, 0.28, 0.22), 'darkwood', det=1)
    track(m, 0.5)
    for s in (-1, 1): m.box((0, 0.95, s * 1.12), (L, 0.07, 0.07), 'oldwood', det=1)          # guard rails
    for i in range(3):
        for s in (-1, 1): m.box((-L / 2 + 0.2 + i * (L - 0.4) / 2, 0.72, s * 1.12), (0.08, 0.5, 0.08), 'oldwood', det=2)
    for z in (-0.95, -0.32, 0.32, 0.95):
        m.box((0, -1.6, z), (0.22, 4.0, 0.22), 'wood', det=0, jit=m.tone(0.06), bot=(1.3, 1.3))
    m.rod((0, 0.1, -0.95), (0, -2.8, 0.95), 0.06, 'oldwood', 5, det=1)
    m.rod((0, 0.1, 0.95), (0, -2.8, -0.95), 0.06, 'oldwood', 5, det=1)
    m.box((0, 0.15, 0), (0.26, 0.2, 2.3), 'darkwood', det=0)                                  # cap beam
