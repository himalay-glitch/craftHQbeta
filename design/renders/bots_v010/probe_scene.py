import bpy
sc = bpy.context.scene
print("SCENE", sc.name, "cam", sc.camera.name if sc.camera else None, "frames", sc.frame_start, sc.frame_end, "res", sc.render.resolution_x, sc.render.resolution_y, "engine", sc.render.engine)
print("VIEW", sc.view_settings.view_transform, sc.view_settings.look, sc.view_settings.exposure)
def walk(c, d=0):
    print("  " * d + f"COLL {c.name} hide_render={c.hide_render} objs={len(c.objects)}")
    for ch in c.children: walk(ch, d + 1)
walk(sc.collection)
for o in sorted(bpy.data.objects, key=lambda o: o.name):
    colls = [c.name for c in o.users_collection]
    extra = ""
    if o.type == "MESH":
        extra = f"verts={len(o.data.vertices)} mods={[m.type+':'+m.name for m in o.modifiers]} mats={[s.material.name if s.material else None for s in o.material_slots]}"
        if o.particle_systems: extra += f" PS={[ (p.name, p.settings.name, p.settings.count, p.settings.hair_length) for p in o.particle_systems]}"
        vg = [g.name for g in o.vertex_groups]
        if vg: extra += f" VG={vg[:6]}"
    if o.animation_data and o.animation_data.action: extra += f" ACT={o.animation_data.action.name}"
    if o.parent: extra += f" parent={o.parent.name}"
    print(f"OBJ {o.name} {o.type} {colls} loc={tuple(round(v,3) for v in o.location)} dims={tuple(round(v,3) for v in o.dimensions)} {extra}")
for a in bpy.data.actions: print("ACTION", a.name, a.frame_range[:], len(a.fcurves))
for k in bpy.data.shape_keys: print("SHAPEKEYS", k.user.name if k.user else None, [b.name for b in k.key_blocks])
