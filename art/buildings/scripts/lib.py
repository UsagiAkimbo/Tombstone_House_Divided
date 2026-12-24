# Ashes to Ashes building kit: shared modeling helpers for headless Blender (bpy).
# Same approach as the Thornback mech: hard-surface low poly built from bevelled primitives,
# three authored LODs (each primitive says how far down the LOD chain it survives),
# one shared palette instead of textures, Cycles-baked vertex AO, GLB + packed game data export.
# Coordinates are GAME coords: x right, y up, +z is the building's front. 1 unit = 1 game unit.
import bpy, bmesh, math, random, json, os
from mathutils import Vector, Matrix

NLOD = 3
# palette: name -> (sRGB hex, part). part: 0 fixed, 1 team colour, 3 emissive glow, 4 window (lit at night)
PAL = {
    'wood': (0x7a5a3a, 0), 'darkwood': (0x4a3220, 0), 'oldwood': (0x8c7c66, 0), 'plank': (0x94714a, 0),
    'white': (0xd8cfb9, 0), 'cream': (0xc9b892, 0), 'brick': (0x8e4a34, 0), 'darkbrick': (0x6a3426, 0),
    'stone': (0x938d82, 0), 'fieldstone': (0x7c7569, 0), 'mortar': (0xa8a090, 0),
    'shingle': (0x5a4638, 0), 'slate': (0x4a4c52, 0), 'tin': (0x8a9096, 0), 'rust': (0x8a4a2a, 0),
    'iron': (0x38383e, 0), 'brass': (0xb08a3a, 0), 'copper': (0x5f9a8c, 0), 'canvas': (0xd2c6a8, 0),
    'hide': (0xb89a72, 0), 'darkhide': (0x8a6a48, 0), 'thatch': (0x9a8350, 0), 'earth': (0x6e5c42, 0),
    'sod': (0x5c6a3a, 0), 'rope': (0xa38c60, 0), 'hay': (0xc8a850, 0), 'crop': (0x7a8a30, 0), 'soil': (0x5a4028, 0),
    'paint_red': (0x8a2a22, 0), 'paint_green': (0x3a5a3a, 0), 'black': (0x1c1a1a, 0), 'bone': (0xd8d0b8, 0),
    'team': (0xffffff, 1), 'glass': (0x1a1c24, 4), 'lamp': (0xffc060, 3), 'fire': (0xff7a20, 3),
    'moon': (0x9ff0ff, 3), 'violet': (0xb060ff, 3), 'blackstone': (0x2a2030, 0), 'ash': (0x5a5460, 0),
    'gold': (0xd8b860, 0), 'paper': (0xe6dcc0, 0),
    'yellow': (0xc8a028, 0), 'sandbag': (0xa8976c, 0), 'clay': (0x8e5636, 0), 'redearth': (0x7a4a30, 0), 'rail': (0x7d6a52, 0), 'weathered': (0x9a8d78, 0),
}

def srgb2lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hex_lin(h):
    return tuple(srgb2lin(((h >> s) & 255) / 255) for s in (16, 8, 0))

