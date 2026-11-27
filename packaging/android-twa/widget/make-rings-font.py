#!/usr/bin/env python3
"""Writes the font that draws the Hourglass widget in its crossing-off look.

    pip install fonttools
    python3 packaging/android-twa/widget/make-rings-font.py

A widget is a still picture that the app has to redraw, and Android only lets an app redraw on the
minute if the user has allowed "Alarms & reminders". Android's own clock view, TextClock, needs no
such permission: the home screen changes its text exactly on the minute, or on the second if its
format shows seconds. So this font's glyphs are the widget's pictures, and its ligatures turn a
clock's digits into them. The widget is then nine TextClocks laid over each other, one colour each,
and the home screen moves all of it by itself (widget_time_circle_font.xml, TimeCircleWidget).

A TextClock shows text like "A18": a prefix letter, then digits from its format. Two substitutions
run. First each pair of digits becomes one 'pair' glyph, then the prefix and its pair or pairs
become the picture:

    A HH      hours ring, the boxes passed            B HH      hours ring, the boxes ahead (shown faint)
    C HH mm   the hour in progress, crossed off as far as the minute (the now colour)
    D mm      minutes ring, the boxes passed          E mm      minutes ring, the boxes ahead (shown faint)
    F mm ss   the minute in progress, crossed off as far as the second (the now colour)
    S ss      the glass and the sand fallen           T ss      the sand still to fall (shown faint)
    U ss      this second's square (the now colour)

The pictures are composites: each box, cross and grain of sand is one small glyph, placed where it
is needed, so the file stays small. The geometry is ClockRenderer.java's for the rings and
make-sand.cjs's for the glass and the sand (asked for with `node make-sand.cjs --geometry`), so this
has to be run again if either changes, or if the sand in public/index.html does.

If a ligature does not form, the letter and digits draw as small marks in the widget's corner, so a
failure is plain to see instead of a blank widget.
"""
import json, math, os, subprocess, sys
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib.tables._g_l_y_f import Glyph, GlyphComponent
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'src', 'main', 'res', 'font', 'widget_rings.ttf')
UPM = 16000; K = UPM / 1000.0          # the pictures are designed on a 1000 square, y down; a glyph is one em square
TAU = math.pi * 2
MINUTE_STEPS = 12                      # steps the minute in progress is crossed off in, as in TimeCircleWidget

def pt(x, y): return (round(x * K), round((1000 - y) * K))

class Shape:
    """Closed contours in picture units, as runs of ('L', x, y) and ('Q', cx, cy, x, y)."""
    def __init__(self): self.contours = []
    def poly(self, pts): self.contours.append([('L', x, y) for x, y in pts])
    def add(self, segs): self.contours.append(segs)
    def glyph(self, place=pt, turn=lambda x, y: (x, y)):
        pen = TTGlyphPen(None)
        for c in self.contours:
            pen.moveTo(place(*turn(c[-1][-2], c[-1][-1])))
            for seg in c:
                if seg[0] == 'L': pen.lineTo(place(*turn(seg[1], seg[2])))
                else: pen.qCurveTo(place(*turn(seg[1], seg[2])), place(*turn(seg[3], seg[4])))
            pen.closePath()
        return pen.glyph()

def arc(cx, cy, r, a0, a1):
    """Quadratic pieces along a circular arc from angle a0 to a1 (radians, y down)."""
    n = max(1, int(math.ceil(abs(a1 - a0) / (math.pi / 4)))); out = []; da = (a1 - a0) / n
    for i in range(n):
        m = a0 + da * (i + 0.5); e = a0 + da * (i + 1); rc = r / math.cos(da / 2)
        out.append(('Q', cx + rc * math.cos(m), cy + rc * math.sin(m), cx + r * math.cos(e), cy + r * math.sin(e)))
    return out

