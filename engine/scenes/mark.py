# Scene "mark": the ARM brand mark (assets/brand) in 3D. On the 24 grid: a 240° arc of radius 9.75 around the
# centre, an arm at 45° to the planet, the sun at the centre. Grid units / 10 here. The planet is the signal.

import math
from _util import tube_arc, cylinder, sphere, frame, signal

CREASE = 140


def build(o):
    # arc from 210° anticlockwise through 0° to 90° (the SVG path M12 2.25 A9.75 … 3.56 16.88)
    tube_arc('ARC', 0.975, 0.07, -150, 240, seg=120, sides=14)
    L = math.hypot(0.69, 0.69)
    cylinder('ARM', 0.055, L, loc=(0.345, 0.345, 0), rot=(0, math.radians(90), math.radians(45)), verts=24)
    sphere('SUN', 0.19, (0, 0, 0), 40)
    signal(sphere('PLANET', 0.16, (0.69, 0.69, 0), 32))
    return frame(o, el=52, az=-80, lens=60, margin=1.3)


def META(o):
    return {'caption': 'ARM MARK · ORRERY OS V1 · 3D'}
