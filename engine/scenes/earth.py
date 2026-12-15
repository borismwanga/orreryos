# Scene "earth": the main PC (0xD01) on its desk: a tower and three screens, the main one landscape between two
# portrait ones (as Earth's real setup). Illustrative: the case and screen models are generic, not the real ones.
# The main screen is the signal ("you are here").

import math
from _util import box, cylinder, ring, frame, signal

CREASE = 150


def screen(name, w, h, x, y, yaw, sig=False):
    """A thin panel with its display inset, a neck and a foot. Bottom of the panel at z = 0.25."""
    z = 0.25 + h / 2
    rot = (0, 0, math.radians(yaw))
    p = box(f'{name}.PANEL', (w, 0.04, h), loc=(x, y, z), rot=rot)
    # the display: a slightly raised inset on the front (-y) face
    dx, dy = math.sin(math.radians(yaw)) * -0.025, -math.cos(math.radians(yaw)) * 0.025
    d = box(f'{name}.DISPLAY', (w - 0.06, 0.006, h - 0.06), loc=(x + dx, y + dy, z), rot=rot)
    if sig:
        signal(d)
    bx, by = math.sin(math.radians(yaw)) * 0.06, math.cos(math.radians(yaw)) * 0.06
    box(f'{name}.NECK', (0.06, 0.04, 0.32), loc=(x + bx, y + by, 0.16 + 0.05), rot=rot)
    box(f'{name}.FOOT', (0.26, 0.2, 0.02), loc=(x + bx, y + by, 0.01), rot=rot)
    return p


def build(o):
    box('DESK', (3.2, 0.9, 0.04), loc=(0, 0.15, -0.02))
    screen('MAIN', 1.2, 0.68, 0, 0, 0, sig=True)                       # 2560 × 1440
    screen('LEFT', 0.34, 0.6, -0.95, -0.05, 22)                         # portrait 1080 × 1920
    screen('RIGHT', 0.34, 0.6, 0.95, -0.05, -22)
    # the tower beside the desk, front towards -y
    tx, ty = 1.95, 0.1
    box('TOWER', (0.23, 0.47, 0.48), loc=(tx, ty, 0.24 - 0.04))
    box('TOWER.GLASS', (0.006, 0.38, 0.38), loc=(tx + 0.118, ty + 0.01, 0.22))
    for k in range(3):
        ring(f'TOWER.FAN.{k}', 0.045, 0.055, loc=(tx, ty - 0.237, 0.36 - k * 0.13), rot=(math.radians(90), 0, 0), n=48)
    for k in range(5):
        box(f'TOWER.VENT.{k}', (0.16, 0.012, 0.004), loc=(tx, ty - 0.12 + k * 0.05, 0.442))
    cylinder('TOWER.POWER', 0.012, 0.01, loc=(tx + 0.07, ty - 0.235, 0.41), rot=(math.radians(90), 0, 0), verts=24)
    box('KEYBOARD', (0.46, 0.15, 0.02), loc=(-0.1, -0.33, 0.01))
    box('MOUSE', (0.06, 0.1, 0.03), loc=(0.35, -0.33, 0.015))
    return frame(o, el=20, az=-70, lens=40, margin=1.05)


def META(o):
    return {'caption': 'EARTH · 0xD01 · ILLUSTRATIVE'}
