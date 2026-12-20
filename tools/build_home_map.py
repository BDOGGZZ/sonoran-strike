"""Builds maps/home_osm.json for the neighborhood map from free open data.

Source: Overture Maps Foundation release on the public AWS bucket (anonymous, no cost),
which carries OpenStreetMap roads, building footprints, swimming pools and land use.
Data license: ODbL (OpenStreetMap contributors, Overture Maps Foundation).

Usage: python3 tools/build_home_map.py <segs.json> <bld.json> <water.json> <land_use.json>
(the json inputs are row dumps made with pyarrow from the Overture parquet files)
"""
import json, math, random, sys
import numpy as np
import shapely
from shapely.geometry import Polygon, LineString, Point, MultiLineString
from shapely.ops import unary_union, nearest_points
from shapely.strtree import STRtree

META = next(m for m in json.load(open('maps/maps.json')) if m['id'] == 'home')
B, SIZE = META['bounds'], META['sizeMeters']
HOME = (META['lat'], META['lon'])

def W(lon, lat):  # same projection as World.latLonToWorld
    return (((lon - B['west']) / (B['east'] - B['west']) - 0.5) * SIZE, ((B['north'] - lat) / (B['north'] - B['south']) - 0.5) * SIZE)

HX, HZ = W(HOME[1], HOME[0])
segs, blds, water, landuse = (json.load(open(p)) for p in sys.argv[1:5])
rng = random.Random(85029)
R_ROAD, R_BLD = 1500, 950

# ---------- roads ----------
CLS = {'motorway': 'm', 'trunk': 'm', 'primary': 's', 'secondary': 's', 'tertiary': 't', 'residential': 'r', 'unclassified': 'r', 'unknown': 'u', 'living_street': 'r'}
roads, names, name_idx = [], [], {}
drivable = []
for f in segs:
    if f['type'] != 'LineString': continue
    c, sc = f['class'], f.get('subclass')
    if c == 'service': code = {'alley': 'a', 'driveway': 'd', 'parking_aisle': 'p'}.get(sc, 'v')
    elif c in CLS: code = CLS[c] if sc != 'link' else 'l'
    else: continue  # footways, cycleways, paths: sidewalks are generated along streets instead
    pts = [W(*p) for p in f['coords']]
    if all(math.hypot(x - HX, z - HZ) > R_ROAD for x, z in pts): continue
    nm = (f.get('names') or {}).get('primary') or ''
    if nm not in name_idx: name_idx[nm] = len(names); names.append(nm)
    roads.append([code, name_idx[nm], [round(v, 1) for p in pts for v in p]])
    if code in 'mstrul': drivable.append((LineString(pts), code, nm))
WIDTH = {'m': 30, 's': 24, 't': 15, 'r': 9.5, 'u': 7, 'l': 8, 'a': 5, 'p': 6.5, 'v': 5, 'd': 4.5}
road_lines = [d[0] for d in drivable]
road_tree = STRtree(road_lines)
all_road_polys = [LineString([W(*p) for p in f['coords']]).buffer(WIDTH[CLS.get(f['class'], 'r')] / 2 if f['class'] in CLS else 2.5, cap_style='flat')
                  for f in segs if f['type'] == 'LineString' and f['class'] in list(CLS) + ['service']]
road_area = unary_union([p for p in all_road_polys if p.distance(Point(HX, HZ)) < R_BLD + 50])

def nearest_road(pt, codes='mstrul'):
    best, bd = None, 1e9
    for i in road_tree.query(pt.buffer(120)):
        if drivable[i][1] not in codes: continue
        d = road_lines[i].distance(pt)
        if d < bd: bd, best = d, i
    return best, bd