def round_rect(shape, cx, cy, half, rad, outer=True):
    """A rounded square centred on (cx, cy). Outlines run one way and the holes in them the other."""
    q = half - rad; c = []
    corners = [(cx + q, cy - q, -math.pi / 2), (cx + q, cy + q, 0), (cx - q, cy + q, math.pi / 2), (cx - q, cy - q, math.pi)]
    if outer:
        for (x, y, a) in corners:
            c.append(('L', x + rad * math.cos(a), y + rad * math.sin(a))); c += arc(x, y, rad, a, a + math.pi / 2)
    else:
        for (x, y, a) in reversed(corners):
            c.append(('L', x + rad * math.cos(a + math.pi / 2), y + rad * math.sin(a + math.pi / 2))); c += arc(x, y, rad, a + math.pi / 2, a)
    shape.add(c)

def band(shape, cx, cy, half, corner, line):
    """A box's outline as a filled band: the stroke the renderer draws, `line` wide, centred on the box's edge."""
    round_rect(shape, cx, cy, half + line / 2, corner + line / 2, True)
    round_rect(shape, cx, cy, half - line / 2, max(0.01, corner - line / 2), False)

def capsule(shape, ax, ay, bx, by, w):
    """A round-ended stroke from a to b, w wide. Fonts have no strokes, so it is an outline."""
    r = w / 2; ang = math.atan2(by - ay, bx - ax)
    c = [('L', bx + r * math.cos(ang - math.pi / 2), by + r * math.sin(ang - math.pi / 2))]
    c += arc(bx, by, r, ang - math.pi / 2, ang + math.pi / 2)
    c.append(('L', ax + r * math.cos(ang + math.pi / 2), ay + r * math.sin(ang + math.pi / 2)))
    c += arc(ax, ay, r, ang + math.pi / 2, ang + 3 * math.pi / 2)
    shape.add(c)

def cross(shape, cx, cy, s, done):
    """The X across a box: one stroke, then the other, both from the side time comes from (ClockRenderer.box)."""
    q = s / 4; p1 = min(1, done * 2); p2 = max(0, done * 2 - 1); w = s * 0.2125
    capsule(shape, cx - q, cy - q, cx - q + 2 * q * p1, cy - q + 2 * q * p1, w)
    if p2 > 0: capsule(shape, cx - q, cy + q, cx - q + 2 * q * p2, cy + q - 2 * q * p2, w)

def turned(cx, cy, deg):
    a = math.radians(deg); ca, sa = math.cos(a), math.sin(a)
    return lambda x, y: (cx + (x - cx) * ca - (y - cy) * sa, cy + (x - cx) * sa + (y - cy) * ca)

origin = lambda x, y: (round(x * K), round(-y * K))      # for small glyphs drawn round the font's origin, placed by a composite

glyphs = {}; advance = {}
def put(name, glyph, adv=UPM): glyphs[name] = glyph; advance[name] = adv
def composite(parts):
    """parts: glyph names, or (name, (xx, xy, yx, yy), (dx, dy)) for a moved, turned and scaled copy."""
    g = Glyph(); g.numberOfContours = -1; g.components = []
    for part in parts:
        c = GlyphComponent(); c.flags = 0
        if isinstance(part, str): c.glyphName = part; c.x = c.y = 0
        else:
            c.glyphName, m, (c.x, c.y) = part
            if m != (1, 0, 0, 1): c.transform = [[m[0], m[1]], [m[2], m[3]]]
        g.components.append(c)
    return g

# ---- the rings, with ClockRenderer's numbers for a picture 1000 across (the hourglass display)
c0 = 500.0; d = 500 - 1000 * 0.012; gp = d * 0.052; hair = 1000 / 320.0
K24 = TAU / 24 * 0.7; K60 = TAU / 60 * 0.76; HOUR_CELL = 0.76
rh = (d - gp) / (1 + HOUR_CELL * K24 / 2); sh = HOUR_CELL * K24 * rh
r1 = rh - sh / 2 - gp; r2 = d * 0.585                  # 0.585 is ClockRenderer.GLASS_ROOM
rm = (r1 + r2) / 2; sm = min(K60 * rm, r1 - r2 - 2 * gp)
RINGS = {'h': (rh, 24, sh), 'm': (rm, 60, sm)}

def place(ring, i):
    r, n, s = RINGS[ring]; a = -math.pi / 2 + i / n * TAU
    return c0 + r * math.cos(a), c0 + r * math.sin(a), math.degrees(a) + 90

