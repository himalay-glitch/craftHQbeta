# CraftHQ bot team v1: PM (yellow, navy cap), Designer (violet, beret + square glasses), Checker (green, monocle),
# in the blue Builder's exact look (look_v2_final.py in bots_v009): same plush fur, gem eyes, smile, lights, render.
# Opens design/blender/crafthq_bots_v001.blend read-only and never saves over it.
#
#   Blender -b crafthq_bots_v001.blend --python team.py -- calibrate <bot> <out_dir> [device]
#   Blender -b crafthq_bots_v001.blend --python team.py -- still     <bot> <out_dir> <res> <samples> <frame> [device]
#   Blender -b crafthq_bots_v001.blend --python team.py -- anim      <bot> <out_dir> <res> <samples> <f0> <f1> [device]
#   Blender -b crafthq_bots_v001.blend --python team.py -- loop      <bot> <out_dir> <res> <samples> <n> [device]
#   Blender -b crafthq_bots_v001.blend --python team.py -- save      <blend_path>
# Fur colours (linear) come from colors.json next to this script; calibrate writes them there.
import bpy, sys, os, json, math, colorsys
import numpy as np
from mathutils import Vector, Matrix, Euler
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[sys.argv.index("--") + 1:]
mode = args[0]

sc = bpy.data.scenes["SC_BotAvatars"]
bpy.context.window.scene = sc
sc.frame_set(1)

# sRGB targets for the coat's median, chosen to sit beside the Builder's OpenDots blue (43, 136, 241):
# equally saturated and bright, so the five read as one family.
BOTS = {
    "pm":       {"key": "Asker",    "target": (246, 190, 40),  "glow": (1.0, 0.468, 0.065)},   # sunflower; amber eye glow
    "designer": {"key": "Designer", "target": (150, 118, 238), "glow": (1.0, 0.36, 0.80)},     # soft violet; orchid glow
    "checker":  {"key": "Checker",  "target": (44, 196, 118),  "glow": (0.107, 0.745, 0.479)}, # fresh green; mint glow
}
COLL = {"pm": "04_Bot_Asker", "designer": "TEAM_05_Bot_Designer", "checker": "03_Bot_Checker"}

def s2l(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def mat_bsdf(m):
    return next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")

def sock(node, name):
    return next(i for i in node.inputs if i.name == name)

# ---------- Designer: a copy of the onigiri (the Checker's body), with its own mesh, fur and materials ----------
def duplicate_checker_as_designer():
    src = bpy.data.collections["03_Bot_Checker"]
    dst = bpy.data.collections.new("TEAM_05_Bot_Designer")
    sc.collection.children.link(dst)
    mp = {}
    for o in src.objects:
        c = o.copy()
        if o.type == "MESH" and o.name == "SM_Checker_Body":
            c.data = o.data.copy()            # own vertex-group weights (the beret trims its fur)
        c.name = "TEAM_" + o.name.replace("Checker", "Designer")
        if o.animation_data and o.animation_data.action:
            if not c.animation_data: c.animation_data_create()
            c.animation_data.action = o.animation_data.action
        dst.objects.link(c)
        mp[o] = c
    for o, c in mp.items():
        if o.parent in mp:
            c.parent = mp[o.parent]
            c.matrix_parent_inverse = o.matrix_parent_inverse.copy()
    body = bpy.data.objects["TEAM_SM_Designer_Body"]
    psys = body.particle_systems[0]
    psys.settings = psys.settings.copy(); psys.settings.name = "TEAM_PS_Fur_Designer"
    fur = bpy.data.materials["MAT_Fur_Checker"].copy(); fur.name = "TEAM_MAT_Fur_Designer"
    under = bpy.data.materials["MAT_Body_Checker_Under"].copy(); under.name = "TEAM_MAT_Body_Designer_Under"
    for i, m in enumerate(body.data.materials):
        if m and m.name == "MAT_Fur_Checker": body.data.materials[i] = fur
        if m and m.name == "MAT_Body_Checker_Under": body.data.materials[i] = under
    psys.settings.material_slot = fur.name
    gem = bpy.data.materials["MAT_Eye_Gem_Checker"].copy(); gem.name = "TEAM_MAT_Eye_Gem_Designer"
    for side in ("L", "R"):
        e = bpy.data.objects[f"TEAM_SM_Designer_Eye_{side}"]
        e.data = e.data.copy(); e.data.materials[0] = gem
    for n in ("Monocle_Chain", "Monocle_Glass", "Monocle_Ring"):
        o = bpy.data.objects[f"TEAM_SM_Designer_{n}"]
        bpy.data.objects.remove(o, do_unlink=True)

def names(bot):
    k = BOTS[bot]["key"]
    pre = "TEAM_" if bot == "designer" else ""
    return {
        "empty": bpy.data.objects[f"{pre}EMPTY_{k}"],
        "body": bpy.data.objects[f"{pre}SM_{k}_Body"],
        "fur": bpy.data.materials[f"TEAM_MAT_Fur_Designer" if bot == "designer" else f"MAT_Fur_{k}"],
        "under": bpy.data.materials[f"TEAM_MAT_Body_Designer_Under" if bot == "designer" else f"MAT_Body_{k}_Under"],
        "gem": bpy.data.materials["TEAM_MAT_Eye_Gem_Designer" if bot == "designer" else f"MAT_Eye_Gem_{k}"],
        "blush": [bpy.data.objects[f"{pre}SM_{k}_Blush_{s}"] for s in ("L", "R")],
    }

# ---------- Small modelling helpers (all in the bot's EMPTY space, so accessories follow its animation) ----------
def link_to(obj, coll, parent):
    coll.objects.link(obj)
    obj.parent = parent
    obj.matrix_parent_inverse = Matrix.Identity(4)

def mesh_obj(name, verts, faces, coll, parent, mat):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); link_to(o, coll, parent)
    if mat: me.materials.append(mat)
    return o