# ---------- buildings: oriented rectangle decomposition ----------
def largest_rect(m):
    """Largest all-true rectangle in a boolean matrix (histogram method). Returns (r0, c0, r1, c1) inclusive."""
    h = np.zeros(m.shape[1], int); best = (0, None)
    for r in range(m.shape[0]):
        h = np.where(m[r], h + 1, 0); st = []
        for c in range(len(h) + 1):
            cur = h[c] if c < len(h) else 0
            start = c
            while st and st[-1][1] >= cur:
                s, hh = st.pop(); a = hh * (c - s)
                if a > best[0]: best = (a, (r - hh + 1, s, r, c - 1))
                start = s
            st.append((start, cur))
    return best[1]

def decompose(poly):
    mrr = poly.minimum_rotated_rectangle
    cs = list(mrr.exterior.coords)[:4]
    e = max([(cs[i], cs[(i + 1) % 4]) for i in range(4)], key=lambda s: math.dist(*s))
    ang = math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0])  # long axis direction (x, z plane)
    ca, sa = math.cos(-ang), math.sin(-ang)
    cx, cz = poly.centroid.x, poly.centroid.y
    loc = shapely.affinity.affine_transform(poly, [ca, -sa, sa, ca, -cx * ca + cz * sa, -cx * sa - cz * ca])
    minx, miny, maxx, maxy = loc.bounds
    if loc.area / max(1, (maxx - minx) * (maxy - miny)) > 0.86 or poly.area < 40:
        rects = [((minx + maxx) / 2, (miny + maxy) / 2, maxx - minx, maxy - miny)]
    else:
        g = 0.5
        xs = np.arange(minx + g / 2, maxx, g); ys = np.arange(miny + g / 2, maxy, g)
        X, Y = np.meshgrid(xs, ys)
        m = shapely.contains_xy(loc, X, Y)
        total = m.sum(); rects = []
        while len(rects) < 3 and m.sum() > total * 0.1:
            r = largest_rect(m)
            if r is None: break
            r0, c0, r1, c1 = r
            w, d = (c1 - c0 + 1) * g, (r1 - r0 + 1) * g
            if w * d < 9 and rects: break
            rects.append((xs[c0] - g / 2 + w / 2, ys[r0] - g / 2 + d / 2, w, d))
            m[r0:r1 + 1, c0:c1 + 1] = False
    out = []
    for lx, ly, w, d in rects:  # back to world
        wx = cx + lx * math.cos(ang) - ly * math.sin(ang); wz = cz + lx * math.sin(ang) + ly * math.cos(ang)
        out.append((wx, wz, w, d))
    return ang, out

BCLS = {'house': 'h', 'detached': 'h', 'residential': 'h', 'apartments': 'h', 'garage': 'g', 'carport': 'c', 'shed': 's', 'school': 'k', 'commercial': 'b', 'retail': 'b', 'church': 'k', 'religious': 'k', 'shelter': 'c', 'industrial': 'b', 'office': 'b'}
buildings, bpolys, binfo = [], [], []
for f in blds:
    ring = f['coords'][0] if f['type'] in ('Polygon', 'MultiPolygon') else None
    if not ring: continue
    poly = Polygon([W(*p) for p in ring])
    if not poly.is_valid: poly = poly.buffer(0)
    if poly.geom_type != 'Polygon' or poly.area < 6: continue
    if poly.centroid.distance(Point(HX, HZ)) > R_BLD: continue
    code = BCLS.get(f.get('class') or '', None)
    area = poly.area
    if code is None: code = 'h' if area < 450 else 'b'
    h = f.get('height') or (4.6 if code == 'h' else 6)
    ang, rects = decompose(poly)
    front = -1
    if code in 'hg':
        ri, dist = nearest_road(poly.centroid)
        if ri is not None and dist < 60:
            np_ = nearest_points(road_lines[ri], poly.centroid)[0]
            vx, vz = np_.x - poly.centroid.x, np_.y - poly.centroid.y
            lu = vx * math.cos(ang) + vz * math.sin(ang); lv = -vx * math.sin(ang) + vz * math.cos(ang)
            front = (0 if lu > 0 else 1) if abs(lu) > abs(lv) else (2 if lv > 0 else 3)  # +u, -u, +v, -v
    buildings.append([code, round(h, 1), round(ang, 4), front, [round(v, 2) for r in rects for v in r]])
    bpolys.append(poly); binfo.append((code, ang, rects, front, h))
