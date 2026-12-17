"""Build the editable Blender scene from the training simulation.
Run after scene.py with Blender 4.3.2, e.g.
  blender --factory-startup -b --python-exit-code 1 -P pack.py -- --out lesson.blend

All meshes and animation curves are native Blender data. The saved file has no
external dependencies and does not need Python auto-execution.
"""
import argparse
import json
import math
import struct
import sys
from pathlib import Path

import bpy
from mathutils import Matrix, Vector
import numpy as np

HERE = Path(__file__).resolve().parent
DEFAULT_FILE = "Bicycle_Rule_Coach_3D.blend"
CUTS = [(0, "川の土手 / River path"), (9, "交差点 / Crossing"),
        (24, "駅前商店街 / Shopping street"), (33, "街道沿い / Sidewalk"),
        (41, "共用通路 / Greenway"), (48, "住宅街 / Residential lane")]
KINDS = ("Paint", "Asphalt", "Grass", "Glass", "Metal", "Water",
         "Leaves", "Light", "Marking")
COLLECTIONS = {}
PARENTS = {}


def read(stream, shape, typ="<f4"):
    count = int(np.prod(shape))
    buff = np.fromfile(stream, dtype=typ, count=count)
    if buff.size != count:
        raise ValueError("Incomplete scene data")
    return buff.reshape(shape)


def linear(v):
    f = v / 255.0
    return f / 12.92 if f <= 0.04045 else ((f+0.055)/1.055)**2.4


def make_material(row):
    r, g, b, kind = (int(i) for i in row)
    rgba = (linear(r), linear(g), linear(b), 1.0)
    mat = bpy.data.materials.new(f"{KINDS[kind]} {r:02X}{g:02X}{b:02X}")
    mat.use_nodes = True
    mat.diffuse_color = rgba
    mat.roughness = {3: .19, 4: .26, 5: .14}.get(kind, .76)
    mat.metallic = {3: .21, 4: .63, 5: .25}.get(kind, 0)
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = mat.roughness
    bsdf.inputs["Metallic"].default_value = mat.metallic
    bsdf.inputs["Specular IOR Level"].default_value = .37 if kind in (3,4,5) else .14
    if kind == 7:
        bsdf.inputs["Emission Color"].default_value = rgba
        bsdf.inputs["Emission Strength"].default_value = 1.35
    if kind in (1,2,5,6,8):
        pos = nodes.new("ShaderNodeNewGeometry")
        pos.location = (-980, 130)
        texture = nodes.new("ShaderNodeTexNoise")
        texture.location = (-780, 130)
        texture.inputs["Scale"].default_value = {1: 39, 2: 3.7, 5: 4, 6: 14, 8: 98}[kind]
        texture.inputs["Detail"].default_value = 2
        texture.inputs["Roughness"].default_value = .69
        links.new(pos.outputs['Position'], texture.inputs['Vector'])
        ramp = nodes.new("ShaderNodeValToRGB")
        ramp.location = (-528, 130)
        for el, mult in zip(ramp.color_ramp.elements, (.48,1.48)):
            el.color = tuple(c*mult for c in rgba[:3]) + (1,)
        links.new(texture.outputs['Fac'], ramp.inputs['Fac'])
        links.new(ramp.outputs['Color'], bsdf.inputs['Base Color'])
        if kind in (1,5):
            bump = nodes.new('ShaderNodeBump')
            bump.location = (-285,-260)
            bump.inputs["Strength"].default_value = .24
            bump.inputs["Distance"].default_value = .028 if kind == 5 else .0018
            links.new(texture.outputs["Fac"], bump.inputs["Height"])
            links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def collection(name, parent=None):
    key = (parent.name if parent else "", name)
    if key not in COLLECTIONS:
        c = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(c)
        COLLECTIONS[key] = c
    return COLLECTIONS[key]


def add_object(name, data, coll):
    ob = bpy.data.objects.new(name, data)
    coll.objects.link(ob)
    return ob