def add_mods(o, thick, levels=2):
    if thick:
        s = o.modifiers.new("Solidify", "SOLIDIFY"); s.thickness = thick; s.offset = 0.0; s.use_even_offset = True
    sub = o.modifiers.new("Subsurf", "SUBSURF"); sub.levels = 1; sub.render_levels = levels

def ellipsoid_cap(name, rx, ry, rz, zcut, coll, parent, mat, seg=64, rings=32):
    """Upper part of an ellipsoid (z >= zcut*rz), open at the bottom, centred on the origin."""
    verts, faces = [], []
    tmin = math.asin(max(-1.0, min(1.0, zcut)))
    rows = []
    for i in range(rings + 1):
        t = tmin + (math.pi / 2 - tmin) * i / rings
        row = []
        for j in range(seg):
            a = 2 * math.pi * j / seg
            if i == rings:
                if j == 0: verts.append((0.0, 0.0, rz)); top = len(verts) - 1
                row.append(top); continue
            verts.append((rx * math.cos(t) * math.cos(a), ry * math.cos(t) * math.sin(a), rz * math.sin(t)))
            row.append(len(verts) - 1)
        rows.append(row)
    for i in range(rings):
        for j in range(seg):
            a, b = rows[i][j], rows[i][(j + 1) % seg]
            c, d = rows[i + 1][(j + 1) % seg], rows[i + 1][j]
            if i == rings - 1: faces.append((a, b, d))
            else: faces.append((a, b, c, d))
    return mesh_obj(name, verts, faces, coll, parent, mat)

def curve_obj(name, pts, coll, parent, mat, radius, cyclic=False):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"
    cu.bevel_depth = radius; cu.bevel_resolution = 4; cu.resolution_u = 12; cu.use_fill_caps = True
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts): p.co = (*co, 1.0)
    sp.use_cyclic_u = cyclic
    o = bpy.data.objects.new(name, cu); link_to(o, coll, parent)
    cu.materials.append(mat)
    return o

def rounded_rect(w, h, r, n=10):
    """Points of a rounded rectangle in the XZ plane, centred, counter-clockwise."""
    pts = []
    for cx, cz, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for k in range(n + 1):
            a = math.radians(a0 + 90 * k / n)
            pts.append((cx + r * math.cos(a), 0.0, cz + r * math.sin(a)))
    return pts

def place(o, loc, rot=(0, 0, 0)):
    o.location = loc; o.rotation_euler = Euler(rot, "XYZ")

