# Preview renders from the exported JSON (Cycles CPU). python3 render.py OUT mode names... ; mode: hero | lods | sheet
import sys, os, json, math
import bpy
from mathutils import Vector
OUT = sys.argv[1]; MODE = sys.argv[2]; names = sys.argv[3:]
SAMPLES = int(os.environ.get('SAMPLES', '24'))
TEAM = tuple(float(x) for x in os.environ.get('TEAM', '0.58,0.36,0.025').split(','))
for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
scn = bpy.context.scene
scn.render.engine = 'CYCLES'; scn.cycles.device = 'CPU'; scn.cycles.samples = SAMPLES; scn.cycles.use_denoising = True
scn.view_settings.view_transform = 'AgX'
w = bpy.data.worlds.new('W'); scn.world = w; w.use_nodes = True
bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.62, 0.66, 0.72, 1); bg.inputs[1].default_value = 0.6
mat = bpy.data.materials.new('vc'); mat.use_nodes = True
nt = mat.node_tree; b = nt.nodes['Principled BSDF']
a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'; nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
e = nt.nodes.new('ShaderNodeAttribute'); e.attribute_name = 'Emit'; nt.links.new(e.outputs['Color'], b.inputs['Emission Color'])
b.inputs['Emission Strength'].default_value = 2.5; b.inputs['Roughness'].default_value = 0.85
gm = bpy.data.materials.new('ground'); gm.use_nodes = True
gb = gm.node_tree.nodes['Principled BSDF']; gb.inputs['Base Color'].default_value = (0.2, 0.17, 0.11, 1); gb.inputs['Roughness'].default_value = 1
bpy.ops.mesh.primitive_plane_add(size=400); bpy.context.object.data.materials.append(gm)
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); scn.collection.objects.link(sun)
sun.data.energy = 4.2; sun.data.angle = math.radians(2.5); sun.rotation_euler = (math.radians(48), math.radians(8), math.radians(-40))
sun.data.color = (1.0, 0.93, 0.82)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scn.collection.objects.link(cam); scn.camera = cam

def mesh_from(data, lod, name, off=(0, 0)):
    L = data['lods'][lod]; V = L['v']; I = L['i']
    me = bpy.data.meshes.new(name)
    # game (x,y,z) -> blender (x,-z,y)
    me.from_pydata([(v[0] + off[0], -v[2] + off[1], v[1]) for v in V], [], [tuple(I[k:k + 3]) for k in range(0, len(I), 3)])
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); emi = me.color_attributes.new('Emit', 'FLOAT_COLOR', 'POINT')
    for i, v in enumerate(V):
        c = v[3]
        if v[4] == 1: c = tuple(t * c[0] / 0.98 for t in TEAM)
        col.data[i].color = (*c, 1); emi.data[i].color = (*(c if v[4] == 3 else (0, 0, 0)), 1)
    for p in me.polygons: p.use_smooth = False
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); scn.collection.objects.link(ob); return ob

def look(pos, tgt, lens=50):
    cam.location = Vector(pos); cam.data.lens = lens
    cam.rotation_euler = (Vector(tgt) - cam.location).to_track_quat('-Z', 'Y').to_euler()
def shot(fn, rx=1100, ry=760):
    scn.render.resolution_x, scn.render.resolution_y = rx, ry
    scn.render.filepath = os.path.join(OUT, 'renders', fn); bpy.ops.render.render(write_still=True); print('RENDERED', fn, flush=True)
os.makedirs(os.path.join(OUT, 'renders'), exist_ok=True)
D = {n: json.load(open(os.path.join(OUT, n + '.json'))) for n in names}
if MODE == 'hero':
    for n in names:
        for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'Plane']: bpy.data.objects.remove(o)
        d = D[n]; bb = d['bbox']; ob = mesh_from(d, 0, n)
        r = max(bb[3] - bb[0], bb[5] - bb[2], bb[4] - bb[1]); h = bb[4]
        look((r * 1.55, -r * 2.05, r * 1.25 + h * 0.3), (0, 0, h * 0.36), 50)
        shot('hero_%s.png' % n)
elif MODE == 'lods':
    for n in names:
        for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'Plane']: bpy.data.objects.remove(o)
        d = D[n]; bb = d['bbox']; wd = (bb[3] - bb[0]) * 1.25
        for l in range(3): mesh_from(d, l, '%s%d' % (n, l), ((l - 1) * wd, 0))
        r = wd * 3; h = bb[4]
        look((0, -r * 1.5, r * 0.55 + h * 0.3), (0, 0, h * 0.4), 50)
        shot('lods_%s.png' % n, 1400, 560)
elif MODE == 'sheet':
    cols = int(os.environ.get('COLS', '5')); sp = float(os.environ.get('SP', '13'))
    for k, n in enumerate(names):
        mesh_from(D[n], int(os.environ.get('LOD', '0')), n, ((k % cols - (cols - 1) / 2) * sp, -(k // cols) * sp))
    rows = (len(names) + cols - 1) // cols
    look((sp * cols * 0.55, -sp * (rows + 2.2), sp * cols * 0.5), (0, -sp * (rows - 1) / 2, 1.5), 40)
    shot(os.environ.get('FN', 'sheet.png'), 1800, 1100)
