#!/usr/bin/env python3
"""Dresdner Wahrzeichen als Vektordaten für die Spielkarte.

Liest die zwischengespeicherten OSM-Daten (tools/geo/world_cache + landmarks_extra)
und schreibt assets/game/landmarks.json in Meterkoordinaten – im selben
Bezugssystem wie assets/game/map_<linie>.json.  Die Formen sitzen auf den
echten Grundrissen (Frauenkirche, Semperoper, Hauptbahnhof, Brücken …) und
werden im Spiel zusammen mit den übrigen Kartendaten gezeichnet.

    python3 tools/geo/game_landmarks.py
"""
import glob
import json
import math
import os

LAT, LON = 51.0520, 13.7370
K = math.cos(math.radians(LAT))
ML = 111320.0
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE = os.path.join(ROOT, "tools/geo/world_cache")
EXTRA = os.path.join(ROOT, "tools/geo/landmarks_extra.json")
OUT = os.path.join(ROOT, "assets/game/landmarks.json")

STONE = '#b3a996'
STONE_MID = '#a89f8c'
STONE_DARK = '#8b8272'
COPPER = '#5f8a78'
COPPER_LT = '#6b9a86'
COPPER_DARK = '#48705f'
GLASS = '#a7b3b8'
GLASS_RIB = '#7d898f'
PAVE = '#8d887d'
GRAVEL = '#b6ad97'
PATH = '#a9a08c'
WATER = '#3f6672'
WATER_DARK = '#35535d'
WATER_LIGHT = '#5b8894'
BLUE_STEEL = '#3f5f7d'
SHADOW = '#3a3f38'
GOLD = '#d9a62b'
GOLD_DARK = '#7a5a10'


def xy(lat, lon):
    return ((lon - LON) * ML * K, (LAT - lat) * ML)


def load_osm():
    els = {}
    nodes = {}
    for f in sorted(glob.glob(os.path.join(CACHE, "p_*.json"))):
        for e in json.load(open(f)).get("elements", []):
            els[(e["type"], e["id"])] = e
    if os.path.exists(EXTRA):
        for e in json.load(open(EXTRA)).get("elements", []):
            els[(e["type"], e["id"])] = e
    for e in els.values():
        if e["type"] == "node" and "lat" in e:
            nodes[e["id"]] = (e["lat"], e["lon"])
    return els, nodes


ELS, NODES = load_osm()


def way_ll(e):
    if "geometry" in e:
        return [(p["lat"], p["lon"]) for p in e["geometry"] if "lat" in p]
    return [NODES[i] for i in e.get("nodes", []) if i in NODES]


def way_xy(e):
    return [xy(la, lo) for la, lo in way_ll(e)]


def by_name(name, kind=None):
    out = []
    for e in ELS.values():
        t = e.get("tags") or {}
        if e["type"] != "way" or t.get("name") != name:
            continue
        if kind and not any(k in t for k in kind):
            continue
        if len(way_ll(e)) >= 1:
            out.append(e)
    return out


def by_id(eid):
    for (tp, i), e in ELS.items():
        if i == eid and tp == "way":
            return e
    return None


# ------------------------------------------------------------- Geometrie
def dp(pts, tol):
    if len(pts) < 3:
        return pts
    ax, ay = pts[0]
    bx, by = pts[-1]
    dx, dy = bx - ax, by - ay
    n = math.hypot(dx, dy) or 1e-9
    mi, md = 0, -1.0
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        d = abs(dy * (px - ax) - dx * (py - ay)) / n
        if d > md:
            md, mi = d, i
    if md <= tol:
        return [pts[0], pts[-1]]
    return dp(pts[:mi + 1], tol)[:-1] + dp(pts[mi:], tol)


def simplify_ring(pts, tol):
    P = list(pts)
    if len(P) > 1 and math.dist(P[0], P[-1]) < 0.05:
        P = P[:-1]
    if len(P) < 4:
        return P
    far = max(range(len(P)), key=lambda i: math.dist(P[0], P[i]))
    a = dp(P[:far + 1], tol)
    b = dp(P[far:] + [P[0]], tol)
    out = a[:-1] + b[:-1]
    return out if len(out) >= 3 else P


def poly_len(pts):
    return sum(math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1))


def resample_line(pts, step):
    out = []
    for a, b in zip(pts, pts[1:]):
        n = max(1, int(math.dist(a, b) / step))
        for i in range(n):
            f = i / n
            out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    out.append(pts[-1])
    return out


def pca(pts):
    n = len(pts)
    cx = sum(p[0] for p in pts) / n
    cy = sum(p[1] for p in pts) / n
    sxx = sum((p[0] - cx) ** 2 for p in pts) / n
    syy = sum((p[1] - cy) ** 2 for p in pts) / n
    sxy = sum((p[0] - cx) * (p[1] - cy) for p in pts) / n
    ang = 0.5 * math.atan2(2 * sxy, sxx - syy)
    c, s = math.cos(ang), math.sin(ang)
    L = max(abs((p[0] - cx) * c + (p[1] - cy) * s) for p in pts) * 2
    W = max(abs(-(p[0] - cx) * s + (p[1] - cy) * c) for p in pts) * 2
    return cx, cy, ang, L, W


def local(origin, ang, ex, ey):
    c, s = math.cos(ang), math.sin(ang)
    return (origin[0] + ex * c - ey * s, origin[1] + ex * s + ey * c)