# ---------------------------------------------------------------- model accumulator
class Model:
    def __init__(self, name, seed=1):
        self.name = name
        self.geo = [bmesh.new() for _ in range(NLOD)]
        self.keys = []           # material_index -> (mat, jitter)
        self.kidx = {}
        self.rng = random.Random(seed)
        self.jit = 1.0           # tone jitter for the current primitive
        # 2.8 interiors: where a man can stand and fire. Windows and glass panes are recorded as they are built;
        # post() adds a post by hand (loopholes, embrasures, steeples, cellars). Exported for src/interiors.js.
        self.wins = []           # (x, y, z, nx, nz, w, h) on the wall surface, facing out
        self.doors = []          # (x, y, z, nx, nz)
        self.posts = []          # explicit posts: dict(x, y, z, dx, dz, kind, sec)
        self._inwin = 0

    def key(self, mat, jit):
        k = (mat, round(jit, 3))
        if k not in self.kidx:
            self.kidx[k] = len(self.keys); self.keys.append(k)
        return self.kidx[k]

    def emit(self, bm, mat, lod, bevel, jit):
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if bevel and lod == 0:
            try:
                bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, offset_type='OFFSET', segments=1, profile=0.5,
                                affect='EDGES', clamp_overlap=True)
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            except Exception:
                pass
        mi = self.key(mat, jit)
        for f in bm.faces: f.material_index = mi
        me = bpy.data.meshes.new('tmp'); bm.to_mesh(me); bm.free()
        self.geo[lod].from_mesh(me); bpy.data.meshes.remove(me)

    def tone(self, amt=0.08):
        return 1.0 + (self.rng.random() - 0.5) * 2 * amt

    # ----- 2.8 interior records (no geometry) -----
    def _glass(self, c, s, rot):
        # a pane built as a plain glass box: it faces along its thinnest side, away from the middle of the building
        ry = rot[1] if rot else 0.0
        if s[2] <= s[0] and s[2] <= s[1]: ax, az, w = math.sin(ry), math.cos(ry), s[0]
        elif s[0] <= s[2] and s[0] <= s[1]: ax, az, w = math.cos(ry), -math.sin(ry), s[2]
        else: return   # lying flat: a skylight
        if ax * c[0] + az * c[2] < 0: ax, az = -ax, -az
        self.wins.append((c[0], c[1], c[2], ax, az, w, s[1]))
    def post(self, x, y, z, dx, dz, kind, sec=0, **kw):
        L = math.hypot(dx, dz) or 1.0
        p = dict(x=round(x, 3), y=round(y, 3), z=round(z, 3), dx=round(dx / L, 4), dz=round(dz / L, 4), kind=kind, sec=sec); p.update(kw)
        self.posts.append(p)

    # ----- primitives -----
    def hexa(self, pts, mat, det=2, bevel=0.0, jit=None, mindet=0):
        """8 points: bottom quad then top quad, counter-clockwise seen from above. det: lowest LOD kept (0 = LOD0 only, 2 = all)."""
        j = self.tone() if jit is None else jit
        for lod in range(mindet, det + 1):
            bm = bmesh.new()
            vs = [bm.verts.new(Vector(p)) for p in pts]
            for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
                try: bm.faces.new([vs[i] for i in f])
                except ValueError: pass
            self.emit(bm, mat, lod, bevel, j)

    def box(self, c, s, mat, det=2, bevel=0.0, top=(1, 1), bot=(1, 1), tshift=(0, 0), bshift=(0, 0), rot=None, jit=None, mindet=0):
        """c centre, s=(w,h,d). top/bot scale that face's x,z; tshift/bshift move it. rot=(rx,ry,rz) radians, XYZ order."""
        w, h, d = s[0] / 2, s[1] / 2, s[2] / 2
        if mat == 'glass' and not self._inwin and max(s[0], s[2]) >= 0.3 and s[1] >= 0.35: self._glass(c, s, rot)
        q = ((-1, -1), (1, -1), (1, 1), (-1, 1))
        pts = []
        for yy, sc, sh in ((-h, bot, bshift), (h, top, tshift)):
            for a, b in q: pts.append(Vector((a * w * sc[0] + sh[0], yy, b * d * sc[1] + sh[1])))
        R = rotm(rot) if rot else None
        pts = [(R @ p if R else p) + Vector(c) for p in pts]
        self.hexa(pts, mat, det, bevel, jit, mindet)

    def cyl(self, c, r0, r1, h, mat, seg=12, axis='y', det=2, rot=None, bevel=0.0, jit=None, caps=True, mindet=0):
        j = self.tone() if jit is None else jit
        for lod in range(mindet, det + 1):
            n = seg if lod == 0 else max(5, seg * 2 // 3) if lod == 1 else max(4, seg // 2)
            bm = bmesh.new()
            R = axis_m(axis)
            if rot: R = rotm(rot) @ R
            vb, vt = [], []
            for i in range(n):
                a = (i + 0.5) / n * math.tau
                vb.append(bm.verts.new(R @ Vector((math.cos(a) * r0, -h / 2, math.sin(a) * r0)) + Vector(c)))
                vt.append(bm.verts.new(R @ Vector((math.cos(a) * r1, h / 2, math.sin(a) * r1)) + Vector(c)))
            if caps:
                bm.faces.new(vb)
                if r1 > 1e-4: bm.faces.new(list(reversed(vt)))
            for i in range(n):
                k = (i + 1) % n
                if r1 > 1e-4: bm.faces.new([vb[i], vb[k], vt[k], vt[i]])
                else: bm.faces.new([vb[i], vb[k], vt[i]])
            self.emit(bm, mat, lod, bevel, j)

    def cone(self, c, r, h, mat, seg=8, det=2, rot=None, jit=None, axis='y', mindet=0, phase=0.5):
        j = self.tone() if jit is None else jit
        for lod in range(mindet, det + 1):
            n = seg if lod == 0 else max(4, seg * 2 // 3) if lod == 1 else max(4, seg // 2)
            if seg == 4: n = 4
            bm = bmesh.new(); R = axis_m(axis)
            if rot: R = rotm(rot) @ R
            vb = [bm.verts.new(R @ Vector((math.cos((i + phase) / n * math.tau) * r, -h / 2, math.sin((i + phase) / n * math.tau) * r)) + Vector(c)) for i in range(n)]
            apex = bm.verts.new(R @ Vector((0, h / 2, 0)) + Vector(c))
            bm.faces.new(vb)
            for i in range(n): bm.faces.new([vb[i], vb[(i + 1) % n], apex])
            self.emit(bm, mat, lod, 0, j)

    def rod(self, p0, p1, r, mat, seg=6, det=2, jit=None, mindet=0):
        p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
        R = Vector((0, 1, 0)).rotation_difference(d.normalized()).to_matrix()
        self.cyl((p0 + p1) / 2, r, r, d.length, mat, seg, R, det, jit=jit, mindet=mindet)

    def beam(self, p0, p1, w, mat, det=2, jit=None, mindet=0, h=None):
        """square timber from p0 to p1"""
        p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
        R = Vector((0, 1, 0)).rotation_difference(d.normalized()).to_matrix()
        hh = d.length / 2; ww = w / 2; dd = (h or w) / 2
        pts = []
        for yy in (-hh, hh):
            for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)): pts.append(R @ Vector((a * ww, yy, b * dd)) + (p0 + p1) / 2)
        self.hexa(pts, mat, det, 0, jit, mindet)

    def poly(self, pts, mat, det=2, jit=None, mindet=0):
        """single flat polygon (game coords), wound counter-clockwise seen from the front"""
        j = self.tone() if jit is None else jit
        for lod in range(mindet, det + 1):
            bm = bmesh.new(); vs = [bm.verts.new(Vector(p)) for p in pts]
            bm.faces.new(vs); self.emit(bm, mat, lod, 0, j)

    def prism(self, pts2d, depth, c, mat, ry=0.0, det=2, jit=None, mindet=0, axis='z'):
        """extrude a 2D outline (x,y) along local z by depth, centred, then rotate ry about y and move to c"""
        j = self.tone() if jit is None else jit
        R = Matrix.Rotation(ry, 3, 'Y')
        for lod in range(mindet, det + 1):
            bm = bmesh.new()
            f0 = [bm.verts.new(R @ Vector((x, y, -depth / 2)) + Vector(c)) for x, y in pts2d]
            f1 = [bm.verts.new(R @ Vector((x, y, depth / 2)) + Vector(c)) for x, y in pts2d]
            bm.faces.new(list(reversed(f0))); bm.faces.new(f1)
            n = len(pts2d)
            for i in range(n):
                k = (i + 1) % n
                bm.faces.new([f0[i], f0[k], f1[k], f1[i]])
            self.emit(bm, mat, lod, 0, j)

    # ----- architectural pieces -----
    def gable_roof(self, c, w, d, h, mat='shingle', t=0.14, ry=0.0, det=2, rows=0, rowmat=None, ends=None, endmat='white', ridge='darkwood'):
        """gable roof, ridge along local x. c=(x, eave_y, z). w length (x), d depth (z) including overhang, h rise.
        rows: shingle courses per slope at LOD0. ends: (wall half-depth, wall width) to close the gable triangles."""
        R = Matrix.Rotation(ry, 3, 'Y'); C = Vector(c)
        def P(x, y, z): return R @ Vector((x, y, z)) + C
        hw = w / 2
        j = self.tone(0.05)
        for s in (-1, 1):
            e, r = Vector((0, 0, s * d / 2)), Vector((0, h, 0))
            pts = [P(-hw, e.y, e.z), P(hw, e.y, e.z), P(hw, r.y, 0), P(-hw, r.y, 0),
                   P(-hw, e.y + t, e.z), P(hw, e.y + t, e.z), P(hw, r.y + t, 0), P(-hw, r.y + t, 0)]
            # order to bottom quad / top quad ccw convention used by hexa
            self.hexa([pts[0], pts[1], pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]] if s < 0 else
                      [pts[3], pts[2], pts[1], pts[0], pts[7], pts[6], pts[5], pts[4]], mat, det, 0, j)
            if rows:
                ang = math.atan2(h, d / 2)
                L = math.hypot(h, d / 2)
                for i in range(rows):
                    f = (i + 0.5) / rows
                    y = h * (1 - f) + t + 0.025; z = s * (d / 2) * f
                    self.box(P(0, y, z), (w - 0.06, 0.05, L / rows * 0.55), rowmat or mat, det=0,
                             rot=(s * ang, ry, 0), jit=j * (0.88 + 0.06 * (i % 2)))
        self.box(P(0, h + t + 0.04, 0), (w + 0.04, 0.12, 0.2), ridge, det=1, rot=(0, ry, 0) if ry else None)  # 3.2: the ridge turns with the roof
        if ends:
            hd, ww = ends
            for s in (-1, 1):
                x = s * ww / 2
                self.prism([(-hd, 0), (hd, 0), (0, h * 0.97)], 0.06, P(x, 0, 0), endmat,
                           ry=ry + math.pi / 2, det=det)

    def hip_roof(self, c, w, d, h, mat='shingle', det=2, ry=0.0):
        """hipped roof as a tapered box (top collapses to a ridge)"""
        ridge = max(0.02, (w - d) / w)
        self.box((c[0], c[1] + h / 2, c[2]), (w, h, d), mat, det, top=(ridge, 0.02), rot=(0, ry, 0))

    def window(self, c, ry=0.0, w=0.55, h=0.75, frame='white', shutters=None, det=1, sill=True):
        """window on a wall facing direction ry (0 = +z). c is the point on the wall surface."""
        R = Matrix.Rotation(ry, 3, 'Y'); C = Vector(c)
        def P(x, y, z): return R @ Vector((x, y, z)) + C
        self.wins.append((c[0], c[1], c[2], math.sin(ry), math.cos(ry), w, h)); self._inwin += 1
        self.box(P(0, 0, 0.03), (w, h, 0.06), 'glass', det=2 if det >= 2 else 1, rot=(0, ry, 0))
        self.box(P(0, h / 2 + 0.05, 0.06), (w + 0.18, 0.1, 0.1), frame, det=det, rot=(0, ry, 0))
        if sill: self.box(P(0, -h / 2 - 0.05, 0.08), (w + 0.2, 0.08, 0.16), frame, det=det, rot=(0, ry, 0))
        self.box(P(0, 0, 0.07), (0.05, h, 0.04), frame, det=0, rot=(0, ry, 0))
        self.box(P(0, 0.02, 0.07), (w, 0.04, 0.04), frame, det=0, rot=(0, ry, 0))
        for s in (-1, 1): self.box(P(s * (w / 2 + 0.04), 0, 0.05), (0.08, h + 0.1, 0.1), frame, det=0, rot=(0, ry, 0))
        if shutters:
            for s in (-1, 1): self.box(P(s * (w / 2 + 0.2), 0, 0.05), (0.26, h + 0.06, 0.05), shutters, det=0, rot=(0, ry, 0))
        self._inwin -= 1

    def door(self, c, ry=0.0, w=0.9, h=1.6, mat='darkwood', frame='white', det=1):
        self.doors.append((c[0], c[1], c[2], math.sin(ry), math.cos(ry)))
        R = Matrix.Rotation(ry, 3, 'Y'); C = Vector(c)
        def P(x, y, z): return R @ Vector((x, y, z)) + C
        self.box(P(0, h / 2, 0.03), (w, h, 0.07), mat, det=max(det, 1), rot=(0, ry, 0))
        self.box(P(0, h + 0.06, 0.06), (w + 0.2, 0.12, 0.1), frame, det=det, rot=(0, ry, 0))
        for s in (-1, 1): self.box(P(s * (w / 2 + 0.05), h / 2, 0.06), (0.1, h, 0.1), frame, det=0, rot=(0, ry, 0))
        self.box(P(w * 0.3, h * 0.48, 0.09), (0.06, 0.06, 0.04), 'brass', det=0, rot=(0, ry, 0))

    def flag(self, x, y, z, h=3.2, ry=0.0, det=1, size=(0.95, 0.6)):
        self.cyl((x, y + h / 2, z), 0.05, 0.04, h, 'darkwood', 6, det=det)
        self.cyl((x, y + h + 0.05, z), 0.08, 0.08, 0.1, 'brass', 6, det=0)
        R = Matrix.Rotation(ry, 3, 'Y')
        fw, fh = size
        # slight wave: two panels
        o = Vector((x, y + h - fh / 2 - 0.05, z))
        self.box(R @ Vector((fw * 0.25 + 0.04, 0, 0.0)) + o, (fw * 0.5, fh, 0.03), 'team', det=det, rot=(0, ry + 0.12, 0))
        self.box(R @ Vector((fw * 0.75 + 0.02, -0.03, -0.05)) + o, (fw * 0.5, fh * 0.96, 0.03), 'team', det=max(0, det - 1), rot=(0, ry - 0.18, 0))

    def chimney(self, x, y0, z, h, mat='brick', w=0.55):
        self.box((x, y0 + h / 2, z), (w, h, w), mat, det=2, bevel=0.02)
        self.box((x, y0 + h + 0.06, z), (w + 0.14, 0.12, w + 0.14), mat, det=1)

    def barrel(self, x, y, z, s=1.0, det=0, mat='wood'):
        self.cyl((x, y + 0.42 * s, z), 0.28 * s, 0.28 * s, 0.84 * s, mat, 8, det=det)
        for yy in (0.15, 0.69): self.cyl((x, y + yy * s, z), 0.3 * s, 0.3 * s, 0.06 * s, 'iron', 8, det=0, caps=False)

    def crate(self, x, y, z, s=0.7, ry=0.0, det=0):
        self.box((x, y + s / 2, z), (s, s, s), 'plank', det=det, rot=(0, ry, 0), bevel=0.02)

    def lantern(self, x, y, z, det=0):
        self.box((x, y, z), (0.16, 0.22, 0.16), 'lamp', det=det)
        self.box((x, y + 0.14, z), (0.2, 0.05, 0.2), 'iron', det=0)

    def siding(self, c, w, h, ry=0.0, step=0.34, mat='wood', depth=0.035):
        """horizontal lap boards on a wall surface (LOD0 only)"""
        R = Matrix.Rotation(ry, 3, 'Y'); C = Vector(c); n = int(h / step)
        for i in range(n):
            y = -h / 2 + (i + 0.5) * step
            self.box(R @ Vector((0, y, depth / 2)) + C, (w, step * 0.42, depth), mat, det=0, rot=(-0.12, ry, 0), jit=self.tone(0.06))

    def battens(self, c, w, h, ry=0.0, step=0.7, mat='darkwood'):
        R = Matrix.Rotation(ry, 3, 'Y'); C = Vector(c); n = max(1, int(w / step))
        for i in range(n + 1):
            x = -w / 2 + i * w / n
            self.box(R @ Vector((x, 0, 0.03)) + C, (0.09, h, 0.06), mat, det=0, rot=(0, ry, 0))

    def stone_footing(self, w, d, h=0.35, mat='fieldstone', y=0.0):
        self.box((0, y + h / 2 - 0.12, 0), (w, h + 0.24, d), mat, det=2, bevel=0.04, top=(0.985, 0.985))


