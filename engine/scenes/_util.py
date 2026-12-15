# Shared helpers for engine scenes: primitives and a camera that frames everything.

import bpy, math
from mathutils import Vector


def _active(name):
    ob = bpy.context.active_object
    ob.name = name
    return ob


def sphere(name, r, loc=(0, 0, 0), seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=max(8, seg // 2), location=loc)
    return _active(name)


def box(name, size, loc=(0, 0, 0), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = _active(name)
    ob.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return ob


def cylinder(name, r, depth, loc=(0, 0, 0), rot=(0, 0, 0), verts=48):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=depth, vertices=verts, location=loc, rotation=rot)
    return _active(name)


def ring(name, r_in, r_out, loc=(0, 0, 0), rot=(0, 0, 0), n=96):
    """A flat band with a hole (quads between two circles)."""
    verts = [(math.cos(2 * math.pi * i / n) * rr, math.sin(2 * math.pi * i / n) * rr, 0) for rr in (r_in, r_out) for i in range(n)]
    faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return mesh(name, verts, faces, loc, rot)


def mesh(name, verts, faces, loc=(0, 0, 0), rot=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location, ob.rotation_euler = loc, rot
    return ob


def tube_arc(name, R, r, start_deg, sweep_deg, loc=(0, 0, 0), rot=(0, 0, 0), seg=96, sides=16):
    """A torus segment with closed ends: the brand mark's arc in 3D."""
    verts, faces = [], []
    steps = max(2, int(seg * sweep_deg / 360))
    for i in range(steps + 1):
        a = math.radians(start_deg + sweep_deg * i / steps)
        c, s = Vector((math.cos(a), math.sin(a), 0)), Vector((0, 0, 1))
        for j in range(sides):
            b = 2 * math.pi * j / sides
            p = c * (R + r * math.cos(b)) + s * (r * math.sin(b))
            verts.append(tuple(p))
    for i in range(steps):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(range(sides))[::-1])
    faces.append(tuple(steps * sides + j for j in range(sides)))
    return mesh(name, verts, faces, loc, rot)


def look(cam, target, el_deg, az_deg, dist):
    el, az = math.radians(el_deg), math.radians(az_deg)
    t = Vector(target)
    cam.location = t + Vector((dist * math.cos(el) * math.cos(az), dist * math.cos(el) * math.sin(az), dist * math.sin(el)))
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()


def frame(o, el=24, az=-60, lens=50, margin=1.12, ortho=False):
    """A camera looking at every mesh from (elevation, azimuth), at a distance that fits their bounding sphere."""
    pts = [ob.matrix_world @ Vector(c) for ob in bpy.context.scene.objects if ob.type == 'MESH' for c in ob.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    centre, radius = (lo + hi) / 2, (hi - lo).length / 2
    cam = bpy.data.objects.new('CAMERA', bpy.data.cameras.new('CAMERA'))
    bpy.context.scene.collection.objects.link(cam)
    aspect = o['w'] / o['h']
    if ortho:
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = radius * 2 * margin * max(1, aspect)
        dist = radius * 4
    else:
        cam.data.lens = lens
        fov = 2 * math.atan(36 / 2 / lens)                       # horizontal FOV (36 mm sensor fits width)
        fov_min = fov if aspect <= 1 else 2 * math.atan(math.tan(fov / 2) / aspect)
        dist = radius * margin / math.sin(fov_min / 2)
    look(cam, centre, el, az, dist)
    fit(cam, fill=1 / margin)
    return cam


def fit(cam, fill=0.82, rounds=4):
    """Centre the projected scene with lens shift and move the camera until it fills `fill` of the frame."""
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    sc.camera = cam
    pts = [ob.matrix_world @ Vector(c) for ob in sc.objects if ob.type == 'MESH' for c in ob.bound_box]
    W, H = sc.render.resolution_x, sc.render.resolution_y
    big = max(W, H)
    for _ in range(rounds):
        bpy.context.view_layer.update()
        v = [world_to_camera_view(sc, cam, p) for p in pts]
        xs, ys = [q.x for q in v], [q.y for q in v]
        cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        cam.data.shift_x += (cx - 0.5) * W / big                  # shift is in units of the larger side
        cam.data.shift_y += (cy - 0.5) * H / big
        k = max(max(xs) - min(xs), max(ys) - min(ys)) / fill
        if cam.data.type == 'ORTHO':
            cam.data.ortho_scale *= k
        else:
            centre = sum(pts, Vector()) / len(pts)
            d = cam.location - centre
            cam.location = centre + d * k


def signal(ob):
    ob['orrery_signal'] = True
    return ob
