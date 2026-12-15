# Orrery Engine, Blender side: build a scene, find its lines with Line Art, project them through the camera and
# write the 2D polylines as JSON. Styling (palettes, presets, SVG) happens in engine/style.mjs, so the 3D work runs
# once per scene and every palette and preset is a cheap restyle.
#
#   blender -b --factory-startup --python engine/blender/lines.py -- --scene orrery [--size 1600x1000] [--date 2026-12-14]
#
# Scenes live in engine/scenes/<name>.py and define build(opts) -> camera. Objects with obj["orrery_signal"] = True
# carry the palette accent (D13: the one live / "you are here" element). Layers in the JSON:
#   <role>.visible  lines you see          (Line Art occlusion level 0)
#   <role>.hidden   lines behind something (levels 1..)
#   <role>.contour  silhouettes and loose edges only, visible
#   <role>.wire     every edge, visible or not
# with role = base | signal. No add-ons: Line Art is part of Blender (5.1).

import bpy, json, math, os, sys, time, importlib.util
from bpy_extras.object_utils import world_to_camera_view

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE = os.path.dirname(HERE)


def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    o = {'scene': 'orrery', 'size': '1600x1000', 'date': None, 'out': None, 'name': None}
    for i in range(0, len(a) - 1, 2):
        o[a[i].lstrip('-')] = a[i + 1]
    o['w'], o['h'] = (int(v) for v in o['size'].split('x'))
    return o


def load_scene(name):
    if os.path.join(ENGINE, 'scenes') not in sys.path:
        sys.path.insert(0, os.path.join(ENGINE, 'scenes'))   # so scenes can `import _util`
    path = os.path.join(ENGINE, 'scenes', f'{name}.py')
    spec = importlib.util.spec_from_file_location(f'scene_{name}', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def line_art(name, collection, levels, edges, crease):
    """A Grease Pencil object whose Line Art modifier draws the lines of `collection` (occlusion against the whole scene)."""
    gp = bpy.data.grease_pencils.new(name)
    layer = gp.layers.new('lines')
    layer.frames.new(bpy.context.scene.frame_current)
    mat = bpy.data.materials.new(name)
    bpy.data.materials.create_gpencil_data(mat)
    gp.materials.append(mat)
    obj = bpy.data.objects.new(name, gp)
    bpy.context.scene.collection.objects.link(obj)
    m = obj.modifiers.new(name, 'LINEART')
    m.source_type, m.source_collection = 'COLLECTION', collection
    m.target_layer, m.target_material = 'lines', mat
    m.use_multiple_levels = levels[1] > levels[0]
    m.level_start, m.level_end = levels
    for key in ('use_contour', 'use_loose', 'use_crease', 'use_intersection', 'use_material', 'use_edge_mark'):
        setattr(m, key, key in edges)
    m.crease_threshold = math.radians(crease)
    return obj


def project(obj, cam, w, h):
    """Evaluated strokes → screen polylines [x0, y0, x1, y1, …] in pixels (y down)."""
    sc = bpy.context.scene
    ev = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mw = ev.matrix_world
    out = []
    for layer in ev.data.layers:
        fr = layer.current_frame()
        if not fr or not fr.drawing:
            continue
        for st in fr.drawing.strokes:
            pts = []
            for p in st.points:
                v = world_to_camera_view(sc, cam, mw @ p.position)
                if v.z <= 0:  # behind the camera
                    continue
                pts += [round(v.x * w, 2), round((1 - v.y) * h, 2)]
            xs, ys = pts[0::2], pts[1::2]
            if len(pts) >= 4 and max(max(xs) - min(xs), max(ys) - min(ys)) >= 0.5:  # drop sub-pixel fragments
                out.append(simplify(pts, 0.25))
    return out


def simplify(pts, tol):
    """Ramer–Douglas–Peucker on a flat [x, y, …] list."""
    P = [(pts[i], pts[i + 1]) for i in range(0, len(pts), 2)]
    if len(P) < 3:
        return pts
    keep = [False] * len(P)
    keep[0] = keep[-1] = True
    stack = [(0, len(P) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = P[a], P[b]
        dx, dy = bx - ax, by - ay
        n = math.hypot(dx, dy)
        best, idx = 0, -1
        for i in range(a + 1, b):
            # closed loops (a sphere's outline) start and end on the same point: measure from that point instead
            d = abs(dy * (P[i][0] - ax) - dx * (P[i][1] - ay)) / n if n > 1e-6 else math.hypot(P[i][0] - ax, P[i][1] - ay)
            if d > best:
                best, idx = d, i
        if best > tol:
            keep[idx] = True
            stack += [(a, idx), (idx, b)]
    return [c for i, p in enumerate(P) if keep[i] for c in (round(p[0], 1), round(p[1], 1))]


def main():
    o = args()
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = o['w'], o['h']
    scene = load_scene(o['scene'])
    cam = scene.build(o)
    sc.camera = cam

    # sort the scene's meshes into base / signal collections for Line Art
    roles = {r: bpy.data.collections.new(r) for r in ('base', 'signal')}
    for c in roles.values():
        sc.collection.children.link(c)
    for ob in list(sc.collection.all_objects):
        if ob.type in ('MESH', 'CURVE'):
            for c in ob.users_collection:
                c.objects.unlink(ob)
            roles['signal' if ob.get('orrery_signal') else 'base'].objects.link(ob)

    crease = getattr(scene, 'CREASE', 140)
    kinds = {
        'visible': ((0, 0), {'use_contour', 'use_loose', 'use_crease', 'use_intersection', 'use_edge_mark'}, crease),
        'hidden': ((1, 64), {'use_contour', 'use_loose', 'use_crease', 'use_intersection', 'use_edge_mark'}, crease),
        'contour': ((0, 0), {'use_contour', 'use_loose'}, crease),
        'wire': ((0, 64), {'use_contour', 'use_loose', 'use_crease'}, 180),
    }
    layers = {}
    for role, coll in roles.items():
        for kind, (levels, edges, cr) in kinds.items():
            layers[f'{role}.{kind}'] = line_art(f'la_{role}_{kind}', coll, levels, edges, cr)
    bpy.context.view_layer.update()
    data = {name: project(obj, cam, o['w'], o['h']) for name, obj in layers.items()}

    out = o['out'] or os.path.join(ENGINE, 'out', o['name'] or o['scene'], 'lines.json')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    meta = getattr(scene, 'META', lambda o: {})(o)
    with open(out, 'w', encoding='utf-8') as f:
        json.dump({'scene': o['scene'], 'width': o['w'], 'height': o['h'], 'blender': bpy.app.version_string,
                   'meta': meta, 'layers': data}, f, separators=(',', ':'))
    counts = ', '.join(f'{k} {len(v)}' for k, v in data.items())
    print(f'ORRERY-ENGINE wrote {out} in {time.time() - t0:.1f}s · {counts}')


main()