def section(chapter, label, has_pos):
    if label in ("First-person handlebars", "Rider - gloves and sleeves"):
        return collection("00  Camera and bicycle / 撮影用自転車"), None
    c = collection(chapter)
    # An editable parent lets each person be moved as a whole.
    if has_pos and ' / ' in label:
        actor = label.split(' / ', 1)[0]
    elif label.startswith(("Oncoming city bicycle", "Spoked wheel", "Pedal", "Crank",
                           "Greenway Oncoming city bicycle", "Greenway Spoked wheel")):
        actor = 'Greenway cyclist' if 'Greenway' in chapter else 'Cyclist'
    else:
        return collection(("Traffic" if has_pos else "Environment") + " | " + chapter, c), None
    group = collection(actor, c)
    if group.name not in PARENTS:
        root = add_object(actor + " [move]", None, group)
        root.empty_display_type = 'PLAIN_AXES'
        root.empty_display_size = .16
        root["Edit"] = "Translate here to offset the whole trajectory."
        PARENTS[group.name] = root
    return group, PARENTS[group.name]


def mesh_object(label, pts, triangles, indices, materials, coll, actor):
    mesh = bpy.data.meshes.new(label)
    nv, nf = len(pts), len(triangles)
    mesh.vertices.add(nv)
    mesh.vertices.foreach_set('co', pts.ravel())
    mesh.loops.add(nf * 3)
    mesh.loops.foreach_set('vertex_index', triangles.ravel().view(np.int32))
    mesh.polygons.add(nf)
    mesh.polygons.foreach_set('loop_start', np.arange(nf, dtype=np.int32)*3)
    palette, local = np.unique(indices, return_inverse=True)
    for key in palette:
        mesh.materials.append(materials[int(key)])
    mesh.polygons.foreach_set("material_index", local.astype(np.int32).ravel())
    mesh.update(calc_edges=True)
    ob = add_object(label, mesh, coll)
    if actor:
        ob.parent = actor
    return ob


def channel(target, prop, values, frames, index=None, hold=False):
    data = np.asarray(values, dtype=np.float32)
    setattr_val = float(data[0])
    if index is None:
        setattr(target, prop, setattr_val)
    else:
        getattr(target, prop)[index] = setattr_val
    # Preserve both ends of each hold. Sparse curves keep inactive scenes small.
    changed = np.flatnonzero(data[1:] != data[:-1])
    if not len(changed):
        return
    ids = np.unique(np.r_[changed, changed+1])
    if not target.animation_data:
        target.animation_data_create()
    if not target.animation_data.action:
        target.animation_data.action = bpy.data.actions.new("Motion " + target.name)
    curves = target.animation_data.action.fcurves
    curve = curves.new(data_path=prop, index=index or 0, action_group=prop)
    points = curve.keyframe_points
    points.add(len(ids))
    keys = np.column_stack((frames[ids], data[ids])).astype(np.float32)
    points.foreach_set("co", keys.ravel())
    interp = 'CONSTANT' if hold else 'LINEAR'
    for k in points:
        k.interpolation = interp
    curve.update()


def animate(ob, mats):
    changes = np.flatnonzero(np.any(mats[1:] != mats[:-1], axis=(1,2)))
    selected = np.unique(np.r_[0,changes,changes+1])
    frames = selected+1
    loc, rot, scale = [], [], []
    last_q = None
    ob.rotation_mode = 'QUATERNION'
    for i in selected:
        m = Matrix(mats[i].tolist() + [[0.,0.,0.,1.]])
        pos, q, size = m.decompose()
        if last_q is not None and last_q.dot(q) < 0:
            q.negate()
        loc.append(tuple(pos))
        rot.append(tuple(q))
        scale.append(tuple(size))
        last_q = q
    for prop, arr in [('location',loc), ('rotation_quaternion',rot), ('scale',scale)]:
        data = np.asarray(arr, dtype=np.float32)
        if prop == 'scale':
            data[np.abs(1-data) < 2e-6] = 1
        for j, v in enumerate(data.T):
            channel(ob, prop, v, frames, j, hold=ob.name in ('Red','Green'))