def rotm(rot):
    rx, ry, rz = rot
    return Matrix.Rotation(ry, 3, 'Y') @ Matrix.Rotation(rx, 3, 'X') @ Matrix.Rotation(rz, 3, 'Z')

def axis_m(axis):
    if isinstance(axis, Matrix): return axis
    if axis == 'x': return Matrix.Rotation(-math.pi / 2, 3, 'Z')
    if axis == 'z': return Matrix.Rotation(math.pi / 2, 3, 'X')
    return Matrix.Identity(3)


# ---------------------------------------------------------------- finishing: objects, AO bake, export
MAT_CACHE = {}
def preview_mat():
    if 'pv' in MAT_CACHE: return MAT_CACHE['pv']
    m = bpy.data.materials.new('AshesVertexColour'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'Col'
    nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.8
    e = nt.nodes.new('ShaderNodeAttribute'); e.attribute_name = 'Emit'
    nt.links.new(e.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 3.0
    MAT_CACHE['pv'] = m
    return m

def build_objects(model, team=(0.72, 0.16, 0.14)):
    """turn the LOD bmeshes into Blender objects with Col / Emit point colours (palette * jitter * grime). Returns objects."""
    objs = []
    for lod in range(NLOD):
        bm = model.geo[lod]
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        me = bpy.data.meshes.new('%s_LOD%d' % (model.name, lod))
        bm.to_mesh(me)
        ob = bpy.data.objects.new(me.name, me)
        bpy.context.scene.collection.objects.link(ob)
        me.materials.append(preview_mat())
        objs.append(ob)
    return objs

def tri_count(ob): return len(ob.data.polygons)

def bake_ao(objs, dist=1.4, samples=48):
    scn = bpy.context.scene
    scn.render.engine = 'CYCLES'; scn.cycles.device = 'CPU'; scn.cycles.samples = samples
    if not scn.world: scn.world = bpy.data.worlds.new('W')
    scn.world.light_settings.distance = dist
    # ground plane so walls darken where they meet the earth
    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 0, 0))
    gp = bpy.context.object; gp.rotation_euler = (math.radians(-90), 0, 0)  # plane in game XZ (y up)
    res = []
    for ob in objs:
        for o in bpy.data.objects: o.hide_render = not (o is ob or o is gp); o.hide_set(not (o is ob or o is gp))
        ca = ob.data.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
        ob.data.color_attributes.active_color = ca
        bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        res.append([d.color[0] for d in ca.data])
    for o in bpy.data.objects: o.hide_render = False; o.hide_set(False)
    bpy.data.objects.remove(gp, do_unlink=True)
    return res