def fabric(name, base_lin, rough, sheen, sheen_rough, tint, seams=0, spec=0.3):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = mat_bsdf(m)
    b.inputs["Base Color"].default_value = (*base_lin, 1.0)
    b.inputs["Roughness"].default_value = rough
    sock(b, "Sheen Weight").default_value = sheen
    sock(b, "Sheen Roughness").default_value = sheen_rough
    sock(b, "Sheen Tint").default_value = (*tint, 1.0)
    sock(b, "Specular IOR Level").default_value = spec
    nt = m.node_tree
    # A fine woven/felted grain, and (for the cap) six panel seams around its crown.
    tc = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 2600.0; noise.inputs["Detail"].default_value = 6.0
    nt.links.new(tc.outputs["Object"], noise.inputs["Vector"])
    height = noise.outputs["Fac"]
    if seams:
        sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(tc.outputs["Object"], sep.inputs["Vector"])
        at = nt.nodes.new("ShaderNodeMath"); at.operation = "ARCTAN2"
        nt.links.new(sep.outputs["Y"], at.inputs[0]); nt.links.new(sep.outputs["X"], at.inputs[1])
        mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"; mul.inputs[1].default_value = seams / 2
        nt.links.new(at.outputs[0], mul.inputs[0])
        sn = nt.nodes.new("ShaderNodeMath"); sn.operation = "SINE"; nt.links.new(mul.outputs[0], sn.inputs[0])
        ab = nt.nodes.new("ShaderNodeMath"); ab.operation = "ABSOLUTE"; nt.links.new(sn.outputs[0], ab.inputs[0])
        st = nt.nodes.new("ShaderNodeMapRange"); st.inputs["From Min"].default_value = 0.0; st.inputs["From Max"].default_value = 0.09
        nt.links.new(ab.outputs[0], st.inputs["Value"])
        mix = nt.nodes.new("ShaderNodeMath"); mix.operation = "MULTIPLY"
        nt.links.new(st.outputs["Result"], mix.inputs[0]); nt.links.new(noise.outputs["Fac"], mix.inputs[1])
        height = mix.outputs[0]
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.35; bump.inputs["Distance"].default_value = 0.0003
    nt.links.new(height, bump.inputs["Height"]); nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
    return m


# ---------- PM: a smooth round top for the cap (the mochi's ear nubs would poke through its crown) ----------
def flatten_ears(body):
    body.data = body.data.copy()
    prof = [(0.0, 0.0294), (0.006, 0.0287), (0.012, 0.0265), (0.018, 0.0225), (0.024, 0.0154), (0.027, 0.0105)]
    def zmax(r):
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            if r <= r1: return z0 + (z1 - z0) * (r - r0) / (r1 - r0)
        return None
    n = 0
    for v in body.data.vertices:
        x, y, z = v.co
        r = math.hypot(x * 0.029 / 0.037, y)
        zm = zmax(r)
        if zm is not None and z > zm + 0.0002 and z > 0.008:
            v.co.z = zm; n += 1
    body.data.update()
    print("EARS flattened verts:", n)

def trim_footprint(body, root, rx, ry, margin=0.28, floor=0.05, rz=None):
    """Fur inside a hat's footprint goes short (it's under the hat); a ring just outside shortens towards it."""
    bpy.context.view_layer.update()
    m = root.matrix_world.inverted() @ body.matrix_world
    vg = body.vertex_groups["VG_FurDensity"]
    n = 0
    for v in body.data.vertices:
        w = next((g.weight for g in v.groups if g.group == vg.index), None)
        if w is None: continue
        q = m @ v.co
        if rz and q.z > 0.002 and (q.x / rx) ** 2 + (q.y / ry) ** 2 + (q.z / rz) ** 2 > 1.0:
            continue                       # pokes out through the hat (the PM's ears): keep its fur
        kz = max(0.0, min(1.0, (q.z + 0.009) / 0.005))
        if kz <= 0: continue
        sr = math.sqrt((q.x / rx) ** 2 + (q.y / ry) ** 2)
        if sr >= 1 + margin: continue
        k = floor if sr <= 1 else floor + (1 - floor) * (sr - 1) / margin
        k = w + (k - w) * kz
        if k < w:
            vg.add([v.index], k, "REPLACE"); n += 1
    print("FOOTPRINT", body.name, root.name, "verts shortened:", n)