for ring, (r, n, s) in RINGS.items():
    line = max(hair, s * 0.09375)
    for i in range(n):
        x, y, deg = place(ring, i)
        o = Shape(); band(o, x, y, s / 2, s * 0.1875, line); put(f'{ring}o{i:02d}', o.glyph(turn=turned(x, y, deg)))    # a box, empty
        xs = Shape(); cross(xs, x, y, s, 1); put(f'{ring}x{i:02d}', xs.glyph(turn=turned(x, y, deg)))                   # its X
        put(f'{ring}c{i:02d}', composite([f'{ring}o{i:02d}', f'{ring}x{i:02d}']))                                       # a box crossed off

BASE = 100.0                                            # part-drawn crosses are drawn once on a box this size and scaled to each place
def now_boxes(ring, steps, prefix, mid):
    """The box in progress at every place on a ring, at every step of being crossed off."""
    r, n, s = RINGS[ring]
    for k in range(steps):
        done = (k + mid) / steps; b = Shape()
        if done > 0: cross(b, 0, 0, BASE, done)
        put(f'part{ring}{k:02d}', b.glyph(place=origin) if done > 0 else Glyph())
    for i in range(n):
        x, y, deg = place(ring, i); a = math.radians(deg); sc = s / BASE
        # the picture's y runs down and the font's up, so a turn of a in the picture is a turn of -a in the font
        m = (sc * math.cos(a), -sc * math.sin(a), sc * math.sin(a), sc * math.cos(a))
        for k in range(steps):
            put(f'{prefix}{i:02d}_{k:02d}', composite([f'{ring}o{i:02d}', (f'part{ring}{k:02d}', m, pt(x, y))]))

for h in range(24):
    put(f'A{h:02d}', composite([f'hc{i:02d}' for i in range(h)]) if h else Glyph())
    put(f'B{h:02d}', composite([f'ho{i:02d}' for i in range(h + 1, 24)]) if h < 23 else Glyph())
for m_ in range(60):
    put(f'D{m_:02d}', composite([f'mc{i:02d}' for i in range(m_)]) if m_ else Glyph())
    put(f'E{m_:02d}', composite([f'mo{i:02d}' for i in range(m_ + 1, 60)]) if m_ < 59 else Glyph())
now_boxes('h', 60, 'C', 0)                              # the hour in progress, by the minute, as the renderer draws it
now_boxes('m', MINUTE_STEPS, 'F', 0.5)                  # the minute in progress, at the middle of each step, as make-sand.cjs draws it

# ---- the glass and the sand, with make-sand.cjs's numbers
sand = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'make-sand.cjs'), '--geometry']))
gs = sand['s']
grain = Shape(); band(grain, 0, 0, gs / 2, sand['corner'], sand['line']); put('go', grain.glyph(place=origin))         # a grain, empty
gx = Shape(); cross(gx, 0, 0, gs, 1); put('gx', gx.glyph(place=origin))
put('gc', composite(['go', 'gx']))                                                                                   # a grain crossed off
def stroke(points, w):
    """A closed line as a band w wide: an outer and an inner run of points."""
    n = len(points); outer = []; inner = []
    for i in range(n):
        p0 = points[i - 1]; p = points[i]; p1 = points[(i + 1) % n]
        tx = p1[0] - p0[0]; ty = p1[1] - p0[1]; tl = math.hypot(tx, ty) or 1
        nx, ny = ty / tl, -tx / tl
        outer.append((p[0] + nx * w / 2, p[1] + ny * w / 2)); inner.append((p[0] - nx * w / 2, p[1] - ny * w / 2))
    area = lambda ps: abs(sum(ps[i - 1][0] * ps[i][1] - ps[i][0] * ps[i - 1][1] for i in range(len(ps))))
    return (outer, inner) if area(outer) >= area(inner) else (inner, outer)
