# Scene "mark": the ARM brand mark (assets/brand) in 3D. On the 24 grid: a 240° arc of radius 9.75 around the
# centre, an arm at 45° to the planet, the sun at the centre. Grid units / 10 here. The planet is the signal.

import bpy, math
from mathutils import Matrix
from _util import tube_arc, cylinder, sphere, frame, signal, look

CREASE = 140


def build(o):
    # arc from 210° anticlockwise through 0° to 90° (the SVG path M12 2.25 A9.75 … 3.56 16.88)
    tube_arc('ARC', 0.975, 0.07, -150, 240, seg=120, sides=14)
    L = math.hypot(0.69, 0.69)
    cylinder('ARM', 0.055, L, loc=(0.345, 0.345, 0), rot=(0, math.radians(90), math.radians(45)), verts=24)
    sphere('SUN', 0.19, (0, 0, 0), 40)
    signal(sphere('PLANET', 0.16, (0.69, 0.69, 0), 32))
    if o.get('turntable'):
        # boot splash: camera fixed on the sun at the centre, far enough for the whole arc at any angle
        cam = bpy.data.objects.new('CAMERA', bpy.data.cameras.new('CAMERA'))
        bpy.context.scene.collection.objects.link(cam)
        cam.data.lens = 60
        reach = 0.975 + 0.07 + 0.08                      # arc radius + tube + planet overhang
        look(cam, (0, 0, 0), 52, -80, reach * 1.18 / math.sin(math.atan(36 / 2 / 60)))
    else:
        cam = frame(o, el=52, az=-80, lens=60, margin=1.3)
    # --spin <deg>: turn the mark about its centre after framing, so a turntable keeps one camera and one scale
    spin = math.radians(float(o.get('spin') or 0))
    if spin:
        rz = Matrix.Rotation(spin, 4, 'Z')
        for ob in bpy.context.scene.objects:
            if ob.type == 'MESH':
                ob.matrix_world = rz @ ob.matrix_world
    return cam


def META(o):
    return {'caption': 'ARM MARK · ORRERY OS V1 · 3D'}
