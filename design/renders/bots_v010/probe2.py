import bpy
for n in ("PS_Fur_Asker", "PS_Fur_Checker", "PS_Fur_Builder"):
    p = bpy.data.particles.get(n)
    if not p: print("noPS", n); continue
    print("PS", n, "type", p.type, "count", p.count, "children", p.child_type, p.child_percent, p.rendered_child_count, "len", p.hair_length, "mat_slot", p.material_slot, "radius", p.radius_scale, "clump", p.clump_factor, "kink", p.kink)
for o in ("SM_Asker_Body", "SM_Checker_Body", "SM_Builder_Body"):
    ob = bpy.data.objects[o]; psys = ob.particle_systems[0]
    print("PSYS", o, "vg_density", psys.vertex_group_density, "vg_length", psys.vertex_group_length, "edited", psys.is_edited, "seed", psys.seed)
    vg = ob.vertex_groups["VG_FurDensity"]
    ws = [g.weight for v in ob.data.vertices for g in v.groups if g.group == vg.index]
    import statistics
    print("  VG weights n", len(ws), "of", len(ob.data.vertices), "min", round(min(ws),3), "max", round(max(ws),3), "zeros", sum(1 for w in ws if w < 0.05))
for o in ("SM_Builder_Glasses_Rim_L", "SM_Builder_Glasses_Bridge", "SM_Builder_Glasses_Arm_L", "SM_Builder_Glasses_Lens_L", "SM_Builder_Helmet_Shell", "EMPTY_Builder_Glasses", "EMPTY_Builder_Helmet"):
    ob = bpy.data.objects[o]
    print("OBJ", o, ob.type, "parent", ob.parent.name if ob.parent else None, "loc", tuple(round(v, 4) for v in ob.location), "rot", tuple(round(v, 3) for v in ob.rotation_euler), "dims", tuple(round(v, 4) for v in ob.dimensions))
for m in ("MAT_Plastic_GlassesFrame_Black", "MAT_Glass_Lens_Clear", "MAT_Plastic_SafetyHelmet_Yellow", "MAT_Thread_Smile"):
    mt = bpy.data.materials[m]; b = next(n for n in mt.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    print("MAT", m, tuple(round(c, 3) for c in b.inputs["Base Color"].default_value[:3]), "rough", round(b.inputs["Roughness"].default_value, 2))
for a in ("EMPTY_AskerAction", "EMPTY_CheckerAction", "EMPTY_Asker_Eye_LAction"):
    act = bpy.data.actions[a]
    for fc in act.fcurves:
        ks = [(round(k.co[0]), round(k.co[1], 4)) for k in fc.keyframe_points]
        print("FC", a, fc.data_path, fc.array_index, ks[:14])