# ---------- Accessories ----------
def build_pm_cap():
    e = bpy.data.objects["EMPTY_Asker"]; coll = bpy.data.collections["04_Bot_Asker"]
    navy = fabric("TEAM_MAT_Fabric_Cap_Navy", (s2l(17), s2l(25), s2l(62)), 0.9, 0.12, 0.5, (0.30, 0.36, 0.65), seams=6)
    root = bpy.data.objects.new("TEAM_EMPTY_PM_Cap", None); link_to(root, coll, e)
    place(root, (0.0, 0.0025, 0.0215), (math.radians(10), 0.0, 0.0))     # nestled into the pile, brim tipped down a touch
    crown = ellipsoid_cap("TEAM_SM_PM_Cap_Crown", 0.0256, 0.0262, 0.0150, -0.10, coll, root, navy)
    add_mods(crown, 0.0011)
    # Brim: the front of a flat ellipse, curved down at its sides and lip, so it reads as a soft cotton peak.
    verts, faces = [], []
    nu, nv = 40, 10
    for i in range(nu + 1):
        a = math.radians(-180 + 180 * i / nu)               # front half (y < 0)
        for j in range(nv + 1):
            t = j / nv
            rx, ry = 0.0232 + 0.0018 * t, 0.0226 + 0.0205 * t   # sides stay inside the crown; the peak juts forward
            x, y = rx * math.cos(a), ry * math.sin(a)
            z = -0.0016 - 0.0040 * t * t * (0.35 + 0.65 * abs(math.sin(a))) - 0.0034 * (x / 0.0250) ** 2 * t
            verts.append((x, y, z))
    for i in range(nu):
        for j in range(nv):
            a = i * (nv + 1) + j
            faces.append((a, a + nv + 1, a + nv + 2, a + 1))
    brim = mesh_obj("TEAM_SM_PM_Cap_Brim", verts, faces, coll, root, navy); add_mods(brim, 0.0012)
    btn = ellipsoid_cap("TEAM_SM_PM_Cap_Button", 0.0024, 0.0024, 0.0013, -0.2, coll, root, navy, seg=24, rings=8)
    place(btn, (0.0, 0.0, 0.0146)); add_mods(btn, 0.0, 1)
    trim_footprint(bpy.data.objects["SM_Asker_Body"], root, 0.0256, 0.0262, rz=0.0150)
    return [crown, brim]