btree = STRtree(bpolys)

# ---------- pools (real points, oriented to the nearest house) ----------
pools = []
for f in water:
    if f['class'] != 'swimming_pool': continue
    if f['type'] == 'Point': x, z = W(*f['coords'][0])
    else: c = Polygon([W(*p) for p in f['coords'][0]]).centroid; x, z = c.x, c.y
    if math.hypot(x - HX, z - HZ) > R_BLD: continue
    p = Point(x, z); i = btree.nearest(p); ang = binfo[i][1]
    L, Wd = rng.uniform(7.5, 10), rng.uniform(3.8, 5)
    # nudge out of buildings
    pr = shapely.affinity.rotate(Polygon([(-L / 2, -Wd / 2), (L / 2, -Wd / 2), (L / 2, Wd / 2), (-L / 2, Wd / 2)]), ang, use_radians=True)
    for _ in range(6):
        cand = shapely.affinity.translate(pr, x, z)
        hit = [j for j in btree.query(cand) if bpolys[j].intersects(cand)]
        if not hit and not cand.intersects(road_area): break
        if hit:
            c = bpolys[hit[0]].centroid; dx, dz = x - c.x, z - c.y; d = math.hypot(dx, dz) or 1; x += dx / d * 1.5; z += dz / d * 1.5
        else: break
    pools.append([round(x, 1), round(z, 1), round(L, 1), round(Wd, 1), round(ang, 3)])
pool_polys = [shapely.affinity.translate(shapely.affinity.rotate(Polygon([(-p[2] / 2 - 1, -p[3] / 2 - 1), (p[2] / 2 + 1, -p[3] / 2 - 1), (p[2] / 2 + 1, p[3] / 2 + 1), (-p[2] / 2 - 1, p[3] / 2 + 1)]), p[4], use_radians=True), p[0], p[1]) for p in pools]

# ---------- land use areas ----------
areas = []
for f in landuse:
    if f['type'] != 'Polygon': continue
    code = {'park': 'g', 'pitch': 'g', 'grass': 'g', 'recreation_ground': 'g', 'playground': 'y', 'school': 'k', 'track': 't', 'commercial': 'c', 'retail': 'c', 'religious': 'k'}.get(f['class'])
    if not code: continue
    pts = [W(*p) for p in f['coords'][0]]
    if all(math.hypot(x - HX, z - HZ) > R_BLD for x, z in pts): continue
    areas.append([code, [round(v, 1) for p in pts for v in p]])

# ---------- per house: garage side, driveway, parked car, yard trees ----------
def local(ang, u, v): return (u * math.cos(ang) - v * math.sin(ang), u * math.sin(ang) + v * math.cos(ang))
drives, cars, trees = [], [], []
obstacles = STRtree(bpolys + pool_polys)
obst_all = bpolys + pool_polys
def free(pt, r=1.2):
    c = pt.buffer(r)
    if c.intersects(road_area): return False
    return not any(obst_all[j].intersects(c) for j in obstacles.query(c))
