# 2.8: list each model's windows, doors and hand-placed posts without baking (fast).
# python3 scan.py OUT.json [names...]
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import lib, buildings, works, works28, works32, works33, works34, works37, works38, works39
out = sys.argv[1]; names = sys.argv[2:] or list(buildings.BUILDS.keys())
res = {}
for name in names:
    m = lib.Model(name, seed=sum(map(ord, name)))
    buildings.BUILDS[name](m)
    res[name] = {'wins': [[round(v, 3) for v in w] for w in m.wins], 'doors': [[round(v, 3) for v in d] for d in m.doors], 'posts': m.posts}
    for g in m.geo: g.free()
json.dump(res, open(out, 'w'), indent=0)
for k, v in res.items(): print(k, 'wins', len(v['wins']), 'doors', len(v['doors']), 'posts', len(v['posts']), sorted(set(round(w[1], 1) for w in v['wins'])))
