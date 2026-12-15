# Scene "orrery": the Sun, six planets on their orbits at their real mean longitudes for the date, Saturn's ring,
# the Moon around Earth. Earth is the signal object (accent). Distances and sizes are not to scale: the orbits are
# spread so every planet reads, and the order and angles are real (same elements as assets/wallpapers/build.mjs).
# --bodies none: the moving wallpaper's still layer. Same camera (framed on every body first), then only the orbits
# and the Sun are drawn; META carries the camera's projection so the bodies can be drawn live on top of the image.

import bpy, math
from datetime import datetime, timezone
from mathutils import Vector, Euler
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
SATURN_RING = (1.35, 2.1, 26.7, 40)   # inner and outer radius (× Saturn's), tilt and turn (deg)
MOON = (0.5, 0.06)                     # orbit radius around Earth, body radius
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
            mpos = pos + Vector((math.cos(math.radians(m)) * MOON[0], math.sin(math.radians(m)) * MOON[0], 0))
            _circle('ORBIT.MOON', MOON[0], pos, 96)['orrery_signal'] = True
            moon = _sphere('MOON', MOON[1], mpos, 16)
            moon['orrery_signal'] = True
        if name == 'SATURN':
            # a flat ring with a hole (quads between two circles), tilted like Saturn's 26.7° axis
            n, r_in, r_out = 96, r * SATURN_RING[0], r * SATURN_RING[1]
            verts = [(math.cos(2 * math.pi * i / n) * rr, math.sin(2 * math.pi * i / n) * rr, 0) for rr in (r_in, r_out) for i in range(n)]
            faces = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
            mesh = bpy.data.meshes.new('SATURN.RING')
            mesh.from_pydata(verts, [], faces)
            ring = bpy.data.objects.new('SATURN.RING', mesh)
            bpy.context.scene.collection.objects.link(ring)
            ring.location = pos
            ring.rotation_euler = (math.radians(SATURN_RING[2]), 0, math.radians(SATURN_RING[3]))

    # camera: 28° above the ecliptic, looking from the -y side; fitted to the frame (any size or aspect)
    from _util import frame
    cam = frame(o, el=28, az=-90, lens=40, margin=1.06)
    if o.get('bodies') == 'none':
        moving = {n for n, *_ in PLANETS} | {'MOON', 'ORBIT.MOON', 'SATURN.RING'}
        for ob in [ob for ob in bpy.data.objects if ob.name in moving]:
            bpy.data.objects.remove(ob, do_unlink=True)
        bodies = {'SUN': bodies['SUN']}
    _state['cam'], _state['bodies'], _state['live'] = cam, bodies, o.get('bodies') == 'none'
    return cam


def META(o):
    """Label anchors: each body's screen position and on-screen radius (px), for the styler."""
    sc, cam = bpy.context.scene, _state['cam']
    right = cam.matrix_world.to_3x3() @ Vector((1, 0, 0))
    lab = {}
    for name, (pos, r) in _state['bodies'].items():
        v, e = world_to_camera_view(sc, cam, pos), world_to_camera_view(sc, cam, pos + right * r)
        lab[name] = [round(v.x * o['w'], 1), round((1 - v.y) * o['h'], 1), round(abs(e.x - v.x) * o['w'], 1)]
    meta = {'date': _state['date'], 'labels': lab, 'signal': ['EARTH'],
            'caption': f"HELIOCENTRIC · {_state['date']} · NOT TO SCALE"}
    if _state['live']:
        # pixel = ((x/w + 1) / 2 · width, (1 − y/w) / 2 · height) with (x, y, _, w) = proj · (X, Y, Z, 1)
        dg = bpy.context.evaluated_depsgraph_get()
        P = cam.calc_matrix_camera(dg, x=o['w'], y=o['h']) @ cam.matrix_world.inverted()
        def px(p):
            v = P @ Vector((p.x, p.y, p.z, 1))
            return ((v.x / v.w + 1) / 2 * o['w'], (1 - v.y / v.w) / 2 * o['h'])
        # check against Blender's own projection: the live drawing must land exactly on the rings
        err = 0
        for _, _, _, R, _ in PLANETS:
            for a in range(0, 360, 30):
                p = Vector((math.cos(math.radians(a)) * R, math.sin(math.radians(a)) * R, 0))
                v, q = world_to_camera_view(sc, cam, p), px(p)
                err = max(err, abs(v.x * o['w'] - q[0]), abs((1 - v.y) * o['h'] - q[1]))
        assert err < 0.5, f'projection off by {err:.2f} px'
        # Saturn's ring outline (two circles), as offsets from Saturn's centre
        rot = Euler((math.radians(SATURN_RING[2]), 0, math.radians(SATURN_RING[3]))).to_matrix()
        r_sat = next(r for n, *_, r in PLANETS if n == 'SATURN')
        ring = [[[round(c, 4) for c in rot @ Vector((math.cos(2 * math.pi * i / 64) * k * r_sat, math.sin(2 * math.pi * i / 64) * k * r_sat, 0))]
                 for i in range(64)] for k in SATURN_RING[:2]]
        meta['live'] = {'proj': [round(P[i][j], 7) for i in range(4) for j in range(4)],
                        'right': [round(c, 6) for c in right], 'planets': PLANETS, 'moon': MOON, 'saturnRing': ring,
                        'signal': ['EARTH', 'MOON'], 'check_px': round(err, 3)}
    return meta