def build_designer_kit():
    e = bpy.data.objects["TEAM_EMPTY_Designer"]; coll = bpy.data.collections["TEAM_05_Bot_Designer"]
    felt = fabric("TEAM_MAT_Felt_Beret_Black", (0.008, 0.008, 0.010), 1.0, 0.22, 0.6, (0.40, 0.40, 0.46), spec=0.12)
    root = bpy.data.objects.new("TEAM_EMPTY_Designer_Beret", None); link_to(root, coll, e)
    place(root, (0.0026, 0.0010, 0.0272), (math.radians(6), math.radians(15), 0.0))   # the classic slant, to one side
    beret = ellipsoid_cap("TEAM_SM_Designer_Beret", 0.0248, 0.0238, 0.0112, -0.50, coll, root, felt)
    add_mods(beret, 0.0012)
    band = bpy.data.meshes.new("TEAM_SM_Designer_Beret_Band")
    vs, fs = [], []
    for i in range(48):
        a = 2 * math.pi * i / 48
        for j in range(8):
            b = 2 * math.pi * j / 8
            R, r = 0.0178, 0.0015
            vs.append(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), -0.0058 + r * math.sin(b)))
    for i in range(48):
        for j in range(8):
            a, b2 = i * 8 + j, ((i + 1) % 48) * 8 + j
            fs.append((a, b2, ((i + 1) % 48) * 8 + (j + 1) % 8, i * 8 + (j + 1) % 8))
    band.from_pydata(vs, [], fs); band.update()
    for p in band.polygons: p.use_smooth = True
    bo = bpy.data.objects.new("TEAM_SM_Designer_Beret_Band", band); link_to(bo, coll, root); band.materials.append(felt)
    stalk = curve_obj("TEAM_SM_Designer_Beret_Stalk", [(0, 0, 0.0108), (0.0004, 0, 0.0126), (0.0012, 0, 0.0136)], coll, root, felt, 0.00085)

    # Thin square glasses: rounded-square frames in front of the gem eyes, a little arched bridge, arms into the fur.
    frame_mat = bpy.data.materials["MAT_Plastic_GlassesFrame_Black"]
    lens_mat = bpy.data.materials["MAT_Glass_Lens_Clear"]
    glare_mat = bpy.data.materials["MAT_Glass_Glare"]
    W, H, R = 0.0180, 0.0152, 0.0040
    for side, sx in (("L", -1), ("R", 1)):
        g = bpy.data.objects.new(f"TEAM_EMPTY_Designer_Glasses_{side}", None); link_to(g, coll, e)
        place(g, (sx * 0.0132, -0.0318, -0.0045), (0.0, 0.0, sx * 0.178))
        curve_obj(f"TEAM_SM_Designer_Glasses_Rim_{side}", rounded_rect(W, H, R), coll, g, frame_mat, 0.00062, cyclic=True)
        pts = rounded_rect(W - 0.0006, H - 0.0006, R - 0.0003)
        lens = mesh_obj(f"TEAM_SM_Designer_Glasses_Lens_{side}", [(0, 0.0002, 0)] + [(x, 0.0002, z) for x, _, z in pts],
                        [(0, i + 1, (i + 1) % len(pts) + 1) for i in range(len(pts))], coll, g, lens_mat)
        for k, (w, l, off) in enumerate(((0.0017, 0.0060, 0.0), (0.0007, 0.0040, 0.0026))):
            c, s = math.cos(math.radians(45)), math.sin(math.radians(45))
            cx, cz = -0.0034 + off * c, 0.0030 - off * s * 0.2
            quad = []
            for u, v in ((-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2)):
                quad.append((cx + u * c - v * s, -0.0001, cz + u * s + v * c))
            mesh_obj(f"TEAM_SM_Designer_Glasses_Glare{k}_{side}", quad, [(0, 1, 2, 3)], coll, g, glare_mat)
    curve_obj("TEAM_SM_Designer_Glasses_Bridge",
              [(-0.0045, -0.0328, -0.0012), (-0.0022, -0.0333, 0.0004), (0.0, -0.0334, 0.0009), (0.0022, -0.0333, 0.0004), (0.0045, -0.0328, -0.0012)],
              coll, e, frame_mat, 0.00055)
    for side, sx in (("L", -1), ("R", 1)):
        curve_obj(f"TEAM_SM_Designer_Glasses_Arm_{side}",
                  [(sx * 0.0219, -0.0302, -0.0010), (sx * 0.0262, -0.0262, -0.0006), (sx * 0.0300, -0.0170, -0.0004), (sx * 0.0318, -0.0060, -0.0006)],
                  coll, e, frame_mat, 0.00055)
    trim_footprint(bpy.data.objects["TEAM_SM_Designer_Body"], root, 0.0205, 0.0198, margin=0.25)
    return [beret, bo]

# ---------- Fur under hats: shorten strands that would grow into the hat (VG_FurDensity drives density + length) ----------
def trim_fur_under(body, hats):
    dg = bpy.context.evaluated_depsgraph_get()
    inv = body.matrix_world.inverted()
    vs, fs = [], []
    for h in hats:
        ho = h.evaluated_get(dg); me = ho.to_mesh()
        m = inv @ ho.matrix_world
        base = len(vs)
        vs += [m @ v.co for v in me.vertices]
        fs += [tuple(base + i for i in p.vertices) for p in me.polygons]
        ho.to_mesh_clear()
    tree = BVHTree.FromPolygons(vs, fs)
    vg = body.vertex_groups["VG_FurDensity"]
    L = 0.0064
    changed = 0
    for v in body.data.vertices:
        w = next((g.weight for g in v.groups if g.group == vg.index), None)
        if w is None: continue
        n = v.normal.normalized()
        t1 = n.orthogonal().normalized(); t2 = n.cross(t1)
        best = None
        for d in (n, (n + 0.3 * t1).normalized(), (n - 0.3 * t1).normalized(), (n + 0.3 * t2).normalized(), (n - 0.3 * t2).normalized()):
            hit = tree.ray_cast(v.co + n * 0.0001, d, 0.012)
            if hit[0] is not None and (best is None or hit[3] < best): best = hit[3]
        if best is None: continue
        k = max(0.05, min(1.0, (best - 0.0009) / L))
        if k < w:
            vg.add([v.index], k, "REPLACE"); changed += 1
    print("TRIM", body.name, "verts shortened:", changed)

