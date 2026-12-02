import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
for name in ("SM_Asker_Body", "SM_Checker_Body", "SM_Builder_Body"):
    ob = bpy.data.objects[name]; me = ob.data
    bb = [Vector(v) for v in ob.bound_box]
    mn = Vector((min(v.x for v in bb), min(v.y for v in bb), min(v.z for v in bb))); mx = Vector((max(v.x for v in bb), max(v.y for v in bb), max(v.z for v in bb)))
    print("BODY", name, "min", tuple(round(c, 4) for c in mn), "max", tuple(round(c, 4) for c in mx), "local", tuple(round(c,4) for c in ob.location), "scale", tuple(round(c,3) for c in ob.scale))
    t = BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
    row = []
    for x in [-0.036, -0.03, -0.024, -0.018, -0.012, -0.006, 0.0]:
        hit = t.ray_cast(Vector((x, 0.0, 0.1)), Vector((0, 0, -1)))
        row.append((x, round(hit[0].z, 4) if hit[0] else None))
    print("  TOP z along x (y=0):", row)
    rowy = []
    for y in [-0.024, -0.018, -0.012, -0.006, 0.0, 0.012]:
        hit = t.ray_cast(Vector((0.0, y, 0.1)), Vector((0, 0, -1)))
        rowy.append((y, round(hit[0].z, 4) if hit[0] else None))
    print("  TOP z along y (x=0):", rowy)
    front = t.ray_cast(Vector((0, -0.1, -0.005)), Vector((0, 1, 0)))
    print("  FRONT y at eye height:", round(front[0].y, 4) if front[0] else None)
cam = bpy.data.objects["CAM_Avatar"]
print("CAM", tuple(round(c,4) for c in cam.location), tuple(round(c,3) for c in cam.rotation_euler), cam.data.type, round(cam.data.lens,2), round(cam.data.ortho_scale,4), cam.data.sensor_width)