def rect_pts(cx, cy, L, W, ang=0.0):
    c, s = math.cos(ang), math.sin(ang)
    return [(round(cx + ex * c - ey * s, 1), round(cy + ex * s + ey * c, 1))
            for ex, ey in ((-L / 2, -W / 2), (L / 2, -W / 2), (L / 2, W / 2), (-L / 2, W / 2))]


def scale_poly(pts, cx, cy, k):
    return [(round(cx + (x - cx) * k, 1), round(cy + (y - cy) * k, 1)) for x, y in pts]


def offset_pts(pts, off):
    out = []
    for i, p in enumerate(pts):
        p0 = pts[max(0, i - 1)]
        p1 = pts[min(len(pts) - 1, i + 1)]
        ang = math.atan2(p1[1] - p0[1], p1[0] - p0[0])
        out.append((p[0] - math.sin(ang) * off, p[1] + math.cos(ang) * off))
    return out


def run_along(pts, step, start=0.0, end=1.0):
    segs, tot = [], 0.0
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        segs.append((a, b, tot, L))
        tot += L
    if tot <= 0:
        return [pts[0]]
    out = []
    n = max(1, int(tot * abs(end - start) / step))
    for i in range(n + 1):
        want = tot * (start + (end - start) * i / n)
        for a, b, s0, L in segs:
            if s0 + L >= want - 1e-9:
                f = (want - s0) / (L or 1)
                out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
                break
    return out


def point_at(pts, frac):
    tot = poly_len(pts)
    want = tot * frac
    acc = 0.0
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        if acc + L >= want or (a, b) == (pts[-2], pts[-1]):
            f = (want - acc) / (L or 1)
            f = max(0.0, min(1.0, f))
            ang = math.atan2(b[1] - a[1], b[0] - a[0])
            return (a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f), ang
        acc += L
    return pts[-1], 0.0


def scan_lines(poly, ang, gap, trim=0.0):
    """Parallele Linien im Abstand gap quer zur Achse ang, auf das Polygon
    zugeschnitten (für Dachrippen, Kupferbahnen, Fassaden)."""
    if len(poly) < 3:
        return []
    c, s = math.cos(-ang), math.sin(-ang)
    cx = sum(p[0] for p in poly) / len(poly)
    cy = sum(p[1] for p in poly) / len(poly)
    Q = [((p[0] - cx) * c - (p[1] - cy) * s, (p[0] - cx) * s + (p[1] - cy) * c) for p in poly]
    vmin = min(q[1] for q in Q) + trim
    vmax = max(q[1] for q in Q) - trim
    out = []
    v = vmin + gap * 0.5
    while v < vmax:
        xs = []
        n = len(Q)
        for i in range(n):
            x1, y1 = Q[i]
            x2, y2 = Q[(i + 1) % n]
            if (y1 > v) != (y2 > v):
                xs.append(x1 + (x2 - x1) * (v - y1) / (y2 - y1))
        xs.sort()
        for i in range(0, len(xs) - 1, 2):
            if xs[i + 1] - xs[i] > 0.6:
                a = (cx + xs[i] * math.cos(ang) - v * math.sin(ang),
                     cy + xs[i] * math.sin(ang) + v * math.cos(ang))
                b = (cx + xs[i + 1] * math.cos(ang) - v * math.sin(ang),
                     cy + xs[i + 1] * math.sin(ang) + v * math.cos(ang))
                out.append([(a[0], a[1]), (b[0], b[1])])
        v += gap
    return out


def chain_ways(elems, tol=0.8):
    """Mehrere OSM-Wege zu einer durchgehenden Linie verbinden."""
    segs = []
    for e in elems:
        P = way_xy(e)
        if len(P) >= 2:
            segs.append(P)
    if not segs:
        return []
    # mit dem Abschnitt beginnen, dessen Ende am weitesten außen liegt
    allp = [p for sg in segs for p in sg]
    mx = sum(p[0] for p in allp) / len(allp)
    my = sum(p[1] for p in allp) / len(allp)
    def far(pt):
        return (pt[0] - mx) ** 2 + (pt[1] - my) ** 2
    start_i, rev = 0, False
    best = -1
    for i, sg in enumerate(segs):
        for r, pt in ((False, sg[0]), (True, sg[-1])):
            if far(pt) > best:
                best, start_i, rev = far(pt), i, r
    chain = list(reversed(segs[start_i])) if rev else list(segs[start_i])
    used = {start_i}
    while len(used) < len(segs):
        end = chain[-1]
        bi, brev, bd = None, False, 1e9
        for i, sg in enumerate(segs):
            if i in used:
                continue
            for r, pt in ((False, sg[0]), (True, sg[-1])):
                d = math.dist(end, pt)
                if d < bd:
                    bd, bi, brev = d, i, r
        if bi is None or bd > 25:
            break
        seg = list(reversed(segs[bi])) if brev else segs[bi]
        chain += seg[1:] if math.dist(chain[-1], seg[0]) < 1.0 else seg
        used.add(bi)
    return [(round(x, 1), round(y, 1)) for x, y in dp(chain, tol)]


# ------------------------------------------------------------- Primitiven
def P(pts, fill, stroke=None, lw=None):
    d = {"t": "poly", "p": [round(v, 1) for q in pts for v in q], "f": fill}
    if stroke:
        d["s"] = stroke
        d["w"] = lw or 0.5
    return d