# ---------- The Builder's look, applied to each bot ----------
def tune_fur(body):
    ps = body.particle_systems[0].settings
    ps.rendered_child_count = 60; ps.radius_scale = 0.00016
    ps.root_radius, ps.tip_radius = 1.0, 0.15; ps.use_close_tip = True
    ps.clump_factor = 0.12; ps.clump_shape = 0.0; ps.use_clump_noise = False
    ps.roughness_1 = 0.0002; ps.roughness_endpoint = 0.00025

MIX = {}
def tune_hair_material(bot, fur_mat):
    nt = fur_mat.node_tree
    hair = next(n for n in nt.nodes if n.type == "BSDF_HAIR_PRINCIPLED")
    for k, v in (("Roughness", 0.5), ("Radial Roughness", 0.8), ("Coat", 0.1), ("Reflection", 0.3),
                 ("Secondary Reflection", 0.6), ("Random Color", 0.06), ("Random Roughness", 0.2)):
        sock(hair, k).default_value = v
    info = nt.nodes.new("ShaderNodeHairInfo")
    ramp = nt.nodes.new("ShaderNodeMapRange"); ramp.inputs["From Min"].default_value, ramp.inputs["From Max"].default_value = 0.0, 0.85
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"
    nt.links.new(info.outputs["Intercept"], ramp.inputs["Value"])
    nt.links.new(ramp.outputs["Result"], mix.inputs["Factor"])
    nt.links.new(mix.outputs["Result"], sock(hair, "Color"))
    MIX[bot] = mix

def set_fur(bot, lin):
    n = names(bot)
    lo = int(np.argmin(lin))
    root = [v * 0.72 for v in lin]                                   # darker roots give depth between fibres
    tip = [min(v * (0.8 if i == lo else 1.18), 1.0) for i, v in enumerate(lin)]   # brighter, still saturated tips
    MIX[bot].inputs["A"].default_value = (*root, 1.0)
    MIX[bot].inputs["B"].default_value = (*tip, 1.0)
    under = mat_bsdf(n["under"])
    under.inputs["Base Color"].default_value = (*[v * (0.5 if i == lo else 0.72) for i, v in enumerate(lin)], 1.0)
    under.inputs["Roughness"].default_value = 1.0
    sock(under, "Specular IOR Level").default_value = 0.08

def set_glow(bot):
    for nd in names(bot)["gem"].node_tree.nodes:
        if nd.type == "VALTORGB":
            for el in nd.color_ramp.elements[:2]: el.color = (*BOTS[bot]["glow"], 1.0)

def setup_lights(bodies):
    FUR_FILL = 8.0
    ld = bpy.data.lights.new("TEAM_LGT_FurFill", "AREA"); ld.energy = FUR_FILL; ld.size = 0.6; ld.color = (0.97, 0.98, 1.0)
    lo = bpy.data.objects.new("TEAM_LGT_FurFill", ld); sc.collection.objects.link(lo)
    lo.location = (0.0, -0.55, 0.12)
    lo.rotation_euler = (Vector((0, 0, 0)) - lo.location).to_track_quat("-Z", "Y").to_euler()
    fur_only = bpy.data.collections.new("TEAM_LL_FurOnly")
    no_fur = bpy.data.collections.new("TEAM_LL_NoFur")
    rim_fur = bpy.data.collections.new("TEAM_LL_RimFur")
    for b in bodies:
        fur_only.objects.link(b); no_fur.objects.link(b); rim_fur.objects.link(b)
    for co in no_fur.collection_objects: co.light_linking.link_state = "EXCLUDE"
    lo.light_linking.receiver_collection = fur_only
    rim = bpy.data.objects["LGT_Rim"]; rim.light_linking.receiver_collection = no_fur
    r2 = rim.copy(); r2.data = rim.data.copy(); r2.name = "TEAM_LGT_Rim_Fur"; sc.collection.objects.link(r2)
    r2.data.energy = rim.data.energy * 0.45; r2.light_linking.receiver_collection = rim_fur
    for ln in ("LGT_Key", "LGT_RimLeft"):
        o = bpy.data.objects[ln]; o.light_linking.receiver_collection = no_fur
        cp = o.copy(); cp.data = o.data.copy(); cp.name = "TEAM_" + ln + "_Fur"; sc.collection.objects.link(cp)
        cp.data.color = (1.0, 1.0, 1.0); cp.light_linking.receiver_collection = rim_fur

