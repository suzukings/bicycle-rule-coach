"""Verify a reopened .blend against its source, without changing the saved file.

blender -b lesson.blend --python-exit-code 1 -P check_blend.py -- river.bin
"""
import sys
import json
import math
import struct
from pathlib import Path
import bpy
import numpy as np

source = Path(sys.argv[sys.argv.index("--")+1]) if "--" in sys.argv else Path(__file__).with_name("river.bin")
s = bpy.context.scene
assert bpy.data.filepath, "Load the saved file first"
assert not bpy.utils.blend_paths(), "A dependency is not packed"
assert not bpy.data.libraries
assert all(not txt.use_module for txt in bpy.data.texts)
assert all(not (ob.animation_data and ob.animation_data.drivers) for ob in s.objects)
objects = [obj for obj in s.objects if obj.type == 'MESH']
by_id = {ob['source_id']:ob for ob in objects}
moving, transforms = [], []
triangles = 0
err_geometry = 0
with source.open('rb') as binary:
    count, ncols, frames, fps = struct.unpack('<4I', binary.read(16))
    assert count == len(objects) == len(by_id)
    assert (s.frame_start, s.frame_end, s.render.fps, s.render.fps_base) == (1, frames, fps, 1)
    assert (s.render.resolution_x, s.render.resolution_y) == (1280,720)
    assert s.camera.data.sensor_fit == 'HORIZONTAL' and s.camera.data.sensor_width == 36
    assert sorted(marker.frame for marker in s.timeline_markers) == [
        fps*t+1 for t in (0,9,24,33,41,48) if fps*t < frames]
    binary.seek(4*ncols,1)
    camera = np.fromfile(binary, '<f4', frames*5).reshape(frames,5)
    for i in range(count):
        name = binary.read(64).split(b'\0')[0].decode()
        nv, nf, dynamic = struct.unpack('<3I',binary.read(12))
        obj = by_id[i]
        mesh = obj.data
        assert len(mesh.vertices)==nv and len(mesh.polygons)==nf
        pts = np.fromfile(binary, '<f4',nv*3).reshape(nv,3)
        xyz = np.empty(nv*3, dtype=np.float32)
        mesh.vertices.foreach_get("co", xyz)
        xyz = xyz.reshape(nv,3)
        if not dynamic:
            xyz += np.asarray(obj.location)
        err_geometry = max(err_geometry,float(np.max(np.abs(pts-xyz))))
        face_indices = np.fromfile(binary, '<u4',nf*3)
        idx = np.empty(nf*3,dtype=np.int32)
        mesh.loops.foreach_get("vertex_index",idx)
        assert np.array_equal(face_indices,idx), name
        binary.seek(4*nf,1)
        triangles += nf
        if dynamic:
            moving.append(obj)
            transforms.append(np.fromfile(binary, '<f4', frames*12).reshape(frames,3,4))
    assert binary.read(1) == b''
assert err_geometry < .00011, err_geometry
expected = np.stack(transforms,axis=1)
err_camera = err_motion = err_lens = 0.
for i, (x,y,z,a,b) in enumerate(camera):
    s.frame_set(i+1)
    c, d, f, g = math.cos(a), math.sin(a), math.cos(b), math.sin(b)
    actual = s.camera.matrix_world
    correct = [[c, d*g, d*f,x],[d,-c*g,-c*f,y],[0,f,-g,z],[0,0,0,1]]
    err_camera = max(err_camera, float(np.max(np.abs(np.asarray(actual)-correct))))
    err_lens = max(err_lens, abs(float(s.camera.data.lens) - (36*(.615 if 9*fps <= i < 24*fps else .539))))
    observed = np.array([tuple(v.matrix_world)[:3] for v in moving],dtype=np.float32)
    err_motion = max(err_motion,float(np.max(np.abs(observed-expected[i]))))
assert err_motion < 0.00011, err_motion
assert err_camera < 0.00011, err_camera
assert err_lens < 0.00011, err_lens
print(json.dumps(dict(meshes=count,triangles=triangles,frames=frames,fps=fps,
    tracks=len(moving),tracks_with_changes=len([o for o in moving if o.animation_data]),
    scene_markers=len(s.timeline_markers),external_files=0,
    camera_max_error=err_camera,lens_max_error=err_lens,geometry_max_error=err_geometry,
    transform_max_error=err_motion,size=Path(bpy.data.filepath).stat().st_size)))