def C(x, y, r, fill, stroke=None, lw=None):
    d = {"t": "circ", "x": round(x, 1), "y": round(y, 1), "r": round(r, 2), "f": fill}
    if stroke:
        d["s"] = stroke
        d["w"] = lw or 0.5
    return d


def L(pts, col, w, cap=None):
    d = {"t": "line", "p": [round(v, 1) for q in pts for v in q], "c": col, "w": w}
    if cap:
        d["d"] = cap
    return d


def R(origin, ang, cx, cy, Lg, Wd, fill, stroke=None):
    """Rechteck im lokalen Raster (Längsachse = ang)."""
    pts = [local(origin, ang, cx + ex, cy + ey)
           for ex, ey in ((-Lg / 2, -Wd / 2), (Lg / 2, -Wd / 2), (Lg / 2, Wd / 2), (-Lg / 2, Wd / 2))]
    return P(pts, fill, stroke, 0.5 if stroke else None)


def roof(poly, fill, rib, gap, ang, edge, lw=0.6, trim=0.0):
    """Dachfläche mit Rippen entlang der Querachse."""
    out = [P(poly, fill, edge, lw)]
    for seg in scan_lines(poly, ang, gap, trim):
        out.append(L(seg, rib, max(0.35, gap * 0.09), "butt"))
    return out


# ------------------------------------------------------------- Wahrzeichen
LM = []


# Kurze Namen fuer die Schilder am Gleis (lange Namen werden sonst gepresst).
SHORT = {
    "residenzschloss": "Schloss", "glaeserne_manufaktur": "Manufaktur",
    "bahnhof_neustadt": "Bhf. Neustadt", "rudolf_harbig_stadion": "Stadion",
    "augustusbruecke": "Augustusbr.", "hygiene_museum": "Hygiene-Mus.",
}


def add(lid, name, sub, kind, x, y, shapes, lights=None, anim=None, **kw):
    rec = {"id": lid, "name": name, "short": SHORT.get(lid, name), "sub": sub, "kind": kind,
           "x": round(x, 1), "y": round(y, 1), "shapes": shapes}
    if lights:
        rec["lights"] = [[round(a, 1), round(b, 1), round(r, 1), c] for a, b, r, c in lights]
    if anim:
        rec["anim"] = anim
    rec.update(kw)
    LM.append(rec)


def build_frauenkirche():
    ways = by_name("Frauenkirche", ("building",))
    if not ways:
        print("  !! Frauenkirche fehlt")
        return
    P0 = simplify_ring(way_xy(ways[0]), 0.9)
    cx, cy, ang, Lg, Wd = pca(P0)
    sh = [P(P0, STONE_MID, "#6a6658", 0.6)]
    for sx in (-0.31, 0.31):
        for sy in (-0.31, 0.31):
            q = local((cx, cy), ang, sx * Lg, sy * Wd)
            sh.append(R(q, ang, 0, 0, 7.5, 7.5, STONE, "#4f4f46"))
    for r, col, edge in [(13.4, "#5f6058", None), (12.4, "#8f8b7c", None),
                         (10.6, "#a39e8c", None), (10.6, None, "#6d6a5e"),
                         (4.0, "#b7b1a0", "#4f4f46"), (1.6, "#c9a227", None)]:
        if col is None:
            sh.append(C(cx, cy, r, "rgba(0,0,0,0)", edge, 1.0))
        else:
            sh.append(C(cx, cy, r, col, edge, 0.5 if edge else None))
    add("frauenkirche", "Frauenkirche", "Barocke Kuppel am Neumarkt", "kirche",
        cx, cy, sh, lights=[(cx, cy, 17, "#ffe0a0")])


def build_zwinger():
    ax, ay = xy(51.05285, 13.73395)
    rot = math.radians(-20)
    o = (ax, ay)
    sh = [
        R(o, rot, 0, 0, 132, 54, "#c9c0a8", "#8f8778"),
        R(o, rot, 0, -38, 172, 22, "#a29a88", "#4f4f46"),
        R(o, rot, 0, 38, 172, 22, "#a29a88", "#4f4f46"),
        R(o, rot, -86, 0, 22, 98, "#a29a88", "#4f4f46"),
        R(o, rot, 86, 0, 22, 98, "#a29a88", "#4f4f46"),
    ]
    for px, py in ((-86, -38), (86, -38), (-86, 38), (86, 38)):
        sh.append(R(o, rot, px, py, 28, 28, "#b8b0a0", "#4f4f46"))
    sh.append(R(o, rot, 86, 0, 22, 24, COPPER, "#2f4a3f"))
    for seg in scan_lines([local(o, rot, x, y) for x, y in
                           ((-82, -27), (82, -27), (82, 27), (-82, 27))], rot, 11.0):
        sh.append(L(seg, "#b0a892", 0.5, "butt"))
    sh += [C(ax, ay, 8.0, "#8d8574"), C(ax, ay, 6.6, WATER), C(ax - 1, ay - 1, 1.8, WATER_LIGHT)]
    add("zwinger", "Zwinger", "Barocke Schatzkammer am Theaterplatz", "schloss",
        ax, ay, sh, lights=[(ax, ay, 15, "#ffe0a0")],
        anim=[{"t": "fountain", "x": round(ax, 1), "y": round(ay, 1), "r": 6.6}])