go_, gi_ = stroke(sand['glass'], sand['glassWidth'])
gl = Shape(); gl.poly(go_); gl.poly(list(reversed(gi_))); put('glass', gl.glyph())
at = lambda name, p: (name, (1, 0, 0, 1), pt(p[0], p[1]))
for k, sec in enumerate(sand['seconds']):
    put(f'S{k:02d}', composite(['glass'] + [at('gc', p) for p in sec['fallen']]))
    put(f'T{k:02d}', composite([at('go', p) for p in sec['above']]) if sec['above'] else Glyph())
    put(f'U{k:02d}', composite([at('gc', sec['now'])]))

# ---- characters. A digit or a letter by itself is a small mark, so a ligature that did not form shows.
mark = Shape(); mark.poly([(0, 1000), (0, 940), (60, 940), (60, 1000)])
DIG = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine']
cmap = {32: 'space'}
put('space', Glyph(), UPM // 4)
for v, name in enumerate(DIG): put(name, mark.glyph(), UPM // 8)
# A clock writes its digits in the phone's language. These are the other digits Android's languages use.
for zero in (0x30, 0x660, 0x6F0, 0x7C0, 0x966, 0x9E6, 0xA66, 0xAE6, 0xB66, 0xBE6, 0xC66, 0xCE6, 0xD66, 0xE50, 0xED0, 0xF20, 0x1040, 0x17E0):
    for v in range(10): cmap[zero + v] = DIG[v]
PREFIXES = 'ABCDEFSTU'
for ch in PREFIXES: put(ch, mark.glyph(), 0); cmap[ord(ch)] = ch
for v in range(60): put(f'P{v:02d}', mark.glyph(), UPM // 8)          # a pair of digits

order = ['.notdef'] + sorted(glyphs)
glyphs['.notdef'] = Glyph(); advance['.notdef'] = UPM // 2
fb = FontBuilder(UPM, isTTF=True)
fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
# a glyph's left side bearing has to be its outline's own left edge, or renderers slide the picture sideways
glyf = fb.font['glyf']; lsb = {}
for g in order:
    if glyf[g].numberOfContours: glyf[g].recalcBounds(glyf)
    lsb[g] = getattr(glyf[g], 'xMin', 0) if glyf[g].numberOfContours else 0
fb.setupHorizontalMetrics({g: (advance[g], lsb[g]) for g in order})
# one line of this text is exactly one em high, so a TextClock whose text size is the picture's size is the picture's size
fb.setupHorizontalHeader(ascent=UPM, descent=0, lineGap=0)
fb.setupNameTable({'familyName': 'Time Alive Rings', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=UPM, sTypoDescender=0, sTypoLineGap=0, usWinAscent=UPM, usWinDescent=0)
fb.setupPost()

fea = ['languagesystem DFLT dflt;', 'lookup pairs {']
fea += [f'  sub {DIG[v // 10]} {DIG[v % 10]} by P{v:02d};' for v in range(60)]
fea.append('} pairs;')
def lookup(name, rules): fea.append(f'lookup {name} useExtension {{'); fea.extend(rules); fea.append(f'}} {name};')
lookup('byOne', [f'  sub {p} P{h:02d} by {p}{h:02d};' for p in 'AB' for h in range(24)]
       + [f'  sub {p} P{v:02d} by {p}{v:02d};' for p in 'DESTU' for v in range(60)])
lookup('hourNow', [f'  sub C P{h:02d} P{m_:02d} by C{h:02d}_{m_:02d};' for h in range(24) for m_ in range(60)])
lookup('minuteNow', [f'  sub F P{m_:02d} P{s_:02d} by F{m_:02d}_{s_ * MINUTE_STEPS // 60:02d};' for m_ in range(60) for s_ in range(60)])
# ccmp is applied to every script without being asked for, which a clock's text cannot do
fea.append('feature ccmp { lookup pairs; lookup hourNow; lookup minuteNow; lookup byOne; } ccmp;')
addOpenTypeFeaturesFromString(fb.font, '\n'.join(fea))

out = sys.argv[1] if len(sys.argv) > 1 else OUT
os.makedirs(os.path.dirname(out), exist_ok=True)
fb.save(out)
print(f'Wrote {os.path.relpath(out)}: {os.path.getsize(out):,} bytes, {len(order):,} glyphs.')
