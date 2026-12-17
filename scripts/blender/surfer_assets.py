# Renderuje sprite'y Lumi Surfera do public/surfer/.
# Uruchomienie: blender -b -P scripts/blender/surfer_assets.py
import math
import os
import random
import sys

import bpy
from mathutils import Vector

OUT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'surfer'))


def rgb(hex_color):
    def lin(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    h = hex_color.lstrip('#')
    return tuple(lin(int(h[i:i + 2], 16)) for i in (0, 2, 4)) + (1.0,)


MATS = {}


# Dekoracje i bramki w przygaszonej, dziennej wersji palety aplikacji (Lumi zostaje bez zmian).
APP_COLORS = {
    '#FF5A6E': '#C2566E', '#FFB02E': '#DDA63C', '#FFE14D': '#F2CA24', '#3ED598': '#3F9C86',
    '#33B5FF': '#3E7FB5', '#8E6CFF': '#5B6BA0', '#FF7AC6': '#A783B5', '#E8273C': '#B8374C',
}
REMAP = {}


def mat(color, rough=0.5, glow=0.0):
    color = REMAP.get(color, color)
    key = (color, rough, glow)
    if key not in MATS:
        m = bpy.data.materials.new(color)
        m.use_nodes = True
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Base Color'].default_value = rgb(color)
        b.inputs['Roughness'].default_value = rough
        b.inputs['Emission Color'].default_value = rgb(color)
        b.inputs['Emission Strength'].default_value = glow
        MATS[key] = m
    return MATS[key]


def finish(obj, color, bevel=0.0, smooth=False, **kw):
    obj.data.materials.append(mat(color, **kw))
    if bevel:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
    if smooth:
        obj.data.shade_smooth()
    return obj


def box(loc, size, color, bevel=0.06, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(o, color, bevel, **kw)


def cyl(loc, r, depth, color, verts=32, rot=(0, 0, 0), bevel=0.04, **kw):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    return finish(bpy.context.object, color, bevel, smooth=verts > 12, **kw)


def cone(loc, r1, r2, depth, color, verts=32, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    return finish(bpy.context.object, color, 0.03, smooth=verts > 12, **kw)


def ball(loc, scale, color, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale if isinstance(scale, tuple) else (scale,) * 3
    return finish(o, color, smooth=True, **kw)


def torus(loc, major, minor, color, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, location=loc, rotation=rot,
                                     major_segments=48, minor_segments=16)
    return finish(bpy.context.object, color, smooth=True, **kw)


def line(points, radius, color, **kw):
    curve = bpy.data.curves.new('line', 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = radius
    curve.use_fill_caps = True
    spline = curve.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for p, co in zip(spline.points, points):
        p.co = (*co, 1)
    o = bpy.data.objects.new('line', curve)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat(color, **kw))
    return o


def setup(width, height):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    s = bpy.context.scene
    s.render.engine = 'BLENDER_EEVEE'
    s.render.resolution_x = width
    s.render.resolution_y = height
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'WEBP'
    s.render.image_settings.color_mode = 'RGBA'
    s.render.image_settings.quality = 82
    s.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('w')
    s.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = rgb('#BFD9FF')
    bg.inputs['Strength'].default_value = 0.55
    for energy, color, rot in ((2.6, '#FFF1D6', (48, -12, 32)), (0.9, '#9FC4FF', (65, 0, -65))):
        light = bpy.data.lights.new('sun', 'SUN')
        light.energy = energy
        light.color = rgb(color)[:3]
        light.angle = 0.2
        o = bpy.data.objects.new('sun', light)
        o.rotation_euler = [math.radians(a) for a in rot]
        s.collection.objects.link(o)


def camera(loc, rot, **settings):
    data = bpy.data.cameras.new('cam')
    for k, v in settings.items():
        setattr(data, k, v)
    o = bpy.data.objects.new('cam', data)
    o.location = loc
    o.rotation_euler = rot
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o


def render(name):
    bpy.context.scene.render.filepath = os.path.join(OUT, name + '.webp')
    bpy.ops.render.render(write_still=True)


# --- Dekoracje przy torze (podstawa w z=0, ok. 3 j. szerokości, do 6 j. wysokości) ---

BRIGHT = ['#FF5A6E', '#FFB02E', '#FFE14D', '#3ED598', '#33B5FF', '#8E6CFF', '#FF7AC6']


def windows(x, y_front, z0, cols, rows, dx, dz, color='#FFF3B0'):
    for c in range(cols):
        for r in range(rows):
            box((x + (c - (cols - 1) / 2) * dx, y_front, z0 + r * dz), (dx * 0.55, 0.06, dz * 0.55), color,
                bevel=0.02, glow=0.35)


def side_windows(x_face, z0, rows, dz, color='#FFF3B0'):
    for r in range(rows):
        for y in (-0.4, 0.4):
            box((x_face, y, z0 + r * dz), (0.06, 0.42, dz * 0.55), color, bevel=0.02, glow=0.35)


def pencil(x, y, z, height, color, r=0.34, lean=0.0):
    before = set(bpy.data.objects)
    body = height - r * 3.2
    cyl((0, 0, r * 1.0), r * 0.96, r * 0.8, '#E08C9B', verts=24)
    cyl((0, 0, r * 1.6), r * 1.04, r * 0.5, '#C8D0DC', verts=24, rough=0.25)
    cyl((0, 0, r * 1.85 + body / 2), r, body, color, verts=6)
    cone((0, 0, r * 1.85 + body + r * 0.8), r, r * 0.3, r * 1.6, '#E8C79A', verts=6)
    cone((0, 0, r * 1.85 + body + r * 1.85), r * 0.3, 0.0, r * 0.5, '#2B3040', verts=12)
    root = bpy.data.objects.new('pencil', None)
    bpy.context.collection.objects.link(root)
    for o in set(bpy.data.objects) - before - {root}:
        o.parent = root
    root.location = (x, y, z)
    root.rotation_euler.y = math.radians(lean)


def math_pencils():
    cyl((0, 0, 0.9), 1.15, 1.8, '#33B5FF', bevel=0.12)
    torus((0, 0, 1.8), 1.12, 0.09, '#FFE14D')
    pencil(-0.55, 0.1, 0.9, 4.1, '#FFE14D', lean=-11)
    pencil(0.1, 0.3, 0.9, 5.0, '#FF5A6E', lean=2)
    pencil(0.62, -0.1, 0.9, 3.7, '#3ED598', lean=13)


def math_ruler():
    # Linijka stojąca na sztorc z podziałką od frontu, obok ekierka.
    box((-0.55, 0.2, 2.8), (1.0, 0.18, 5.6), '#FFE14D', bevel=0.05)
    for i in range(1, 27):
        long = i % 5 == 0
        w = 0.48 if long else 0.24
        box((-1.05 + w / 2, 0.09, i * 0.2), (w, 0.03, 0.05), '#22304A', bevel=0)
    mesh = bpy.data.meshes.new('ekierka')
    outer = [(0.1, 0.0), (1.7, 0.0), (0.1, 3.2)]
    inner = [(0.45, 0.4), (1.1, 0.4), (0.45, 1.7)]
    mesh.from_pydata([(x, -0.2, z) for x, z in outer + inner], [],
                     [(0, 1, 4, 3), (1, 2, 5, 4), (2, 0, 3, 5)])
    o = bpy.data.objects.new('ekierka', mesh)
    bpy.context.collection.objects.link(o)
    o.modifiers.new('solid', 'SOLIDIFY').thickness = 0.14
    finish(o, '#33B5FF')


def math_books():
    z = 0
    for w, h, color, angle in ((2.5, 0.75, '#33B5FF', -7), (2.2, 0.65, '#FF5A6E', 9), (2.35, 0.7, '#3ED598', -3),
                               (1.9, 0.6, '#8E6CFF', 14)):
        book(0, 0, z, w, 1.6, h, color, angle)
        z += h
    ball((-0.3, 0, z + 0.42), (0.46, 0.46, 0.42), '#FF5A6E', rough=0.3)
    line([(-0.3, 0, z + 0.8), (-0.22, 0, z + 1.05)], 0.035, '#6E4B2A')


def math_compass():
    book(0, 0, 0, 2.4, 1.7, 0.7, '#FFB02E', 6)
    top = (0, 0, 4.9)
    for side in (-1, 1):
        line([top, (side * 0.95, 0, 0.75)], 0.12, '#8A97AD', rough=0.25)
    cone((-0.95, 0, 0.78), 0.0, 0.12, 0.4, '#2B3040', verts=12)
    cyl((0.95, 0, 1.05), 0.2, 0.6, '#FFE14D', verts=6, rot=(0, math.radians(-13), 0))
    ball(top, 0.3, '#FF5A6E')
    cyl((0, 0, 5.35), 0.13, 0.6, '#8A97AD')


def book(x, y, z, w, d, h, color, angle=0.0):
    rot = (0, 0, math.radians(angle))
    c, s = math.cos(rot[2]), math.sin(rot[2])

    def at(lx, ly, lz):
        return (x + lx * c - ly * s, y + lx * s + ly * c, z + lz)

    box(at(0, 0.04, h / 2), (w - 0.12, d - 0.04, h * 0.72), '#FFF6E0', rot=rot, bevel=0.01)
    for lz in (h * 0.07, h * 0.93):
        box(at(0, 0, lz), (w, d, h * 0.14), color, rot=rot, bevel=0.03)
    box(at(-w / 2 + 0.07, 0, h / 2), (0.14, d, h), color, rot=rot, bevel=0.05)
    box(at(0, -d / 2 + 0.02, h / 2), (w * 0.35, 0.03, h * 0.2), '#FFE14D', rot=rot, bevel=0.005)


def polish_stack():
    z = 0
    random.seed(4)
    for color in ('#FF5A6E', '#33B5FF', '#FFB02E', '#3ED598', '#8E6CFF', '#FF7AC6'):
        h = random.uniform(0.55, 0.85)
        book(random.uniform(-0.2, 0.2), 0, z, random.uniform(1.9, 2.5), 1.6, h, color, random.uniform(-18, 18))
        z += h
    ball((0, 0, z + 0.28), 0.3, '#FFE14D')


def standing_book(x, w, h, color):
    box((x, 0, h / 2), (w, 1.5, h), color, bevel=0.08)
    for z in (h * 0.82, h * 0.72, h * 0.16):
        box((x, -0.77, z), (w * 0.86, 0.05, 0.1), '#FFE14D', bevel=0.01)
    box((x + w / 2 + 0.01, 0.05, h / 2), (0.03, 1.25, h - 0.2), '#FFF6E0', bevel=0.005)


def polish_shelf():
    x = -1.35
    for w, h, color in ((0.6, 3.6, '#3ED598'), (0.8, 4.8, '#8E6CFF'), (0.55, 3.0, '#FFB02E'), (0.7, 4.1, '#FF5A6E')):
        standing_book(x + w / 2, w, h, color)
        x += w + 0.04


def polish_quill():
    cyl((0, 0, 0.75), 1.15, 1.5, '#33449E', bevel=0.3)
    cyl((0, 0, 1.75), 0.55, 0.5, '#33449E')
    torus((0, 0, 2.05), 0.55, 0.12, '#FFE14D')
    line([(0, 0, 1.8), (0.3, 0, 3.2), (0.9, 0, 5.6)], 0.07, '#8A5A33')
    # Chorągiewka pióra: dwie płaskie, ostro zakończone połówki wzdłuż stosiny.
    for side, color in ((-1, '#FF7AC6'), (1, '#FFB3DC')):
        outline = [(0.0, 2.6), (0.55, 3.1), (0.75, 3.9), (0.6, 4.8), (0.0, 5.75)]
        verts = [(0.3 + (z - 3.2) * 0.25 + side * w, -0.05, z) for w, z in outline]
        mesh = bpy.data.meshes.new('feather')
        mesh.from_pydata(verts, [], [tuple(range(len(verts)))])
        o = bpy.data.objects.new('feather', mesh)
        bpy.context.collection.objects.link(o)
        finish(o, color)


def polish_open():
    box((0, 0, 1.4), (0.9, 0.9, 2.8), '#FFB02E', bevel=0.15)
    box((0, 0, 3.0), (1.6, 1.6, 0.35), '#FF5A6E')
    for side in (-1, 1):
        tilt = (math.radians(12), math.radians(-side * 20), 0)
        box((side * 0.85, 0, 3.75), (1.75, 1.9, 0.18), '#33B5FF', rot=tilt)
        box((side * 0.8, -0.03, 3.9), (1.55, 1.75, 0.16), '#FFF6E0', rot=tilt)
    for i, color in enumerate(('#8E6CFF', '#3ED598', '#FFE14D')):
        ball((-0.8 + i * 0.8, 0, 5.0 + (i % 2) * 0.4), 0.2, color, glow=0.4)


def union_jack(cx, y, cz, w, h):
    box((cx, y, cz), (w, 0.08, h), '#1F3A93', bevel=0.01)
    diag = math.atan2(h, w)
    for a in (diag, -diag):
        box((cx, y - 0.03, cz), (math.hypot(w, h) * 0.86, 0.06, h * 0.22), '#FFFFFF', bevel=0, rot=(0, a, 0))
        box((cx, y - 0.045, cz), (math.hypot(w, h) * 0.86, 0.06, h * 0.08), '#E8273C', bevel=0, rot=(0, a, 0))
    for color, t, dy in (('#FFFFFF', 0.34, -0.06), ('#E8273C', 0.2, -0.075)):
        box((cx, y + dy, cz), (w, 0.06, h * t), color, bevel=0)
        box((cx, y + dy - 0.005, cz), (h * t, 0.06, h), color, bevel=0)


def english_bigben():
    box((0, 0, 1.9), (1.5, 1.5, 3.8), '#E7B567')
    side_windows(0.76, 0.7, 4, 0.8, '#7A5230')
    windows(0, -0.76, 0.7, 2, 4, 0.55, 0.8, '#7A5230')
    box((0, 0, 4.35), (1.8, 1.8, 1.1), '#D99A45')
    face = (math.radians(90), 0, 0)
    cyl((0, -0.93, 4.35), 0.46, 0.08, '#FFF6E0', rot=face, glow=0.4)
    torus((0, -0.95, 4.35), 0.46, 0.05, '#5A3A22', rot=face)
    line([(0, -1.0, 4.72), (0, -1.0, 4.35), (0.24, -1.0, 4.35)], 0.035, '#22304A')
    cone((0, 0, 5.45), 1.2, 0.0, 1.1, '#2E8C7A', verts=4, rot=(0, 0, math.radians(45)))
    ball((0, 0, 6.02), 0.1, '#FFE14D', glow=0.5)


def english_booth():
    box((0, 0, 0.12), (1.9, 1.9, 0.24), '#8F1424')
    box((0, 0, 1.9), (1.65, 1.65, 3.4), '#E8273C', bevel=0.1)
    windows(0, -0.84, 1.0, 3, 4, 0.42, 0.55, '#BFE9FF')
    side_windows(0.84, 1.0, 4, 0.55, '#BFE9FF')
    box((0, -0.85, 3.25), (1.25, 0.06, 0.26), '#FFF6E0', glow=0.4)
    ball((0, 0, 3.6), (0.95, 0.95, 0.55), '#E8273C')


def english_house():
    box((0, 0, 1.9), (2.4, 1.6, 3.8), '#33B5FF')
    box((0, 0, 3.95), (2.65, 1.85, 0.3), '#FFF6E0')
    windows(0, -0.82, 1.75, 3, 3, 0.72, 0.85)
    side_windows(1.21, 1.75, 3, 0.85)
    box((-0.55, -0.82, 0.55), (0.65, 0.1, 1.1), '#E8273C')
    box((0.5, -0.9, 0.75), (1.1, 0.3, 0.9), '#1F3A93')
    for x in (-0.7, 0.7):
        box((x, 0.2, 4.45), (0.4, 0.4, 0.7), '#C45B3C')


def english_flag():
    book(0, 0, 0, 2.3, 1.7, 0.7, '#8E6CFF', 8)
    book(0, 0, 0.7, 2.0, 1.5, 0.6, '#FFB02E', -12)
    cyl((-1.15, 0, 3.0), 0.09, 5.0, '#D9E2F2')
    ball((-1.15, 0, 5.6), 0.18, '#FFE14D')
    union_jack(0.15, 0, 4.7, 2.5, 1.5)


THEMES = {
    'math': [math_pencils, math_ruler, math_books, math_compass],
    'polish': [polish_stack, polish_shelf, polish_quill, polish_open],
    'english': [english_bigben, english_booth, english_house, english_flag],
}


def render_props():
    REMAP.update(APP_COLORS)
    for theme, builders in THEMES.items():
        for i, build in enumerate(builders):
            setup(256, 384)
            build()
            # Perspektywa z przesuniętym obiektywem: widać front i ściankę od strony toru.
            view_h, dist, cam_x, cam_z = 6.4, 14.0, 4.2, 2.4
            camera((cam_x, -dist, cam_z), (math.radians(90), 0, 0), sensor_fit='VERTICAL', sensor_height=32,
                   lens=32 * dist / view_h, shift_x=-cam_x / view_h, shift_y=(3.0 - cam_z) / view_h)
            render(f'{theme}-{i}')


def render_skylines():
    for theme, builders in THEMES.items():
        setup(1024, 256)
        random.seed(7)
        for i in range(13):
            before = set(bpy.data.objects)
            builders[(i * 3 + i // 4) % 4]()
            k = random.uniform(0.55, 0.95)
            offset = Vector((-18 + i * 3.0, random.uniform(-1, 1), 0))
            for o in set(bpy.data.objects) - before:
                o.location = o.location * k + offset
                o.scale = o.scale * k
        camera((0, -40, 3.6), (math.radians(88), 0, 0), type='ORTHO', ortho_scale=36)
        bpy.context.scene.camera.location.z = 5.8
        render(f'{theme}-skyline')


# --- Lumi ---

SCHEMES = {
    'gold_spark': ('#FFC61A', '#FFF3B0'),
    'blue_wave': ('#38BDF8', '#E0F2FE'),
    'emerald_pulse': ('#34D399', '#D1FAE5'),
    'ice_crystal': ('#9BE2FF', '#FFFFFF'),
    'crimson_comet': ('#FB6178', '#FFE4E6'),
}
INK = '#0F172A'
BODY_Z = 1.45
# Ciało i dodatki są unoszone o tyle, żeby pod spodem zmieściły się nogi.
LIFT = 0.45


def body_radius(t):
    # Profil kropli: t=0 spód, t=1 czubek.
    return 0.93 * math.sin(math.pi * t) ** 0.62 * (1 - 0.34 * t ** 2)


def body_z(t):
    return BODY_Z - 0.85 + 1.9 * t


def front(x, z, lift=0.0):
    t = (z - body_z(0)) / 1.9
    r = body_radius(t)
    return (x, -math.sqrt(max(r * r - x * x, 0.01)) - lift, z)


def lathe(color):
    rings, seg = 40, 48
    verts, faces = [], []
    for i in range(rings + 1):
        t = i / rings
        r = max(body_radius(t), 0.001)
        for j in range(seg):
            a = 2 * math.pi * j / seg
            verts.append((r * math.cos(a), r * math.sin(a), body_z(t)))
    for i in range(rings):
        for j in range(seg):
            a, b = i * seg + j, i * seg + (j + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    mesh = bpy.data.meshes.new('lumi')
    mesh.from_pydata(verts, [], faces)
    o = bpy.data.objects.new('lumi', mesh)
    bpy.context.collection.objects.link(o)
    return finish(o, color, smooth=True, rough=0.28, glow=0.12)


def lumi(scheme, mood):
    color, _ = SCHEMES[scheme]
    lathe(color)
    for side in (-1, 1):
        lift = 0.35 if mood == 'happy' else 0.0
        ball((side * 1.08, -0.1, 1.3 + lift), (0.24, 0.17, 0.17), color, rot=(0, math.radians(-side * 20), 0),
             glow=0.12)
        ball(front(side * 0.55, 1.15), (0.17, 0.06, 0.1), '#FF6F91', glow=0.3)
        x = side * 0.3
        if mood == 'happy':
            line([front(x + dx, 1.45 + 0.13 * (1 - (dx / 0.16) ** 2), 0.04) for dx in
                  (-0.16, -0.08, 0, 0.08, 0.16)], 0.045, INK)
        else:
            ex, ey, ez = front(x, 1.45)
            ball((ex, ey, ez), (0.16, 0.09, 0.2), INK, rough=0.15)
            ball((ex - 0.05, ey - 0.09, ez + 0.07), 0.055, '#FFFFFF', glow=1.0)
    if mood == 'miss':
        ball(front(0, 1.05), (0.1, 0.06, 0.12), INK)
    else:
        depth = 0.2 if mood == 'happy' else 0.12
        line([front(dx, 1.1 - depth * (1 - (dx / 0.2) ** 2), 0.04) for dx in (-0.2, -0.1, 0, 0.1, 0.2)],
             0.045, INK)


def crest(scheme):
    _, core = SCHEMES[scheme]
    cone((0.02, 0, 2.62), 0.17, 0.0, 0.42, core, rot=(0, math.radians(8), 0), glow=0.4)
    ball((0, 0, 2.45), 0.18, core, glow=0.4)


def crown():
    cyl((0, 0, 2.36), 0.46, 0.2, '#FFC61A', rough=0.2)
    for i in range(6):
        a = 2 * math.pi * i / 6 + math.pi / 6
        p = (0.4 * math.cos(a), 0.4 * math.sin(a))
        cone((*p, 2.62), 0.13, 0.0, 0.36, '#FFC61A', rough=0.2)
        ball((*p, 2.83), 0.06, '#FF5A6E', glow=0.4)


def cap():
    ball((0, 0, 2.18), (0.68, 0.68, 0.4), '#E8273C')
    ball((0.1, -0.55, 2.18), (0.5, 0.45, 0.07), '#8F1424', rot=(math.radians(8), 0, 0))
    ball((0, 0, 2.58), 0.08, '#FFFFFF')


def headphones():
    line([(0.86 * math.cos(a), 0, 1.55 + 1.02 * math.sin(a)) for a in
          (math.pi * i / 16 for i in range(17))], 0.09, '#22304A')
    for side in (-1, 1):
        ball((side * 0.88, -0.02, 1.55), (0.2, 0.32, 0.36), '#8E6CFF')
        ball((side * 1.04, -0.02, 1.55), (0.08, 0.18, 0.2), '#3ED598', glow=0.5)


def pixel_glasses():
    for side in (-1, 1):
        x, y, _ = front(side * 0.3, 1.46, 0.13)
        box((x, y, 1.46), (0.46, 0.07, 0.3), INK, bevel=0.01)
        box((x - 0.1, y - 0.045, 1.52), (0.1, 0.03, 0.08), '#FFFFFF', bevel=0, glow=0.8)
    box((0, front(0, 1.5, 0.13)[1], 1.52), (0.2, 0.07, 0.07), INK, bevel=0.01)


def cyber_goggles():
    pts = [front(x / 10, 1.46, 0.12) for x in range(-6, 7)]
    line(pts, 0.17, '#22304A')
    line([(x, y - 0.13, z) for x, y, z in pts[1:-1]], 0.08, '#37F0E0', glow=0.9)


ACCESSORIES = {'master_crown': crown, 'street_cap': cap, 'gaming_headphones': headphones,
               'pixel_glasses': pixel_glasses, 'cyber_goggles': cyber_goggles}
YAWS = {'l': -24, 'c': 0, 'r': 24}


def lumi_camera():
    tilt = math.radians(10)
    # Punkt styku z ziemią (0,0,0) wypada na 0.954 wysokości kadru.
    dist, target = 12.0, 1.75
    camera((0, -dist * math.cos(tilt), target + dist * math.sin(tilt)), (math.radians(90) - tilt, 0, 0),
           type='ORTHO', ortho_scale=3.8)


def turn(yaw, lift=0.0):
    root = bpy.data.objects.new('root', None)
    bpy.context.collection.objects.link(root)
    for o in list(bpy.context.collection.objects):
        if o is not root and o.parent is None and o.type in {'MESH', 'CURVE', 'EMPTY'}:
            o.parent = root
    root.location.z = lift
    root.rotation_euler.z = math.radians(yaw)


def render_lumi():
    REMAP.clear()
    for key, yaw in YAWS.items():
        for scheme in SCHEMES:
            for mood in ('idle', 'happy', 'miss'):
                setup(256, 320)
                lumi(scheme, mood)
                turn(180 - yaw, LIFT)  # tyłem do kamery: Lumi biegnie w głąb toru
                lumi_camera()
                render(f'lumi-{scheme}-{mood}-{key}')
        # Nakładki: ten sam kadr, a ciało Lumi jako "holdout", żeby zasłaniało to, co z tyłu.
        layers = dict(ACCESSORIES)
        layers.update({f'crest-{s}': (lambda s=s: crest(s)) for s in SCHEMES})
        for name, build in layers.items():
            setup(256, 320)
            lathe('#000000').is_holdout = True
            build()
            turn(180 - yaw, LIFT)  # tyłem do kamery: Lumi biegnie w głąb toru
            lumi_camera()
            render(f'acc-{name}-{key}')


# --- Nogi (rysowane pod ciałem, wspólne dla wszystkich kolorów) ---

# Cykl biegu jednej nogi widzianej z przodu: (stopa y, stopa z, kolano y, kolano z, obrót buta w stopniach).
# y < 0 to w stronę kamery; z stopy to spód podeszwy. Druga noga jest przesunięta o pół cyklu.
RUN = [
    (-0.30, 0.00, -0.20, 0.66, 14),   # lądowanie
    (-0.10, 0.00, -0.14, 0.64, 0),
    (0.08, 0.00, -0.04, 0.66, 0),
    (0.28, 0.04, 0.02, 0.68, -18),    # wybicie
    (0.45, 0.36, -0.02, 0.70, -38),   # pięta w tył
    (0.12, 0.52, -0.30, 0.86, -8),
    (-0.38, 0.58, -0.52, 1.02, 30),   # kolano w górę, widać podeszwę
    (-0.48, 0.28, -0.40, 0.84, 24),
]
# Skok: obie nogi podkulone.
TUCK = (-0.30, 0.46, -0.46, 0.92, 18)
LEG = '#1B2547'


def sneaker():
    # Czubek w stronę -y, początek układu na spodzie podeszwy.
    before = set(bpy.data.objects)
    box((0, -0.08, 0.075), (0.52, 0.66, 0.15), '#F2CA24', bevel=0.075)
    ball((0, -0.04, 0.21), (0.25, 0.30, 0.17), '#FFFFFF', rough=0.3, glow=0.08)
    ball((0, -0.28, 0.17), (0.21, 0.15, 0.11), '#FFD23F', rough=0.3, glow=0.1)
    for i, y in enumerate((-0.20, -0.10)):
        line([(-0.1, y, 0.335 + i * 0.035), (0.1, y, 0.335 + i * 0.035)], 0.025, INK)
    torus((0, 0.07, 0.35), 0.13, 0.055, '#FFFFFF', glow=0.08)
    root = bpy.data.objects.new('shoe', None)
    bpy.context.collection.objects.link(root)
    for o in set(bpy.data.objects) - before - {root}:
        o.parent = root
    return root


def leg(side, pose):
    # Kreskówkowa noga „z gumy”: cienka, gładko wygięta rurka i duży, okrągły but.
    foot_y, foot_z, knee_y, knee_z, pitch = pose
    lift = min(foot_z / 0.55, 1.0)
    hip = Vector((side * 0.28, 0.0, 1.30))
    bend = Vector((side * (0.44 + 0.18 * lift), knee_y * 1.15, knee_z))
    ankle = Vector((side * (0.36 + 0.03 * lift), foot_y + 0.06, foot_z + 0.34))
    curve = [hip * (1 - t) ** 2 + bend * (2 * t * (1 - t)) + ankle * t ** 2 for t in (i / 14 for i in range(15))]
    line([tuple(v) for v in curve], 0.075, LEG)
    shoe = sneaker()
    shoe.location = (ankle[0], foot_y, foot_z)
    shoe.rotation_euler = (math.radians(-pitch), 0, math.radians(side * 8))
    # Kamera ortograficzna nie daje perspektywy: but bliżej widza (po obrocie tyłem: dodatnie y) jest większy.
    shoe.scale = (1.32 + 0.22 * foot_y,) * 3


def render_legs():
    def pose(i):
        # 32 klatki: gładka krzywa Catmulla-Roma przez 8 kluczowych póz z RUN.
        k, t = divmod(i / 4, 1)
        p0, p1, p2, p3 = (RUN[(int(k) + n) % 8] for n in (-1, 0, 1, 2))
        return tuple(
            0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)
            for a, b, c, d in zip(p0, p1, p2, p3))

    frames = {str(f): (pose(f), pose(f + 16)) for f in range(32)}
    frames['jump'] = (TUCK, TUCK)
    for key, yaw in YAWS.items():
        for frame, poses in frames.items():
            setup(256, 320)
            for side, pose in zip((-1, 1), poses):
                leg(side, pose)
            turn(180 - yaw)
            lumi_camera()
            render(f'legs-{frame}-{key}')


# --- Bramki ---

# stan: (słupki, belka, tablica, jasność tablicy)
GATES = {
    'idle': ('#24324E', '#F8FAFC', '#F8FAFC', 0.25),
    'active': ('#F2CA24', '#FFE27A', '#FFFBEA', 0.3),
    'hit': ('#10B981', '#6EE7B7', '#10B981', 0.15),
    'miss': ('#F43F5E', '#FDA4AF', '#F43F5E', 0.15),
}
GATE_TILT = math.radians(6)
SUBJECTS = ('math', 'polish', 'english')
# Argumenty po `--` zawężają render, np. `-- gates polish`.
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
LEATHER = ['#7A2638', '#1F4D73', '#2F6B4F']
GOLD = '#E8C06A'
PARCHMENT = '#F6E7C8'
UK_RED, UK_BLUE = '#C8102E', '#1F3A93'


def want(what):
    return not ARGS or what in ARGS


def want_subject(subject):
    return not any(a in SUBJECTS for a in ARGS) or subject in ARGS


def gate_panel(state):
    # Tablica na cyfrę: środek na 0.24 wysokości kadru, 0.6 x 0.26 szerokości kadru.
    panel, glow = GATES[state][2:]
    y = -0.27
    z = gate_height() + (0.26 * 3.2 - y * math.sin(GATE_TILT)) / math.cos(GATE_TILT)
    box((0, y + 0.1, z), (2.02, 0.14, 0.93), '#24324E', bevel=0.06)
    box((0, y + 0.03, z), (1.92, 0.06, 0.832), panel, bevel=0.025, rough=0.6, glow=glow)


def gate_math(state):
    color, ruler = GATES[state][:2]
    # Słupki to ołówki, belka to linijka.
    for side in (-1, 1):
        pencil(side * 1.22, 0, 0, 3.05, color, r=0.21)
    box((0, -0.05, 1.5), (2.5, 0.14, 0.42), ruler, bevel=0.04)
    for i in range(-11, 12):
        h = 0.18 if i % 5 == 0 else 0.1
        box((i * 0.1, -0.13, 1.71 - h / 2), (0.025, 0.02, h), INK, bevel=0)
    gate_panel(state)


def gate_polish(state):
    color, scroll = GATES[state][:2]
    # Słupki to kolumny książek, belka to zwój pergaminu z pieczęcią w kolorze stanu.
    for side in (-1, 1):
        z = 0
        for i in range(5):
            h = 0.61
            w = (0.5, 0.58, 0.46, 0.55, 0.48)[i]
            box((side * 1.22, 0, z + h / 2), (w, 0.5, h), LEATHER[i % 3], bevel=0.05)
            box((side * 1.22, -0.26, z + h / 2), (w * 0.9, 0.03, 0.08), GOLD, bevel=0.005)
            z += h
        ball((side * 1.22, 0, z + 0.14), 0.2, color)
    cyl((0, -0.05, 1.5), 0.25, 2.5, scroll, rot=(0, math.radians(90), 0), verts=40)
    for side in (-1, 1):
        cyl((side * 1.3, -0.05, 1.5), 0.31, 0.12, LEATHER[0], rot=(0, math.radians(90), 0))
    cyl((0, -0.05, 1.5), 0.28, 0.22, color, rot=(0, math.radians(90), 0))
    gate_panel(state)


def gate_english(state):
    color = UK_RED if state == 'idle' else GATES[state][0]
    # Słupki to czerwone latarnie z koroną, belka to flaga Wielkiej Brytanii.
    for side in (-1, 1):
        box((side * 1.22, 0, 0.12), (0.62, 0.62, 0.24), '#24324E', bevel=0.05)
        cyl((side * 1.22, 0, 1.55), 0.17, 2.9, color)
        cyl((side * 1.22, 0, 2.96), 0.25, 0.14, GOLD)
        ball((side * 1.22, 0, 3.12), 0.2, GOLD)
    union_jack(0, -0.05, 1.5, 2.5, 0.78)
    gate_panel(state)


GATE_BUILDERS = {'math': gate_math, 'polish': gate_polish, 'english': gate_english}


def gate_height():
    # Wysokość punktu celowania, przy której ziemia wypada na 0.94 wysokości kadru.
    return 0.44 * 3.2 / math.cos(GATE_TILT)


def sprite_name(base, subject):
    return base if subject == 'math' else f'{base}-{subject}'


def render_gates():
    for subject in SUBJECTS:
        if not want_subject(subject):
            continue
        for state in GATES:
            setup(256, 256)
            GATE_BUILDERS[subject](state)
            dist = 12.0
            camera((0, -dist * math.cos(GATE_TILT), gate_height() + dist * math.sin(GATE_TILT)),
                   (math.radians(90) - GATE_TILT, 0, 0), type='ORTHO', ortho_scale=3.2)
            render(f'{sprite_name("gate", subject)}-{state}')


# --- Przeszkody (kadr 256x320 = 3.2 x 4 jednostki, ziemia na 0.94 wysokości) ---


def obstacle_books():
    z = 0
    for w, h, color, angle in ((2.7, 0.55, '#2F7FD6', -6), (2.4, 0.5, '#C2566E', 8), (2.55, 0.55, '#3F9C86', -3),
                               (2.1, 0.45, '#F2CA24', 12)):
        book(0, 0, z, w, 1.5, h, color, angle)
        z += h


def obstacle_low():
    for side in (-1, 1):
        box((side * 1.2, 0, 0.2), (0.36, 0.5, 0.4), '#E08C9B', bevel=0.08)
    pencil(-1.55, 0, 0.62, 3.1, '#F2CA24', r=0.25, lean=90)


def obstacle_high():
    for side in (-1, 1):
        cyl((side * 1.45, 0.1, 1.6), 0.07, 3.2, '#8A97AD')
        box((side * 1.4, 0.1, 0.08), (0.34, 0.6, 0.16), '#24324E', bevel=0.05)
    pencil(-1.58, 0, 3.15, 3.16, '#F2CA24', r=0.3, lean=90)


def obstacle_books_polish():
    z = 0
    for w, h, color, angle in ((2.7, 0.55, LEATHER[0], -5), (2.4, 0.5, LEATHER[1], 7), (2.55, 0.55, LEATHER[2], -3),
                               (2.1, 0.45, '#B8863B', 10)):
        book(0, 0, z, w, 1.5, h, color, angle)
        z += h
    # Kałamarz z piórem na wierzchu.
    cyl((0.35, -0.1, z + 0.2), 0.3, 0.4, '#1B2547')
    cyl((0.35, -0.1, z + 0.44), 0.14, 0.1, GOLD)
    line([(0.35, -0.1, z + 0.45), (0.8, -0.1, z + 1.0)], 0.035, '#8B6B3A')
    ball((0.62, -0.1, z + 0.78), (0.11, 0.03, 0.42), PARCHMENT, rot=(0, math.radians(30), 0))


def obstacle_low_polish():
    for side in (-1, 1):
        box((side * 1.25, 0, 0.2), (0.4, 0.55, 0.4), LEATHER[0], bevel=0.08)
    cyl((0, 0, 0.64), 0.24, 2.9, PARCHMENT, rot=(0, math.radians(90), 0), verts=40)
    for side in (-1, 1):
        cyl((side * 1.45, 0, 0.64), 0.3, 0.12, '#B8863B', rot=(0, math.radians(90), 0))
    cyl((0, 0, 0.64), 0.27, 0.3, '#C2273D', rot=(0, math.radians(90), 0))


def obstacle_high_polish():
    for side in (-1, 1):
        cyl((side * 1.45, 0.1, 1.6), 0.09, 3.2, '#1B2547')
        box((side * 1.4, 0.1, 0.08), (0.4, 0.6, 0.16), GOLD, bevel=0.05)
        ball((side * 1.45, 0.1, 3.25), 0.16, GOLD)
    # Gigantyczne pióro: stosina, lotka i stalówka.
    cyl((0, 0, 3.15), 0.06, 3.2, '#8B6B3A', rot=(0, math.radians(90), 0))
    ball((0.1, 0, 3.15), (1.5, 0.05, 0.3), PARCHMENT)
    cone((-1.7, 0, 3.15), 0.07, 0.0, 0.3, '#2B3040', verts=12, rot=(0, math.radians(-90), 0))


def suitcase(x, z, w, h, color):
    box((x, 0, z + h / 2), (w, 1.4, h), color, bevel=0.14)
    for dx in (-w * 0.28, w * 0.28):
        box((x + dx, -0.72, z + h / 2), (0.14, 0.04, h * 0.98), GOLD, bevel=0.005)
    box((x, 0, z + h + 0.06), (0.7, 0.12, 0.12), '#2B3040', bevel=0.03)


def obstacle_books_english():
    suitcase(0.1, 0, 2.7, 0.85, UK_RED)
    suitcase(-0.15, 0.85, 2.4, 0.75, UK_BLUE)
    suitcase(0.08, 1.6, 2.1, 0.7, '#2E8C7A')
    union_jack(-0.15, -0.74, 1.22, 0.62, 0.38)


def obstacle_low_english():
    for side in (-1, 1):
        box((side * 1.2, 0, 0.3), (0.2, 0.7, 0.6), '#8A97AD', bevel=0.04)
    box((0, 0, 0.62), (3.0, 0.14, 0.42), '#FFFFFF', bevel=0.03)
    for i in range(-4, 5, 2):
        box((i * 0.34, -0.08, 0.62), (0.3, 0.04, 0.44), UK_RED, bevel=0.005)


def obstacle_high_english():
    for side in (-1, 1):
        cyl((side * 1.45, 0.1, 1.6), 0.07, 3.2, UK_RED)
        box((side * 1.4, 0.1, 0.08), (0.34, 0.6, 0.16), '#24324E', bevel=0.05)
    line([(-1.45, 0, 3.1), (0, 0, 2.85), (1.45, 0, 3.1)], 0.03, '#2B3040')
    colors = (UK_RED, '#FFFFFF', UK_BLUE)
    for i, x in enumerate((-1.2, -0.8, -0.4, 0, 0.4, 0.8, 1.2)):
        z = 2.85 + (x / 1.45) ** 2 * 0.25 - 0.28
        cone((x, 0, z), 0.24, 0.0, 0.5, colors[i % 3], verts=3, rot=(math.pi, 0, math.radians(90)))


OBSTACLE_BUILDERS = {
    'math': (obstacle_books, obstacle_low, obstacle_high),
    'polish': (obstacle_books_polish, obstacle_low_polish, obstacle_high_polish),
    'english': (obstacle_books_english, obstacle_low_english, obstacle_high_english),
}


def render_obstacles():
    for subject in SUBJECTS:
        if not want_subject(subject):
            continue
        for kind, build in zip(('books', 'low', 'high'), OBSTACLE_BUILDERS[subject]):
            setup(256, 320)
            build()
            dist, target = 12.0, 0.44 * 4.0 / math.cos(GATE_TILT)
            camera((0, -dist * math.cos(GATE_TILT), target + dist * math.sin(GATE_TILT)),
                   (math.radians(90) - GATE_TILT, 0, 0), type='ORTHO', ortho_scale=4.0)
            render(f'{sprite_name("obs", subject)}-{kind}')


os.makedirs(OUT, exist_ok=True)
if want('props'):
    render_props()
if want('skylines'):
    render_skylines()
if want('lumi'):
    render_lumi()
if want('legs'):
    render_legs()
if want('gates'):
    render_gates()
if want('obstacles'):
    render_obstacles()
print('SURFER_ASSETS_DONE')