def build_semperoper():
    ways = by_name("Semperoper", ("amenity", "building"))
    if not ways:
        print("  !! Semperoper fehlt")
        return
    poly = simplify_ring(way_xy(ways[0]), 1.0)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = roof(poly, COPPER_LT, COPPER_DARK, 5.5, ang + math.pi / 2, "#2f4a3f", 0.7, trim=1.5)
    # Bühnenturm / Laterne
    sh.append(R((cx, cy), ang, 0, 0, Lg * 0.22, Wd * 0.26, "#6a7472", "#3b423f"))
    sh.append(C(cx, cy, 2.2, "#c9a227"))
    add("semperoper", "Semperoper", "Sächsische Staatsoper", "oper",
        cx, cy, sh, lights=[(cx, cy, 14, "#ffe0a0")])


def build_hauptbahnhof():
    ways = by_name("Dresden Hauptbahnhof", ("building",)) or by_name("Hauptbahnhof", ("building",))
    ways = [e for e in ways if (e.get("tags") or {}).get("building") == "train_station"]
    if not ways:
        print("  !! Hauptbahnhof fehlt")
        return
    poly = simplify_ring(way_xy(ways[0]), 1.4)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = [P(poly, "#3f4548", "#2f322c", 1.0)]
    sh += roof(poly, GLASS, GLASS_RIB, 11.5, ang + math.pi / 2, "#5f6a70", 0.7)
    # steinerne Front am Bahnhofsvorplatz
    sh.append(R((cx, cy), ang, 0, Wd * 0.38, Lg * 0.55, 8.0, STONE, "#5d5a50"))
    add("hauptbahnhof", "Hauptbahnhof", "Empfangshalle am Wiener Platz", "bahnhof",
        cx, cy, sh, lights=[(cx, cy - 6, 20, "#e8f0ff"), (cx, cy, 24, "#bcd4ff")])


def build_albertplatz():
    ax, ay = xy(51.063242, 13.747143)
    sh = [C(ax, ay, 49.0, "#6f6a60"), C(ax, ay, 47.5, PAVE), C(ax, ay, 35.0, "#3d4043"),
          C(ax, ay, 34.0, "#4f6a43")]
    sh.append(P(rect_pts(ax, ay, 68, 6, 0), GRAVEL))
    sh.append(P(rect_pts(ax, ay, 6, 68, 0), GRAVEL))
    for ex in (-19, 19):
        cxp = ax + ex
        sh += [C(cxp, ay, 7.2, "#8d8574"), C(cxp, ay, 6.2, WATER), C(cxp - 1, ay - 1.2, 1.6, WATER_LIGHT)]
    for i in range(14):
        a = math.radians(i * (360 / 14) + 9)
        tx, ty = ax + math.cos(a) * 28.5, ay + math.sin(a) * 28.5
        sh += [C(tx, ty, 3.0, "#1c8f3c"), C(tx - 0.4, ty - 0.5, 1.7, "#4fe36b")]
    add("albertplatz", "Albertplatz", "Rundplatz mit zwei Wasserbecken", "platz",
        ax, ay, sh, lights=[(ax - 19, ay, 9, "#bfe8ff"), (ax + 19, ay, 9, "#bfe8ff"),
                            (ax, ay, 12, "#ffe0a0")],
        anim=[{"t": "fountain", "x": round(ax - 19, 1), "y": round(ay, 1), "r": 6.2},
              {"t": "fountain", "x": round(ax + 19, 1), "y": round(ay, 1), "r": 6.2}])


def bridge_shapes(pts, width, deck, edge, edge_w, kind, lights_every=27, lamps=None):
    sh = []
    sh.append(L(pts, SHADOW, width + 1.4, "butt"))
    sh.append(L(pts, deck, width, "butt"))
    for off in (-width / 2 + 1.2, width / 2 - 1.2):
        sh.append(L(offset_pts(pts, off), edge, edge_w, "butt"))
    n = max(2, int(round(poly_len(pts) / 24)))
    if kind in ("arches", "viaduct", "stone"):
        for i in range(1, n):
            p, a = point_at(pts, i / n)
            k = 1.0 if kind == "viaduct" else 0.62
            sh.append(P(rect_pts(p[0], p[1], k * 1.6, width * 0.92, a), "#4a4a44"))
    elif kind == "truss":
        for p in run_along(pts, 10.0, 0.03, 0.97):
            i = min(range(len(pts)), key=lambda k: math.dist(pts[k], p))
            a = pts[max(0, i - 1)]
            b = pts[min(len(pts) - 1, i + 1)]
            ang = math.atan2(b[1] - a[1], b[0] - a[0])
            nrm = (-math.sin(ang), math.cos(ang))
            half = width / 2 - 0.8
            sh.append(L([(p[0] - nrm[0] * half, p[1] - nrm[1] * half),
                         (p[0] + nrm[0] * half, p[1] + nrm[1] * half)], edge, 0.8, "butt"))
        for frac in (0.24, 0.76):
            p, a = point_at(pts, frac)
            nrm = (-math.sin(a), math.cos(a))
            for sgn in (-1, 1):
                q = (p[0] + nrm[0] * sgn * (width / 2 + 1.4), p[1] + nrm[1] * sgn * (width / 2 + 1.4))
                sh.append(P(rect_pts(q[0], q[1], 8.0, 6.5, a), "#a89f8c", "#5d5a50", 0.6))
    out_lights = []
    if lights_every:
        for i, p in enumerate(run_along(pts, lights_every, 0.06, 0.94)):
            out_lights.append((p[0], p[1], 5.0, "#ffd58a"))
    return sh, out_lights