def render_settings(device):
    c = sc.cycles
    c.device = device
    c.use_adaptive_sampling = True; c.adaptive_threshold = 0.008; c.adaptive_min_samples = 64
    c.sample_clamp_direct = 4.0; c.sample_clamp_indirect = 2.0
    c.caustics_reflective = c.caustics_refractive = False; c.blur_glossy = 1.0
    c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"; c.denoising_prefilter = "ACCURATE"
    c.seed = 7; c.use_animated_seed = False
    r = sc.render
    r.film_transparent = True
    r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; r.image_settings.color_depth = "16"

def build_team():
    bpy.data.collections["02_Bot_Builder"].hide_render = True
    duplicate_checker_as_designer()
    hats = {"pm": build_pm_cap(), "designer": build_designer_kit(), "checker": []}
    bodies = []
    for bot in BOTS:
        n = names(bot)
        for b in n["blush"]: b.hide_render = True                    # no pink cheeks (user, 20 Nov)
        tune_fur(n["body"]); tune_hair_material(bot, n["fur"]); set_glow(bot)
        if hats[bot]: trim_fur_under(n["body"], hats[bot])
        bodies.append(n["body"])
    setup_lights(bodies)
    colors = json.load(open(os.path.join(HERE, "colors.json"))) if os.path.exists(os.path.join(HERE, "colors.json")) else {}
    for bot in BOTS:
        lin = colors.get(bot) or initial_guess(bot)
        set_fur(bot, lin)
    return colors

def initial_guess(bot):
    t = [s2l(c) for c in BOTS[bot]["target"]]
    lo = int(np.argmin(t))
    return [v * (0.15 if i == lo else 0.85) for i, v in enumerate(t)]

def show_only(bot):
    for b, cname in COLL.items():
        bpy.data.collections[cname].hide_render = (b != bot)

def render(prefix, res, samples, f0, f1, resumable=False):
    r = sc.render
    r.use_persistent_data = (f1 > f0)
    r.resolution_x = r.resolution_y = res; r.resolution_percentage = 100
    sc.cycles.samples = samples
    r.filepath = prefix
    sc.frame_start, sc.frame_end = f0, f1
    r.use_overwrite, r.use_placeholder = (not resumable), resumable
    bpy.ops.render.render(animation=True, scene=sc.name)

