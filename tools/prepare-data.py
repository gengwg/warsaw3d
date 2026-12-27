# Raw Overpass downloads -> the small files kept in data/. Run: python3 tools/prepare-data.py <dir with osm.json, bld.json, tree.json>
#   made with data/osm.overpassql, data/buildings.overpassql and data/trees.overpassql (OpenStreetMap, ODbL)
import gzip, json, pathlib, sys
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(__file__).parent.parent / 'data'
R = lambda p: [round(p['lon'], 6), round(p['lat'], 6)]
def save(name, rows):
    with gzip.GzipFile(out / name, 'wb', mtime=0) as f: f.write(('[' + ',\n'.join(json.dumps(r, separators=(',', ':'), ensure_ascii=False) for r in rows) + ']').encode())
    print(name, len(rows), (out / name).stat().st_size >> 10, 'KB')
def rings(e): # closed rings of a relation, open member ways joined end to end
    done = []
    for role in ('outer', 'inner'):
        open_ = []
        for m in e.get('members', []):
            if m.get('geometry') and (m['role'] or 'outer') == role:
                g = [R(p) for p in m['geometry'] if p]
                (done.append([role, g]) if g[0] == g[-1] and len(g) > 3 else open_.append(g))
        while open_:
            c = open_.pop(); again = True
            while again and c[0] != c[-1]:
                again = False
                for i, s in enumerate(open_):
                    if s[0] == c[-1]: c = c + s[1:]
                    elif s[-1] == c[-1]: c = c + s[-2::-1]
                    elif s[-1] == c[0]: c = s + c[1:]
                    elif s[0] == c[0]: c = s[::-1] + c[1:]
                    else: continue
                    open_.pop(i); again = True; break
            if c[0] == c[-1] and len(c) > 3: done.append([role, c])
    return done
KEEP = {'highway', 'name', 'name:en', 'oneway', 'bridge', 'tunnel', 'railway', 'service', 'waterway', 'natural', 'landuse', 'leisure', 'amenity', 'tourism', 'historic', 'place', 'man_made', 'lanes', 'area', 'layer', 'parking', 'barrier', 'height', 'usage', 'sport', 'surface', 'covered', 'colour'}
rows = []
for e in json.load(open(src / 'osm.json'))['elements']:
    t = e.get('tags', {}); hw = t.get('highway'); rw = t.get('railway')
    if 'building' in t or 'building:part' in t or t.get('indoor') == 'yes': continue
    if e['type'] == 'node':
        if not (hw in ('traffic_signals', 'crossing') or 'place' in t or rw in ('tram_stop', 'subway_entrance', 'station', 'halt') or t.get('amenity') == 'bicycle_rental' or t.get('historic') in ('memorial', 'monument')): continue
    elif hw in ('steps', 'corridor', 'proposed', 'construction', 'platform', 'bus_stop') or t.get('footway') in ('sidewalk', 'crossing', 'traffic_island') or t.get('service') in ('driveway', 'parking_aisle', 'drive-through', 'emergency_access') or rw in ('disused', 'abandoned', 'razed', 'proposed', 'platform_edge', 'dismantled', 'construction'): continue
    elif e['type'] == 'way' and not (hw or rw or {'waterway', 'natural', 'landuse', 'leisure', 'amenity', 'barrier'} & t.keys()): continue
    o = {'y': e['type'][0], 'i': e['id'], 't': {k: v for k, v in t.items() if k in KEEP}}
    if e['type'] == 'node': o['p'] = R(e)
    elif e['type'] == 'way':
        if 'geometry' not in e: continue
        o['p'] = [R(p) for p in e['geometry']]
        if hw or rw: o['n'] = e['nodes']
    else:
        o['r'] = rings(e)
        if not o['r']: continue
    rows.append(o)
save('osm.json.gz', rows)
BK = {'building', 'building:part', 'building:levels', 'building:min_level', 'height', 'min_height', 'roof:shape', 'roof:height', 'roof:levels', 'roof:colour', 'roof:direction', 'roof:orientation', 'building:colour', 'building:material', 'roof:material', 'colour', 'material', 'name', 'start_date', 'amenity', 'shop', 'layer', 'location'}
rows = []
for e in json.load(open(src / 'bld.json'))['elements']:
    t = {k: v for k, v in e.get('tags', {}).items() if k in BK}
    if t.get('location') == 'underground': continue
    if e['type'] == 'way': rows.append({'i': e['id'], 't': t, 'r': [['outer', [R(p) for p in e['geometry']]]], 'n': e['nodes']})
    else:
        r = rings(e)
        if r: rows.append({'i': -e['id'], 't': t, 'r': r})
save('buildings.json.gz', rows)
save('trees.json.gz', [R(e) + [1 if e['tags'].get('leaf_type') == 'needleleaved' else 0] for e in json.load(open(src / 'tree.json'))['elements']])