def build_bridges():
    specs = [
        ("blaues_wunder", "Blaues Wunder", "Loschwitzer Brücke über die Elbe", "Brücke",
         [e for e in by_name("Loschwitzer Brücke", ("highway",)) if (e.get("tags") or {}).get("highway")],
         11.5, "#8b929b", BLUE_STEEL, 1.4, "truss", 46),
        ("marienbruecke", "Marienbrücke", "Eisenbahn- und Straßenbrücke über die Elbe", "Brücke",
         [e for e in by_name("Marienbrücke", ("highway",)) if (e.get("tags") or {}).get("bridge") == "yes"],
         17.0, "#8b8b84", "#55606e", 1.3, "viaduct", 26),
        ("augustusbruecke", "Augustusbrücke", "Steinbrücke zur Neustadt", "Brücke",
         [e for e in by_name("Augustusbrücke", ("highway",)) if (e.get("tags") or {}).get("highway")],
         20.0, "#a39c8c", "#6f6a60", 1.3, "arches", 25),
        ("albertbruecke", "Albertbrücke", "Brücke nach Johannstadt", "Brücke",
         [e for e in by_name("Albertbrücke", ("highway",)) if (e.get("tags") or {}).get("highway")],
         19.0, "#a39c8c", "#6f6a60", 1.3, "arches", 25),
    ]
    for lid, name, sub, kind, ways, width, deck, edge, ew, style, le in specs:
        pts = chain_ways(ways, 0.8)
        if len(pts) < 2:
            print("  !! Brücke fehlt:", name)
            continue
        sh, lights = bridge_shapes(pts, width, deck, edge, ew, style, le)
        p, _ = point_at(pts, 0.5)
        add(lid, name, sub, kind, p[0], p[1], sh, lights=lights, bridge=True)


def build_grosser_garten():
    ways = by_name("Herkulesallee", ("highway",))
    sh = []
    pts_all = []
    for e in ways:
        P0 = way_xy(e)
        if len(P0) < 2:
            continue
        pts_all += P0
        sh.append(L(P0, PATH, 9.0, "round"))
        sh.append(L(P0, "#c4bba3", 0.8, "round"))
        # Baumreihen entlang der Allee (nur der Abschnitt nahe der Straßenbahn)
        if poly_len(P0) > 30:
            near_end = P0 if min(p[0] for p in P0) < 1800 else None
            if near_end:
                for off in (-11.0, 11.0):
                    for i, q in enumerate(run_along(offset_pts(P0, off), 13.0)):
                        if q[0] > 1820:
                            continue
                        sh.append(C(q[0], q[1], 3.0, "#1c8f3c"))
                        sh.append(C(q[0] - 0.4, q[1] - 0.5, 1.6, "#4fe36b"))
    pal = [e for e in ELS.values()
           if e["type"] == "way" and (e.get("tags") or {}).get("name") == "Palais im Großen Garten"]
    pal_c = None
    if pal:
        poly = simplify_ring(way_xy(pal[0]), 0.8)
        cx, cy, ang, Lg, Wd = pca(poly)
        pal_c = (cx, cy)
        sh += roof(poly, COPPER_LT, COPPER_DARK, 5.0, ang + math.pi / 2, "#2f4a3f", 0.6, trim=1.2)
        sh.append(R((cx, cy), ang, 0, 0, Lg * 0.24, Wd * 0.3, "#6a7472", "#3b423f"))
    if not pts_all:
        print("  !! Herkulesallee fehlt")
        return
    # Bezugspunkt: unsichtbarer Mittelpunkt der Allee; die Linienprojektion
    # benutzt alle Formpunkte, also zählt der nahe Abschnitt am Straßburger Platz.
    cx = sum(p[0] for p in pts_all) / len(pts_all)
    cy = sum(p[1] for p in pts_all) / len(pts_all)
    add("grosser_garten", "Großer Garten", "Herkulesallee und Palais", "park",
        cx, cy, sh, lights=[(pal_c[0], pal_c[1], 14, "#ffe0a0")] if pal_c else None)


def build_goldener_reiter():
    pts = None
    for e in ELS.values():
        if e["type"] == "node" and (e.get("tags") or {}).get("name") == "Goldener Reiter":
            pts = xy(e["lat"], e["lon"])
            break
    if not pts:
        ways = by_name("Goldener Reiter", ("historic", "tourism"))
        if not ways:
            print("  !! Goldener Reiter fehlt")
            return
        P0 = way_xy(ways[0])
        pts = (sum(p[0] for p in P0) / len(P0), sum(p[1] for p in P0) / len(P0))
    ax, ay = pts
    o = (ax, ay)
    sh = [C(ax, ay, 12.5, "#b6ad97", "#8f8778", 0.6), C(ax, ay, 7.0, "#8d8574"),
          C(ax, ay, 4.8, "#5a564c")]
    # Pferd und Reiter, nach Osten ausgerichtet
    sh += [
        P(rect_pts(ax + 0.5, ay, 6.6, 2.5, 0), GOLD, GOLD_DARK, 0.4),
        P([(ax + 3.0, ay - 1.0), (ax + 5.2, ay - 0.4), (ax + 5.0, ay + 0.9), (ax + 3.0, ay + 1.0)], GOLD, GOLD_DARK, 0.35),
        P(rect_pts(ax - 2.2, ay + 0.3, 0.8, 2.6, 0.18), GOLD, GOLD_DARK, 0.3),
        P(rect_pts(ax + 2.0, ay + 0.3, 0.8, 2.6, -0.18), GOLD, GOLD_DARK, 0.3),
        C(ax - 0.2, ay - 2.1, 1.05, GOLD, GOLD_DARK, 0.35),
        P(rect_pts(ax - 0.2, ay - 1.1, 1.5, 2.0, 0), GOLD, GOLD_DARK, 0.3),
        P(rect_pts(ax + 0.4, ay - 2.7, 2.0, 0.65, -0.5), GOLD, GOLD_DARK, 0.3),
        P(rect_pts(ax - 0.2, ay - 2.75, 1.3, 1.3, 0), "#e8e4d6", "#5a564c", 0.3),
    ]
    add("goldener_reiter", "Goldener Reiter", "Denkmal auf dem Neustädter Markt", "denkmal",
        ax, ay, sh, lights=[(ax, ay, 9, "#ffe6a0")])


