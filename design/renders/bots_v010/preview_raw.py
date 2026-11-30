# Quick shape preview of one original bot collection on the CPU (the GPU is busy). Usage: -- <collection> <out.png> [frame]
import bpy, sys
a = sys.argv[sys.argv.index("--") + 1:]
coll, out = a[0], a[1]; frame = int(a[2]) if len(a) > 2 else 1
sc = bpy.data.scenes["SC_BotAvatars"]
for c in ("02_Bot_Builder", "03_Bot_Checker", "04_Bot_Asker"):
    bpy.data.collections[c].hide_render = (c != coll)
sc.cycles.device = "CPU"; sc.cycles.samples = 24; sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = 320; sc.render.film_transparent = False
sc.frame_set(frame); sc.render.filepath = out; sc.render.image_settings.file_format = "PNG"
bpy.ops.render.render(write_still=True)
for m in bpy.data.materials:
    if m.name.startswith("MAT_Eye_Gem") and m.node_tree:
        for n in m.node_tree.nodes:
            if n.type == "VALTORGB":
                print("RAMP", m.name, n.name, [(round(e.position, 2), tuple(round(c, 3) for c in e.color[:3])) for e in n.color_ramp.elements])
            if n.type == "BSDF_PRINCIPLED":
                print("BSDF", m.name, "emission", tuple(round(c,3) for c in n.inputs["Emission Color"].default_value[:3]), n.inputs["Emission Strength"].default_value)
