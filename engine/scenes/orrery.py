# Scene "orrery": the Sun, six planets on their orbits at their real mean longitudes for the date, Saturn's ring,
# the Moon around Earth. Earth is the signal object (accent). Distances and sizes are not to scale: the orbits are
# spread so every planet reads, and the order and angles are real (same elements as assets/wallpapers/build.mjs).

import bpy, math
from datetime import datetime, timezone
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

# name, mean longitude at J2000 (deg), period (days), orbit radius, body radius
PLANETS = [
    ('MERCURY', 252.25, 87.969, 2.0, 0.12),
    ('VENUS', 181.98, 224.701, 2.8, 0.2),
    ('EARTH', 100.46, 365.256, 3.7, 0.22),
    ('MARS', 355.43, 686.98, 4.7, 0.16),
    ('JUPITER', 34.40, 4332.59, 6.3, 0.48),
    ('SATURN', 50.08, 10759.22, 8.0, 0.4),
]
CREASE = 140   # degrees: smooth spheres show silhouettes only, Saturn's ring keeps its edges
_state = {}


def _date(o):
    if o.get('date'):
        return datetime.strptime(o['date'], '%Y-%m-%d').replace(hour=12, tzinfo=timezone.utc)
    return datetime.now(timezone.utc)


def _sphere(name, r, loc, seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg // 2, location=loc)
    ob = bpy.context.active_object
    ob.name = name
    return ob


def _circle(name, r, loc=(0, 0, 0), verts=256, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_circle_add(radius=r, vertices=verts, fill_type='NOTHING', location=loc, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    return ob


def build(o):
    date = _date(o)
    days = (date - datetime(2000, 1, 1, 12, tzinfo=timezone.utc)).total_seconds() / 86400
    _state['date'] = date.strftime('%Y-%m-%d')
    _sphere('SUN', 0.75, (0, 0, 0), 64)
    bodies = {'SUN': (Vector((0, 0, 0)), 0.75)}
    for name, L0, T, R, r in PLANETS:
        L = math.radians((L0 + 360 / T * days) % 360)
        pos = Vector((math.cos(L) * R, math.sin(L) * R, 0))
        _circle(f'ORBIT.{name}', R)
        p = _sphere(name, r, pos, 32)
        bodies[name] = (pos, r)
        if name == 'EARTH':
            p['orrery_signal'] = True
            m = (218.32 + 13.176396 * days) % 360
            mpos = pos + Vector((math.cos(math.radians(m)) * 0.5, math.sin(math.radians(m)) * 0.5, 0))
            _circle('ORBIT.MOON', 0.5, pos, 96)['orrery_signal'] = True
            moon = _sphere('MOON', 0.06, mpos, 16)
            moon['orrery_signal'] = True
        if name == 'SATURN':
            # a flat ring with a hole (quads between two circles), tilted like Saturn's 26.7° axis
            n, r_in, r_out = 96, r * 1.35, r * 2.1
            verts = [(math.cos(2 * math.pi * i / n) * rr, math.sin(2 * math.pi * i / n) * rr, 0) for rr in (r_in, r_out) for i in range(n)]
            faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
            mesh = bpy.data.meshes.new('SATURN.RING')
            mesh.from_pydata(verts, [], faces)
            ring = bpy.data.objects.new('SATURN.RING', mesh)
            bpy.context.scene.collection.objects.link(ring)
            ring.location = pos
            ring.rotation_euler = (math.radians(26.7), 0, math.radians(40))

    # camera: 28° above the ecliptic, looking at the Sun, framing Saturn's orbit
    cam = bpy.data.objects.new('CAMERA', bpy.data.cameras.new('CAMERA'))
    bpy.context.scene.collection.objects.link(cam)
    el, az, dist = math.radians(28), math.radians(-90), 22
    cam.location = (dist * math.cos(el) * math.cos(az), dist * math.cos(el) * math.sin(az), dist * math.sin(el))
    cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = 40
    _state['cam'], _state['bodies'] = cam, bodies
    return cam


def META(o):
    """Label anchors: each body's screen position and on-screen radius (px), for the styler."""
    sc, cam = bpy.context.scene, _state['cam']
    right = cam.matrix_world.to_3x3() @ Vector((1, 0, 0))
    lab = {}
    for name, (pos, r) in _state['bodies'].items():
        v, e = world_to_camera_view(sc, cam, pos), world_to_camera_view(sc, cam, pos + right * r)
        lab[name] = [round(v.x * o['w'], 1), round((1 - v.y) * o['h'], 1), round(abs(e.x - v.x) * o['w'], 1)]
    return {'date': _state['date'], 'labels': lab, 'signal': ['EARTH'],
            'caption': f"HELIOCENTRIC · {_state['date']} · NOT TO SCALE"}