def build_residenzschloss():
    ways = by_name("Residenzschloss Dresden", ("building",)) or by_name("Residenzschloss", ("building",))
    if not ways:
        print("  !! Residenzschloss fehlt")
        return
    poly = simplify_ring(way_xy(ways[0]), 1.0)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = roof(poly, "#7a8289", "#5c646b", 9.0, ang + math.pi / 2, "#3f4549", 0.8)
    o = (cx, cy)
    for sx, sy in ((-0.16, -0.13), (0.16, 0.13)):
        q = local(o, ang, sx * Lg, sy * Wd)
        sh.append(R(q, ang, 0, 0, Lg * 0.2, Wd * 0.18, "#c9c0a8", "#6f6a60"))
    for sx, sy in ((-0.34, -0.32), (0.34, -0.32), (-0.34, 0.32), (0.34, 0.32)):
        q = local(o, ang, sx * Lg, sy * Wd)
        sh.append(C(q[0], q[1], 4.6, COPPER, "#2f4a3f", 0.5))
    add("residenzschloss", "Residenzschloss", "Kurfürstliches Schloss am Altmarkt", "schloss",
        cx, cy, sh, lights=[(cx, cy, 16, "#ffe0a0")])


def build_yenidze():
    ways = by_name("Yenidze", ("building", "historic"))
    if not ways:
        print("  !! Yenidze fehlt")
        return
    poly = simplify_ring(way_xy(ways[0]), 0.9)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = roof(poly, "#b5573f", "#8d402e", 6.5, ang + math.pi / 2, "#6a2f22", 0.7)
    o = (cx, cy)
    for sx, sy in ((-0.36, -0.25), (0.36, -0.25), (-0.36, 0.25), (0.36, 0.25)):
        q = local(o, ang, sx * Lg, sy * Wd)
        sh += [C(q[0], q[1], 3.6, "#d3c59a", "#6a2f22", 0.4), C(q[0], q[1], 1.5, COPPER_DARK)]
    sh += [C(cx, cy, 13.5, "#6f8f8a", "#2f4a3f", 0.7), C(cx, cy, 11.0, "#8fb3ad"),
           C(cx, cy, 7.0, "#d3c59a", "#6a2f22", 0.4), C(cx, cy, 2.0, "#c9a227")]
    # Schornstein
    q = local(o, ang, -0.42 * Lg, 0.0)
    sh += [C(q[0], q[1], 2.6, "#5a3a30"), C(q[0], q[1], 1.5, "#2b2b2b")]
    add("yenidze", "Yenidze", "Zigarettenfabrik in Moscheeform", "fabrik",
        cx, cy, sh, lights=[(cx, cy, 15, "#ffcf9a")])


def build_kulturpalast():
    ways = by_name("Kulturpalast", ("building", "amenity"))
    if not ways:
        print("  !! Kulturpalast fehlt")
        return
    poly = simplify_ring(way_xy(ways[0]), 0.8)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = roof(poly, "#d8d4c8", "#f3eddc", 7.0, ang + math.pi / 2, "#6a665e", 0.7)
    o = (cx, cy)
    sh.append(R(o, ang, 0, Wd * 0.34, Lg * 0.58, Wd * 0.18, "#465a66", "#283842"))
    q = local(o, ang, -Lg * 0.34, -Wd * 0.1)
    sh.append(C(q[0], q[1], 2.4, "#c9a227"))
    add("kulturpalast", "Kulturpalast", "Konzerthaus am Altmarkt", "kultur",
        cx, cy, sh, lights=[(cx, cy, 13, "#ffe6c0")])


def build_glaeserne():
    ways = [e for e in by_name("Gläserne Manufaktur", ("building",))]
    if not ways:
        print("  !! Gläserne Manufaktur fehlt")
        return
    ways = sorted(ways, key=lambda e: -len(way_ll(e)))
    poly = simplify_ring(way_xy(ways[0]), 1.3)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = roof(poly, "#9fb8c2", "#e5eef0", 9.0, ang + math.pi / 2, "#4d6470", 0.8, trim=1.0)
    o = (cx, cy)
    sh.append(R(o, ang, 0, 0, Lg * 0.5, Wd * 0.12, "#8a6a45", "#4d3a24"))
    add("glaeserne_manufaktur", "Gläserne Manufaktur", "Transparente Autofabrik am Straßburger Platz",
        "fabrik", cx, cy, sh, lights=[(cx, cy, 18, "#cfe8ff")])


