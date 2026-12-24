# Build tree models: python3 make.py OUTDIR name1 name2 ... (or 'all')
import sys, os, json, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "buildings", "scripts"))
import lib, trees
OUT = sys.argv[1]; names = sys.argv[2:]
if names == ['all'] or not names: names = list(trees.TREES.keys())
os.makedirs(OUT, exist_ok=True)
summary = {}
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
for idx, name in enumerate(names):
    t = time.time()
    m = lib.Model(name, seed=sum(map(ord, name)))
    trees.TREES[name](m)
    objs = lib.build_objects(m)
    aos = lib.bake_ao(objs, dist=1.8, samples=64)
    lods = lib.finalize(m, objs, aos)
    bb = lib.bbox(lods)
    data = {'name': name, 'bbox': bb, 'lods': lods}
    json.dump(data, open(os.path.join(OUT, name + '.json'), 'w'), separators=(',', ':'))
    # GLB: the three LODs as separate nodes, rotated so +y stays up after the exporter's z-up -> y-up flip
    for o in objs:
        o.rotation_euler = (math.radians(90), 0, 0)
        for p in o.data.polygons: p.material_index = 0   # one primitive per LOD in the GLB
        o.data.color_attributes.active_color = o.data.color_attributes['Col']
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + '_raw.glb'), export_format='GLB', use_selection=True,
                              export_yup=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_normals=False)
    for o in objs:
        o.name = '%s_LOD%d' % (name, objs.index(o))
        col = bpy.data.collections.get(name) or bpy.data.collections.new(name)
        if col.name not in bpy.context.scene.collection.children: bpy.context.scene.collection.children.link(col)
        for c in o.users_collection: c.objects.unlink(o)
        col.objects.link(o)
    summary[name] = {'tris': [l['tris'] for l in lods], 'verts': [len(l['v']) for l in lods], 'bbox': [round(v, 2) for v in bb], 'sec': round(time.time() - t, 1)}
    print('BUILT', name, summary[name], flush=True)
prev = {}
sp = os.path.join(OUT, 'summary.json')
if os.path.exists(sp): prev = json.load(open(sp))
prev.update(summary); json.dump(prev, open(sp, 'w'), indent=1)
if len(names) >= 7: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'ashes_trees.blend'))