def camera(scene, samples, fps):
    c = bpy.data.cameras.new("Rider • 36 mm sensor")
    c.sensor_fit = 'HORIZONTAL'
    c.sensor_width = 36
    c.clip_start = .018
    c.clip_end = 520.
    c.display_size = .28
    c.passepartout_alpha = 1
    cam = add_object("POV / 自転車の目線", c, collection("00  Camera and bicycle / 撮影用自転車"))
    cam.rotation_mode = 'XYZ'
    scene.camera = cam
    frames = np.arange(1,len(samples)+1)
    t = (frames-1)/fps
    for i in range(3):
        channel(cam, 'location', samples[:, i], frames, i)
    channel(cam, 'rotation_euler', samples[:, 4] + math.pi/2, frames, 0)
    channel(cam, 'rotation_euler', samples[:, 3], frames, 2)
    channel(c, 'lens', 36*np.where((9 <= t) & (t < 24), .615, .539), frames, hold=True)
    for i, (sec, title) in enumerate(CUTS,1):
        frame = int(sec*fps)+1
        if frame <= len(samples):
            scene.timeline_markers.new(f"{i:02d}  {title}", frame=frame)
    return cam


def daylight(scene):
    sun = bpy.data.lights.new("Morning light", 'SUN')
    sun.energy = 3.15
    sun.color = (1., .913, .801)
    sun.angle = .039
    obj = add_object("Sun / 朝の光", sun, collection("Lighting / 照明"))
    obj.location = (-4,-6,12)
    obj.rotation_euler = Vector((-.63, -.54, .83)).to_track_quat('Z','Y').to_euler()
    world = bpy.data.worlds.new("Clear sky")
    scene.world = world
    world.use_nodes = True
    world.color = (.38,.62,.85)
    nodes, links = world.node_tree.nodes, world.node_tree.links
    bg = nodes.get('Background')
    bg.inputs['Strength'].default_value = .66
    bg.inputs['Color'].default_value = (.69,.8,1.,1.)
    tex = nodes.new('ShaderNodeTexCoord')
    tex.location = (-935,340)
    xyz = nodes.new('ShaderNodeSeparateXYZ')
    xyz.location = (-700,340)
    links.new(tex.outputs['Generated'],xyz.inputs['Vector'])
    ramp = nodes.new('ShaderNodeValToRGB')
    ramp.location = (-500,340)
    ramp.color_ramp.elements[0].color = (.86,.923,.985,1.)
    ramp.color_ramp.elements[1].color = (.093,.37,.745,1.)
    ramp.color_ramp.elements[1].position = .52
    links.new(xyz.outputs['Z'], ramp.inputs['Fac'])
    visible = nodes.new('ShaderNodeBackground')
    visible.location = (-165,322)
    links.new(ramp.outputs['Color'],visible.inputs['Color'])
    path = nodes.new("ShaderNodeLightPath")
    path.location = (88,560)
    mix = nodes.new('ShaderNodeMixShader')
    mix.location = (410,226)
    out = nodes.get('World Output')
    out.location = (660,226)
    links.new(path.outputs['Is Camera Ray'],mix.inputs[0])
    links.new(bg.outputs[0],mix.inputs[1])
    links.new(visible.outputs[0],mix.inputs[2])
    links.new(mix.outputs[0],out.inputs[0])