for bi, (code, ang, rects, front, h) in enumerate(binfo):
    if code != 'h' or front < 0 or not rects: continue
    wx, wz, L, D = max(rects, key=lambda r: r[2] * r[3])
    if L * D > 420: continue
    # front face normal (unit, world) and the axis along the face
    nu, nv = [(1, 0), (-1, 0), (0, 1), (0, -1)][front]
    half_n = L / 2 if nu else D / 2; half_t = D / 2 if nu else L / 2
    nx, nz = local(ang, nu, nv); tx, tz = local(ang, -nv, nu)
    fx, fz = wx + nx * half_n, wz + nz * half_n
    ri, dist = nearest_road(Point(fx, fz))
    if ri is None or dist > 40: continue
    side = 1 if rng.random() < 0.5 else -1
    gx, gz = fx + tx * side * (half_t - 3.0), fz + tz * side * (half_t - 3.0)
    road_pt = nearest_points(road_lines[ri], Point(gx + nx * 3, gz + nz * 3))[0]
    rw = WIDTH[drivable[ri][1]] / 2
    ex, ez = road_pt.x - gx, road_pt.y - gz; el = math.hypot(ex, ez) or 1
    endx, endz = road_pt.x - ex / el * rw, road_pt.y - ez / el * rw
    if 2 < math.hypot(endx - gx, endz - gz) < 25:
        drives.append([round(gx, 1), round(gz, 1), round(endx, 1), round(endz, 1)])
        if rng.random() < 0.6:
            t = rng.uniform(0.3, 0.6); cx, cz = gx + (endx - gx) * t, gz + (endz - gz) * t
            cars.append([round(cx, 1), round(cz, 1), round(math.atan2(endx - gx, endz - gz), 3), rng.randrange(1000)])
    buildings[bi].append(side)
    # yard trees: front and back
    for k in range(rng.choice([1, 2, 2, 3, 4])):
        back = rng.random() < 0.45
        dn = (half_n + rng.uniform(2.5, 7)) * (-1 if back else 1)
        dt = rng.uniform(-half_t, half_t)
        px, pz = wx + nx * dn + tx * dt, wz + nz * dn + tz * dt
        if math.hypot(px - gx - (endx - gx) * 0.5, pz - gz - (endz - gz) * 0.5) < 4: continue
        if not free(Point(px, pz), 1.4): continue
        kind = rng.choices(['palm', 'tree', 'shrub', 'saguaro', 'olive'], [3, 3, 4, 1, 2])[0]
        code = {'palm': 'p', 'tree': 't', 'shrub': 'b', 'saguaro': 's', 'olive': 'o'}[kind]
        trees.append([round(px, 1), round(pz, 1), code, round(rng.uniform(0.75, 1.3), 2)])