def build_bahnhof_neustadt():
    ways = [e for e in by_name("Bahnhof Dresden-Neustadt", ("building",))
            if (e.get("tags") or {}).get("building") == "train_station"]
    if not ways:
        print("  !! Bahnhof Neustadt fehlt")
        return
    poly = simplify_ring(way_xy(ways[0]), 1.0)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = roof(poly, "#c9c2b2", "#e8e2d2", 8.0, ang + math.pi / 2, "#6a665e", 0.7)
    o = (cx, cy)
    for sx in (-0.32, 0.32):
        q = local(o, ang, sx * Lg, 0)
        sh.append(R(q, ang, 0, 0, 15, Wd * 0.9, STONE, "#5d5a50"))
    add("bahnhof_neustadt", "Bahnhof Neustadt", "Dresden-Neustadt", "bahnhof",
        cx, cy, sh, lights=[(cx, cy, 15, "#ffe6b8")])


def build_stadion():
    ways = by_name("Rudolf-Harbig-Stadion", ("leisure",))
    if not ways:
        print("  !! Rudolf-Harbig-Stadion fehlt")
        return
    poly = simplify_ring(way_xy(ways[0]), 1.6)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = [P(poly, "#c9c6be", "#5f5c55", 0.9)]
    inner = scale_poly(poly, cx, cy, 0.74)
    sh.append(P(inner, "#3f9c4a", "#2a6b33", 0.6))
    sh.append(P(rect_pts(cx, cy, min(105, Lg * 0.62), min(68, Wd * 0.52), ang), "#4cb85a", "#e8f0e2", 0.6))
    sh.append(L(rect_pts(cx, cy, 1, min(68, Wd * 0.52), ang + math.pi / 2)[0:1] + [rect_pts(cx, cy, 1, min(68, Wd * 0.52), ang + math.pi / 2)[2]], "#e8f0e2", 0.5, "butt"))
    sh.append(C(cx, cy, 7.0, "rgba(0,0,0,0)", "#e8f0e2", 0.6))
    lights = []
    for sx, sy in ((-0.46, -0.42), (0.46, -0.42), (-0.46, 0.42), (0.46, 0.42)):
        q = local((cx, cy), ang, sx * Lg, sy * Wd)
        sh += [C(q[0], q[1], 2.6, "#3a3f44"), C(q[0], q[1], 1.6, "#fff6d8")]
        lights.append((q[0], q[1], 11, "#e8f4ff"))
    # Flutlichtbalken
    for sx, sy in ((-0.46, -0.42), (0.46, 0.42)):
        q = local((cx, cy), ang, sx * Lg, sy * Wd)
        sh.append(P(rect_pts(q[0], q[1], 8.0, 2.2, ang), "#4a4f55", "#23272b", 0.4))
    add("rudolf_harbig_stadion", "Rudolf-Harbig-Stadion", "Heimstadion von Dynamo Dresden", "stadion",
        cx, cy, sh, lights=lights)


def build_rathaus():
    ways = by_name("Neues Rathaus", ("building", "amenity"))
    if not ways:
        print("  !! Neues Rathaus fehlt")
        return
    poly = simplify_ring(way_xy(ways[0]), 1.0)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = [P(poly, "#c2b8a4", "#5d564b", 0.9)]
    inner = scale_poly(poly, cx, cy, 0.8)
    sh.append(P(inner, "#7b8087", "#4d5258", 0.6))
    o = (cx, cy)
    sh.append(R(o, ang, 0, 0, 17, 17, "#b8ae9a", "#5d564b"))
    sh += [C(cx, cy, 8.0, COPPER, "#2f4a3f", 0.6), C(cx, cy, 2.0, "#c9a227")]
    add("neues_rathaus", "Neues Rathaus", "Rathausturm am Pirnaischen Platz", "rathaus",
        cx, cy, sh, lights=[(cx, cy, 14, "#ffe0a0")])


def build_kreuzkirche():
    ways = [e for e in by_name("Kreuzkirche", ("building", "amenity")) if "building" in (e.get("tags") or {})]
    if not ways:
        print("  !! Kreuzkirche fehlt")
        return
    poly = simplify_ring(way_xy(ways[0]), 1.1)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = [P(poly, STONE_MID, "#6a6658", 0.6)]
    o = (cx, cy)
    sh.append(R(o, ang, 0, 0, 15, 15, "#8f8b7c", "#4f4f46"))
    sh += [C(cx, cy, 6.6, COPPER, "#2f4a3f", 0.5), C(cx, cy, 1.8, "#c9a227")]
    q = local(o, ang, -0.3 * Lg, 0)
    sh += [R(q, ang, 0, 0, 14, 14, STONE, "#4f4f46"), C(q[0], q[1], 5.0, "#5f6058"), C(q[0], q[1], 1.5, "#c9a227")]
    add("kreuzkirche", "Kreuzkirche", "Größte Kirche Sachsens am Altmarkt", "kirche",
        cx, cy, sh, lights=[(cx, cy, 13, "#ffe0a0")])