def finalize(model, objs, aos, team=(0.72, 0.16, 0.14)):
    """write Col/Emit point colours and collect packed game data per LOD"""
    lods = []
    for lod, ob in enumerate(objs):
        me = ob.data
        ao = aos[lod]
        # per-vertex attributes come from the faces using them; split verts whose faces disagree on material key
        bm = bmesh.new(); bm.from_mesh(me)
        verts, index, vmap = [], [], {}
        for f in bm.faces:
            mat, jit = model.keys[f.material_index]
            hexc, part = PAL[mat]
            base = hex_lin(hexc)
            for v in f.verts:
                key = (v.index, f.material_index)
                if key not in vmap:
                    co = v.co
                    a = ao[v.index] if v.index < len(ao) else 1.0
                    a = 0.35 + 0.65 * max(0.0, min(1.0, a))
                    grime = 1.0
                    if mat not in ('glass', 'lamp', 'fire', 'moon', 'violet', 'team') and co.y < 1.0:
                        grime = 0.8 + 0.2 * max(0.0, co.y) ** 0.7
                    k = 1.0 if part in (3, 4) else a * grime * jit
                    if part == 1: k = 0.55 + 0.45 * a   # team parts: instance colour times this shade (stored in grey)
                    col = tuple(min(1.0, ch * k) for ch in base)
                    vmap[key] = len(verts)
                    verts.append((round(co.x, 4), round(co.y, 4), round(co.z, 4), col, part))
                index.append(vmap[key])
        bm.free()
        lods.append({'v': verts, 'i': index, 'tris': len(index) // 3})
        # preview colours on the Blender mesh (corner domain so split verts show correctly)
        col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
        emi = me.color_attributes.new('Emit', 'FLOAT_COLOR', 'CORNER')
        li = 0
        for p in me.polygons:
            mat, jit = model.keys[p.material_index]
            for vi in p.vertices:
                vv = verts[index[li]]; c = vv[3]
                if vv[4] == 1: c = tuple(t * c[0] for t in team)
                col.data[li].color = (*c, 1)
                emi.data[li].color = (*(c if vv[4] == 3 else (0, 0, 0)), 1)
                li += 1
    return lods

def bbox(lods):
    xs = [v[0] for v in lods[0]['v']]; ys = [v[1] for v in lods[0]['v']]; zs = [v[2] for v in lods[0]['v']]
    return [min(xs), min(ys), min(zs), max(xs), max(ys), max(zs)]