def configure(scene, n, fps):
    scene.name = "Bicycle Rule Coach | 自転車の安全講習"
    scene.unit_settings.system = 'METRIC'
    scene.frame_start, scene.frame_end = 1, n
    scene.render.fps = fps
    scene.render.fps_base = 1
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 32
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = False
    scene.render.resolution_percentage = 100
    scene.render.resolution_x, scene.render.resolution_y = 1280,720
    scene.render.use_motion_blur = False
    scene.render.filepath = "//frames/ride-"
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'Standard'
    scene.sync_mode = 'FRAME_DROP'
    daylight(scene)
    guide = bpy.data.texts.new("START HERE / はじめに")
    guide.write("自転車ルールコーチ　3D講習用の編集データ\n"
                "架空の街を自転車の視点から走行する教材です。1単位は1メートルです。\n"
                "スペースキーで再生し、テンキー0でカメラと自由視点を切り替えます。\n"
                "移動物体の動きはキーフレームで編集できます。\n"
                "音声、字幕、終幕は動画の編集時に追加しています。\n"
                "動画と同じ形状・軌道を使い、Blenderでの光と素材の見え方には差があります。\n\n"
                "An original fictional streetscape. One unit is one meter.\n"
                "Space plays the timeline. Numpad 0 toggles the rider view.\n"
                "The 3D shots use the same trajectories as the video. Lighting and shading differ.\n"
                "Captions, audio and the end card were added in post-production.\n\n")
    for sec, title in CUTS:
        if sec * fps < n:
            guide.write(f"{1 + fps * sec:4d}   {sec:02d}s   {title}\n")


def setup_view(scene, camera_object, fps):
    scene.frame_set(min(1+int(3.8*fps),scene.frame_end))
    bpy.context.view_layer.objects.active = camera_object
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.camera = camera_object
            space.region_3d.view_perspective = 'CAMERA'
            space.region_3d.view_camera_zoom = 9
            space.clip_start = .02
            space.clip_end = 1500
            space.overlay.show_overlays = False
            space.shading.type = 'SOLID'
            space.shading.light = 'STUDIO'
            space.shading.color_type = 'MATERIAL'
            space.shading.background_type = 'WORLD'
            space.shading.show_cavity = True
            space.shading.cavity_type = 'SCREEN'
            space.shading.show_shadows = True
            space.shading.show_specular_highlight = False


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--source", type=Path, default=HERE/"river.bin")
    args.add_argument("--out", type=Path, default=HERE/DEFAULT_FILE)
    opt = args.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    with opt.source.open('rb') as stream:
        count, ncols, n, fps = struct.unpack('<4I',stream.read(16))
        path = opt.source.with_name('chapters.json')
        chapters = (json.loads(path.read_text(encoding='utf-8')) if path.exists()
                    else ['01 River and junction']*count)
        if len(chapters) != count:
            raise ValueError('Chapter list does not match mesh count')
        configure(scene, n, fps)
        materials = [make_material(row) for row in read(stream,(ncols,4),'u1')]
        camera_object = camera(scene,read(stream, (n,5)),fps)
        for i in range(count):
            name = stream.read(64).split(b'\0')[0].decode()
            nv, nf, dynamic = struct.unpack('<3I',stream.read(12))
            pts = read(stream,(nv,3))
            triangles = read(stream,(nf,3),'<u4')
            indices = read(stream,(nf,),'<u4')
            mats = read(stream,(n,3,4)) if dynamic else None
            coll, actor = section(chapters[i], name, dynamic)
            obj = mesh_object(name, pts, triangles, indices, materials, coll, actor)
            obj['source_id'] = i
            if dynamic:
                if actor:
                    # Place the pivot beside the person at the start of motion,
                    # not at the city origin several blocks away.
                    if "pivot_set" not in actor:
                        actor.location = (*mats[0,:2,3], 0.)
                        actor["pivot_set"] = True
                    mats[:, :, 3] -= np.array(actor.location, dtype=np.float32)
                animate(obj,mats)
            else:
                center = .5*(pts.min(axis=0)+pts.max(axis=0))
                obj.data.vertices.foreach_set('co',(pts-center).ravel())
                obj.data.update()
                obj.location = center
        if stream.read(1):
            raise ValueError('Unexpected trailing data')
    setup_view(scene, camera_object,fps)
    bpy.ops.wm.save_as_mainfile(filepath=str(opt.out.resolve()),compress=True)
    print(f"Saved {count} meshes, {n} frames, {fps} fps, {opt.out.stat().st_size} bytes")


if __name__ == '__main__':
    main()