# ---------- approximate lot walls: Voronoi edges between houses, behind the front of the houses ----------
from shapely.ops import voronoi_diagram
from shapely.geometry import MultiPoint
house_ix = [i for i, b in enumerate(binfo) if b[0] == 'h' and b[3] >= 0 and bpolys[i].centroid.distance(Point(HX, HZ)) < 520]
cents = [bpolys[i].centroid for i in house_ix]
walls = []
if len(cents) > 3:
    vor = voronoi_diagram(MultiPoint(cents), edges=True)
    edges = list(vor.geoms[0].geoms) if hasattr(vor.geoms[0], 'geoms') else list(vor.geoms)
    ctree = STRtree(cents)
    front_dist = {}
    for k, i in enumerate(house_ix):
        code, ang, rects, front, h = binfo[i]
        wx, wz, L, D = max(rects, key=lambda r: r[2] * r[3])
        nu, nv = [(1, 0), (-1, 0), (0, 1), (0, -1)][front]
        half_n = L / 2 if nu else D / 2
        nx, nz = local(ang, nu, nv)
        front_dist[k] = nearest_road(Point(wx + nx * half_n, wz + nz * half_n))[1]
    for e in edges:
        if e.length < 0.5: continue
        n = max(1, int(e.length // 4))
        for j in range(n):
            a, b = e.interpolate(j / n, normalized=True), e.interpolate((j + 1) / n, normalized=True)
            mid = Point((a.x + b.x) / 2, (a.y + b.y) / 2)
            ks = sorted(ctree.query(mid.buffer(40)), key=lambda q: cents[q].distance(mid))[:2]
            if len(ks) < 2 or cents[ks[0]].distance(mid) > 19: continue
            dr = nearest_road(mid)[1]
            if dr < max(front_dist[ks[0]], front_dist[ks[1]]) + 2: continue
            seg = LineString([a, b])
            if seg.buffer(0.3).intersects(road_area): continue
            if any(obst_all[q].intersects(seg) for q in obstacles.query(seg)): continue
            walls.append([round(a.x, 1), round(a.y, 1), round(b.x, 1), round(b.y, 1)])
# block walls lining both sides of alleys
nonalley = unary_union([all_road_polys[i] for i, f in enumerate([f for f in segs if f['type'] == 'LineString' and f['class'] in list(CLS) + ['service']]) if f.get('subclass') != 'alley' and all_road_polys[i].distance(Point(HX, HZ)) < 600])
for f in segs:
    if f['type'] != 'LineString' or f.get('subclass') != 'alley': continue
    line = LineString([W(*p) for p in f['coords']])
    if line.distance(Point(HX, HZ)) > 560: continue
    for side in (-1, 1):
        o = line.offset_curve(side * (WIDTH['a'] / 2 + 0.4))
        for o in (list(o.geoms) if hasattr(o, 'geoms') else [o]):
            n = int(o.length // 3)
            for j in range(n):
                a, b = o.interpolate(j * 3), o.interpolate(j * 3 + 3)
                seg = LineString([a, b])
                if seg.buffer(0.4).intersects(nonalley): continue
                if any(obst_all[k].intersects(seg) for k in obstacles.query(seg)): continue
                walls.append([round(a.x, 1), round(a.y, 1), round(b.x, 1), round(b.y, 1)])
# perimeter walls along arterials, behind houses that face another street
for line, code, nm in drivable:
    if code != 's': continue
    for side in (-1, 1):
        off = line.offset_curve(side * (WIDTH['s'] / 2 + 2.6))
        if off.is_empty: continue
        offs = list(off.geoms) if hasattr(off, 'geoms') else [off]
        for o in offs:
            n = int(o.length // 4)
            for j in range(n):
                a, b = o.interpolate(j * 4), o.interpolate(j * 4 + 4)
                mid = Point((a.x + b.x) / 2, (a.y + b.y) / 2)
                if mid.distance(Point(HX, HZ)) > 700: continue
                near = [q for q in btree.query(mid.buffer(24)) if binfo[q][0] == 'h']
                if not near: continue
                q = min(near, key=lambda q: bpolys[q].distance(mid))
                ri, _ = nearest_road(bpolys[q].centroid)
                if ri is not None and drivable[ri][1] == 's': continue
                seg = LineString([a, b])
                if any(obst_all[k].intersects(seg) for k in obstacles.query(seg)): continue
                walls.append([round(a.x, 1), round(a.y, 1), round(b.x, 1), round(b.y, 1)])

# merge chained, nearly collinear wall pieces into longer runs
def merge_walls(ws):
    start = {}
    for i, w in enumerate(ws): start.setdefault((w[0], w[1]), []).append(i)
    used, out = set(), []
    for i, w in enumerate(ws):
        if i in used: continue
        used.add(i); x0, z0, x1, z1 = w; ang = math.atan2(z1 - z0, x1 - x0)
        while math.hypot(x1 - x0, z1 - z0) < 40:
            nxt = [j for j in start.get((x1, z1), []) if j not in used]
            nxt = [j for j in nxt if abs(math.remainder(math.atan2(ws[j][3] - ws[j][1], ws[j][2] - ws[j][0]) - ang, 2 * math.pi)) < 0.06]
            if not nxt: break
            used.add(nxt[0]); x1, z1 = ws[nxt[0]][2], ws[nxt[0]][3]
        out.append([x0, z0, x1, z1])
    return out
walls = merge_walls(walls)
out = {
    'source': 'Overture Maps Foundation 2026-12-16 release (OpenStreetMap contributors), ODbL',
    'home': [round(HX, 2), round(HZ, 2)], 'names': names, 'roads': roads, 'buildings': buildings,
    'pools': pools, 'areas': areas, 'drives': drives, 'cars': cars, 'trees': trees, 'walls': walls,
}
json.dump(out, open('maps/home_osm.json', 'w'), separators=(',', ':'))
print({k: len(v) for k, v in out.items() if isinstance(v, list)})