def build_hygiene_museum():
    ways = [e for e in by_name("Deutsches Hygiene-Museum", ("building",))
            if "building" in (e.get("tags") or {})]
    if not ways:
        print("  !! Deutsches Hygiene-Museum fehlt")
        return
    poly = simplify_ring(way_xy(ways[0]), 1.3)
    cx, cy, ang, Lg, Wd = pca(poly)
    sh = roof(poly, "#d3cbb8", "#b8b09c", 8.0, ang + math.pi / 2, "#6a665e", 0.8)
    sh += [C(cx, cy, 16.0, "#c9c0aa", "#6a665e", 0.7), C(cx, cy, 12.0, "#8fa8b3", "#4d6470", 0.6),
           C(cx, cy, 4.0, "#c9a227")]
    add("hygiene_museum", "Deutsches Hygiene-Museum", "Museum vom Menschen", "museum",
        cx, cy, sh, lights=[(cx, cy, 14, "#cfe4ff")], far=True)


BUILDERS = [build_frauenkirche, build_zwinger, build_semperoper, build_hauptbahnhof,
            build_albertplatz, build_bridges, build_grosser_garten, build_goldener_reiter,
            build_residenzschloss, build_yenidze, build_kulturpalast, build_glaeserne,
            build_bahnhof_neustadt, build_stadion, build_rathaus, build_kreuzkirche,
            build_hygiene_museum]


# ------------------------------------------------------------- Linienbezug
def load_lines():
    d = json.load(open(os.path.join(ROOT, "assets/world/lines.json")))["lines"]
    out = {}
    for lid, L in d.items():
        pts = [xy(la, lo) for la, lo in L["chain"]]
        out[lid] = (pts, L.get("cum") or [])
    return out


def shape_points(shapes, step=6.0):
    pts = []
    for sh in shapes:
        if sh["t"] == "poly":
            p = sh["p"]
            ring = [(p[i], p[i + 1]) for i in range(0, len(p) - 1, 2)]
            if len(ring) >= 3:
                for a, b in zip(ring, ring[1:] + [ring[0]]):
                    d = math.dist(a, b)
                    n = max(1, int(d / step))
                    for k in range(n):
                        f = k / n
                        pts.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
        elif sh["t"] == "circ":
            for k in range(12):
                a = k * math.pi / 6
                pts.append((sh["x"] + math.cos(a) * sh["r"], sh["y"] + math.sin(a) * sh["r"]))
        elif sh["t"] == "line":
            p = sh["p"]
            ln = [(p[i], p[i + 1]) for i in range(0, len(p) - 1, 2)]
            for a, b in zip(ln, ln[1:]):
                d = math.dist(a, b)
                n = max(1, int(d / step))
                for k in range(n + 1):
                    f = k / n
                    pts.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    return pts


def nearest_on_line(qx, qy, pts, cum):
    best = (1e18, 0, 0, 0)  # dist, s, px, py, ang
    for i in range(len(pts) - 1):
        ax, ay = pts[i]
        bx, by = pts[i + 1]
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy
        if L2 < 1e-9:
            continue
        f = max(0.0, min(1.0, ((qx - ax) * dx + (qy - ay) * dy) / L2))
        px, py = ax + dx * f, ay + dy * f
        d = math.hypot(qx - px, qy - py)
        if d < best[0]:
            s = (cum[i] + (cum[i + 1] - cum[i]) * f) if i + 1 < len(cum) else 0
            best = (d, s, px, py, math.atan2(dy, dx))
    return best


def attach_lines():
    lines = load_lines()
    for lm in LM:
        qp = shape_points(lm["shapes"])
        xs = [p[0] for p in qp]
        ys = [p[1] for p in qp]
        bb = (min(xs), min(ys), max(xs), max(ys))
        lm["bb"] = [round(v, 1) for v in bb]
        res = {}
        for lid, (pts, cum) in lines.items():
            cand = []
            for qx, qy in qp[::max(1, len(qp) // 90)]:
                if qx < bb[0] - 500 or qx > bb[2] + 500 or qy < bb[1] - 500 or qy > bb[3] + 500:
                    continue
                d, s, px, py, ang = nearest_on_line(qx, qy, pts, cum)
                if d < 470:
                    cand.append((d, s, qx, qy, px, py, ang))
            if not cand:
                continue
            d, s, qx, qy, px, py, ang = min(cand, key=lambda t: t[0])
            side = 0
            if not lm.get("bridge") and d > 0.6:
                rx, ry = -math.sin(ang), math.cos(ang)
                side = 1 if (qx - px) * rx + (qy - py) * ry > 0 else -1
            res[lid] = [round(s, 1), round(d, 1), side]
        lm["lines"] = res


def main():
    for b in BUILDERS:
        try:
            b()
        except Exception as ex:
            print("  !! Fehler in", b.__name__, type(ex).__name__, ex)
    attach_lines()
    for lm in LM:
        near = ", ".join(f"L{k}:{v[1]:.0f}m@{v[0]:.0f}{'L' if v[2] < 0 else 'R' if v[2] > 0 else '='}"
                         for k, v in sorted(lm["lines"].items(), key=lambda kv: kv[1][0])[:5])
        print(f"{lm['id']:22s} shapes={len(lm['shapes']):3d} near: {near}")
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    payload = {"v": 1, "landmarks": LM}
    with open(OUT, "w") as f:
        json.dump(payload, f, ensure_ascii=False, separators=(",", ":"))
    print(f"geschrieben: {OUT}  {len(LM)} Wahrzeichen, {os.path.getsize(OUT)} Bytes")


if __name__ == "__main__":
    main()
