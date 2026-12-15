# Scene "probe": a deep-space probe in the spirit of the outer-planet missions (an illustration, not a model of
# a specific craft): decagonal bus, high-gain dish with its feed (the signal), magnetometer boom, power units on
# their own boom, a science platform.

import bpy, math
from _util import box, cylinder, sphere, mesh, frame, signal

CREASE = 150   # the decagonal bus shows its faces


def dish(name, R, depth, loc, rings=8, seg=48):
    """A paraboloid opening towards +z, apex at loc."""
    verts = [(0, 0, 0)]
    for i in range(1, rings + 1):
        r = R * i / rings
        for j in range(seg):
            a = 2 * math.pi * j / seg
            verts.append((r * math.cos(a), r * math.sin(a), depth * (r / R) ** 2))
    faces = [(0, 1 + j, 1 + (j + 1) % seg) for j in range(seg)]
    for i in range(rings - 1):
        b0, b1 = 1 + i * seg, 1 + (i + 1) * seg
        faces += [(b0 + j, b1 + j, b1 + (j + 1) % seg, b0 + (j + 1) % seg) for j in range(seg)]
    return mesh(name, verts, faces, loc)


def ribs(name, R, depth, loc, n=12, rings=(0.45, 0.75), seg=96):
    """The dish's ribs and two hoops as loose edges, lifted a hair above the surface so they read."""
    verts, edges = [], []
    lift = 0.012
    for j in range(n):
        a = 2 * math.pi * j / n
        base = len(verts)
        for i in range(9):
            r = R * i / 8
            verts.append((r * math.cos(a), r * math.sin(a), depth * (r / R) ** 2 + lift))
        edges += [(base + i, base + i + 1) for i in range(8)]
    for f in rings:
        base, r = len(verts), R * f
        verts += [(r * math.cos(2 * math.pi * j / seg), r * math.sin(2 * math.pi * j / seg), depth * f * f + lift) for j in range(seg)]
        edges += [(base + j, base + (j + 1) % seg) for j in range(seg)]
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, edges, [])
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    return ob


def build(o):
    cylinder('BUS', 0.55, 0.45, loc=(0, 0, 0), verts=10)
    dish('DISH', 1.85, 0.42, (0, 0, 0.3))
    ribs('DISH.RIBS', 1.85, 0.42, (0, 0, 0.3))
    cylinder('FEED.STRUT', 0.025, 0.95, loc=(0, 0, 0.78))
    signal(sphere('FEED', 0.09, (0, 0, 1.27), 24))
    # magnetometer boom along +x
    cylinder('MAG.BOOM', 0.02, 5.2, loc=(3.1, 0, -0.1), rot=(0, math.radians(90), 0), verts=12)
    box('MAG.SENSOR', (0.16, 0.16, 0.16), loc=(5.75, 0, -0.1))
    # power units: three stacked cylinders with fins on a boom towards -x, -y
    a = math.radians(225)
    d = (math.cos(a), math.sin(a), 0)
    cylinder('RTG.BOOM', 0.025, 2.0, loc=(d[0] * 1.5, d[1] * 1.5, -0.1), rot=(0, math.radians(90), a), verts=12)
    for k in range(3):
        c = (d[0] * (1.9 + k * 0.42), d[1] * (1.9 + k * 0.42), -0.1)
        cylinder(f'RTG.{k}', 0.16, 0.36, loc=c, rot=(0, math.radians(90), a), verts=6)
    # science platform on a boom towards -x, +y
    b = math.radians(150)
    e = (math.cos(b), math.sin(b), 0)
    cylinder('SCI.BOOM', 0.025, 2.2, loc=(e[0] * 1.6, e[1] * 1.6, -0.1), rot=(0, math.radians(90), b), verts=12)
    box('SCI.PLATFORM', (0.42, 0.34, 0.3), loc=(e[0] * 2.8, e[1] * 2.8, -0.1), rot=(0, 0, b))
    cylinder('SCI.CAMERA', 0.07, 0.34, loc=(e[0] * 2.8, e[1] * 2.8, 0.18), rot=(math.radians(70), 0, b), verts=16)
    return frame(o, el=34, az=-58, lens=45, margin=1.15)


def META(o):
    return {'caption': 'PROBE · ILLUSTRATION · NOT TO SCALE'}
