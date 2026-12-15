# Scene "sol": the Proxmox host (0xS01) as a small server. Illustrative: a generic chassis, not sol's real case.
# Four drive bays, vents, ports at the back; the status light is the signal (sol is live).

import math
from _util import box, cylinder, ring, frame, signal

CREASE = 150


def build(o):
    W, D, H = 0.44, 0.5, 0.18
    box('CHASSIS', (W, D, H), loc=(0, 0, H / 2))
    for k in range(4):
        x = -W / 2 + 0.06 + k * 0.085
        box(f'BAY.{k}', (0.075, 0.006, 0.11), loc=(x, -D / 2 - 0.003, H * 0.5))
        box(f'BAY.{k}.HANDLE', (0.05, 0.008, 0.012), loc=(x, -D / 2 - 0.007, H * 0.5 - 0.04))
    for k in range(6):
        box(f'VENT.{k}', (0.004, 0.012, 0.1), loc=(W / 2 - 0.03 - k * 0.012, -D / 2 - 0.003, H * 0.5))
    signal(cylinder('STATUS', 0.008, 0.008, loc=(W / 2 - 0.012, -D / 2 - 0.004, H * 0.82), rot=(math.radians(90), 0, 0), verts=20))
    cylinder('POWER', 0.012, 0.008, loc=(W / 2 - 0.012, -D / 2 - 0.004, H * 0.62), rot=(math.radians(90), 0, 0), verts=24)
    ring('FAN.REAR', 0.05, 0.06, loc=(-0.1, D / 2 + 0.001, H * 0.5), rot=(math.radians(90), 0, 0), n=48)
    for k in range(3):
        box(f'PORT.{k}', (0.03, 0.006, 0.02), loc=(0.06 + k * 0.045, D / 2 + 0.003, H * 0.4))
    return frame(o, el=24, az=-58, lens=50, margin=1.15)


def META(o):
    return {'caption': 'SOL · 0xS01 · PROXMOX HOST · ILLUSTRATIVE'}