def measure(png, bot):
    img = bpy.data.images.load(png); w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    a = px[..., 3:4]; rgb = np.clip(px[..., :3], 0, 1)
    if img.is_float: rgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(rgb, 1 / 2.4) - 0.055)
    flat = rgb.reshape(-1, 3); al = a.reshape(-1)
    mx, mn = flat.max(1), flat.min(1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    # Vectorised hue
    r_, g_, b_ = flat[:, 0], flat[:, 1], flat[:, 2]; d = np.maximum(mx - mn, 1e-6)
    hue = np.where(mx == r_, ((g_ - b_) / d) % 6, np.where(mx == g_, (b_ - r_) / d + 2, (r_ - g_) / d + 4)) * 60
    th = colorsys.rgb_to_hsv(*[c / 255 for c in BOTS[bot]["target"]])[0] * 360
    dh = np.abs((hue - th + 180) % 360 - 180)
    for win in (22, 35, 50):
        m = (al > 0.99) & (sat > 0.25) & (mx > 0.3) & (dh < win)
        if m.sum() > 500: break
    sel = flat[m]
    bpy.data.images.remove(img)
    return tuple(int(round(v * 255)) for v in np.median(sel, axis=0)), int(m.sum())

colors = build_team()

if mode == "save":
    path = args[1]
    show_only("pm")
    bpy.ops.wm.save_as_mainfile(filepath=path, copy=True)
    print("SAVED", path)
elif mode == "calibrate":
    bot, out_dir = args[1], args[2]; device = args[3] if len(args) > 3 else "CPU"
    os.makedirs(out_dir, exist_ok=True)
    render_settings(device); show_only(bot)
    lin = colors.get(bot) or initial_guess(bot)
    tgt = BOTS[bot]["target"]; tl = [s2l(c) for c in tgt]
    prev = None; best = (1e9, lin)
    for it in range(9):
        set_fur(bot, lin)
        d = os.path.join(out_dir, f"{bot}_it{it}"); os.makedirs(d, exist_ok=True)
        render(os.path.join(d, "frame_####"), 192, 48, 1, 1)
        med, n = measure(os.path.join(d, "frame_0001.png"), bot)
        if n < 500 and prev is not None:          # overshot out of the hue window: halve the step back
            print(f"CAL {bot} it={it} lost the coat (n={n}); backing off", flush=True)
            lin = [math.exp((math.log(a) + math.log(b)) / 2) for a, b in zip(prev[0], lin)]
            continue
        # A channel already at its floor (input ~0, still too bright: the sheen's white) can't go lower; ignore it.
        err = max(abs(a - b) for i, (a, b) in enumerate(zip(med, tgt)) if not (lin[i] <= 1.2e-4 and a > b))
        print(f"CAL {bot} it={it} lin={[round(v, 5) for v in lin]} median={med} n={n} target={tgt} err={err}", flush=True)
        if err < best[0]: best = (err, list(lin))
        colors_now = json.load(open(os.path.join(HERE, "colors.json"))) if os.path.exists(os.path.join(HERE, "colors.json")) else {}
        colors_now[bot] = [round(v, 5) for v in best[1]]
        json.dump(colors_now, open(os.path.join(HERE, "colors.json"), "w"), indent=1)
        if err <= 3: break
        ml = [max(s2l(c), 1e-4) for c in med]
        new = []
        for ch in range(3):
            x1, y1, ys = math.log(lin[ch]), math.log(ml[ch]), math.log(tl[ch])
            slope = 1.0
            if prev is not None:
                x0, y0 = math.log(prev[0][ch]), math.log(prev[1][ch])
                if abs(x1 - x0) > 1e-4 and (y1 - y0) / (x1 - x0) > 0:
                    slope = max(0.08, min(3.0, (y1 - y0) / (x1 - x0)))
            step = max(-math.log(2.5), min(math.log(2.5), (ys - y1) / slope))
            new.append(min(1.0, max(1e-4, math.exp(x1 + step))))
        prev = (list(lin), ml)
        lin = new
    print("FINAL", bot, [round(v, 5) for v in best[1]], "err", best[0])
elif mode == "loop":
    # The idle cycle (frames 1-61, a 60-frame period: breathe, sway, one blink) sampled at n evenly spaced
    # times, so n frames loop seamlessly. Resumable: finished frames are skipped.
    bot, out_dir, res, samples, n = args[1], args[2], int(args[3]), int(args[4]), int(args[5])
    device = args[6] if len(args) > 6 else "GPU"
    os.makedirs(out_dir, exist_ok=True)
    render_settings(device); show_only(bot)
    r = sc.render
    r.use_persistent_data = True
    r.resolution_x = r.resolution_y = res; r.resolution_percentage = 100
    sc.cycles.samples = samples
    for i in range(n):
        path = os.path.join(out_dir, f"frame_{i + 1:04d}.png")
        if os.path.exists(path) and os.path.getsize(path) > 0: continue
        t = 1 + i * 60.0 / n
        sc.frame_set(int(t), subframe=t - int(t))
        r.filepath = path
        bpy.ops.render.render(write_still=True, scene=sc.name)
        print("LOOP", bot, i + 1, "of", n, flush=True)
    print("DONE loop", bot, out_dir)
else:
    bot, out_dir = args[1], args[2]
    res, samples = int(args[3]), int(args[4])
    f0 = int(args[5]); f1 = int(args[6]) if mode == "anim" else f0
    device = args[7] if (mode == "anim" and len(args) > 7) else (args[6] if (mode == "still" and len(args) > 6) else "GPU")
    os.makedirs(out_dir, exist_ok=True)
    render_settings(device); show_only(bot)
    render(os.path.join(out_dir, "frame_####"), res, samples, f0, f1, resumable=(mode == "anim"))
    if mode == "still":
        print("MEASURED", bot, measure(os.path.join(out_dir, f"frame_{f0:04d}.png"), bot))
    print("DONE", mode, bot, out_dir)
