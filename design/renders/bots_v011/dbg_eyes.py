import bpy, sys
sys.argv = [sys.argv[0], "--", "still", "pm", "/tmp/none", "64", "1"]
src = open(__file__.replace("dbg_eyes.py", "team2.py")).read()
src = src[:src.index('if mode == "save":')]
exec(compile(src, "team2.py", "exec"))
c, body = build("pm", M)
for n in ("T2_pm_Eye_L", "T2_pm_Eye_L_ClearProxy"):
    o = bpy.data.objects[n]
    print("DBG", n, "loc", tuple(round(v, 4) for v in o.location), "world", tuple(round(v, 4) for v in o.matrix_world.translation), "hide_vp", o.hide_viewport)
vg = body.vertex_groups["T2_FurDensity"]
import mathutils
e = bpy.data.objects["T2_pm_Eye_L"]
near = [v for v in body.data.vertices if (v.co - e.location).length < 0.008]
ws = sorted(vg.weight(v.index) for v in near)
print("DBG weights within 8 mm of the left eye:", len(ws), "min", round(ws[0], 3), "median", round(ws[len(ws)//2], 3), "zeros", sum(1 for w in ws if w < 0.05))
