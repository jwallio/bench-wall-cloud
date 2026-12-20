"""Reproduce the station lookup using pinned public shapefiles. No GIS runtime needed."""
import argparse
import hashlib
import json
import struct
import zipfile
from pathlib import Path

import numpy as np
from numba import njit

# https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/10m_physical/ne_10m_coastline.shp
COAST = '459a4a97c09db19aadf5244026612de9d43748be27f83a360242b99f7fabb3c1'

ROOT = Path(__file__).resolve().parents[1]
# https://www.ncei.noaa.gov/pub/data/cirs/climdiv/CONUS_CLIMATE_DIVISIONS.shp.zip
NOAA = 'edcfadfd390f41eafb8cd4e112d3ead7444a25e505f43fa29107f0c64516aeb3'


def checked(path, digest):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f'Unexpected boundary digest for {path}')
    return data


def shapes(data, kind):
    pos = 100
    while pos < len(data):
        _, size = struct.unpack_from('>ii', data, pos)
        pos += 8
        if struct.unpack_from('<i', data, pos)[0] != kind:
            raise ValueError('Unexpected shape type')
        box = struct.unpack_from('<4d', data, pos+4)
        parts, count = struct.unpack_from('<ii', data, pos+36)
        starts = np.frombuffer(data, '<i4', parts, pos+44)
        xy = np.frombuffer(data, '<f8', count*2, pos+44+4*parts).reshape((-1, 2))
        yield box, np.split(xy, starts[1:])
        pos += size*2


def divisions(stations, path):
    checked(path, NOAA)
    with zipfile.ZipFile(path) as z:
        db = z.read('GIS.OFFICIAL_CLIM_DIVISIONS.dbf')
        polygons = z.read('GIS.OFFICIAL_CLIM_DIVISIONS.shp')
    length, header, stride = struct.unpack_from('<IHH', db, 4)
    assert length == 344 and stride == 156
    units = {}
    for i, ((west, south, east, north), rings) in enumerate(shapes(polygons, 5)):
        row = db[header+i*stride:header+(i+1)*stride]
        state, code = row[116:118].decode(), row[41:45].decode().strip()
        candidates = [s for s in stations if s['state'] == state and west <= s['lon'] <= east
                      and south <= s['lat'] <= north]
        if not candidates:
            continue
        # Even/odd crossing rule over all rings including holes.
        xy = np.concatenate([r[:-1] for r in rings])
        uv = np.concatenate([r[1:] for r in rings])
        for s in candidates:
            x, y = s['lon'], s['lat']
            crossing = (xy[:, 1] > y) != (uv[:, 1] > y)
            a, b = xy[crossing], uv[crossing]
            right = a[:, 0]+(y-a[:, 1])*(b[:, 0]-a[:, 0])/(b[:, 1]-a[:, 1]) > x
            if right.sum() % 2:
                if s['id'] in units:
                    raise ValueError(f"Ambiguous division for {s['id']}")
                units[s['id']] = state + code
    if len(units) < 2300:
        raise ValueError(f'Only {len(units)} stations inside divisions')
    return units


def xyz(points):
    lon, lat = np.radians(points).T
    return np.column_stack((np.cos(lat)*np.cos(lon), np.cos(lat)*np.sin(lon), np.sin(lat)))


@njit
def distances(points, starts, ends):
    # Closest point on each minor great-circle arc. The normalized projection
    # is interior iff both endpoint tangent tests are positive.
    result = np.full(len(points), -1.)
    for i, (x, y, z) in enumerate(points):
        best = -1.
        for j in range(len(starts)):
            a, b, c = starts[j]
            d, e, f = ends[j]
            left, right = a*x+b*y+c*z, d*x+e*y+f*z
            best = max(best, left, right)
            dot = a*d+b*e+c*f
            if left > dot*right and right > dot*left:
                u, v, w = b*f-c*e, c*d-a*f, a*e-b*d
                norm = u*u+v*v+w*w
                if norm < 1e-18:  # repeated vertices, already covered by endpoint checks
                    continue
                cross = x*u+y*v+z*w
                best = max(best, np.sqrt(max(0., 1-cross*cross/norm)))
        result[i] = 6371.0088*np.arccos(min(1., best))
    return result


def coastline(stations, path):
    arcs = [p for _, parts in shapes(checked(path, COAST), 3) for p in parts]
    sites = xyz([[s['lon'], s['lat']] for s in stations])
    return distances(sites, xyz(np.concatenate([p[:-1] for p in arcs])),
                     xyz(np.concatenate([p[1:] for p in arcs])))


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--meta', type=Path, default=ROOT/'.cache/phase2/meta.json')
    args = ap.parse_args()
    stations = json.loads(args.meta.read_text())['stations']
    units = divisions(stations, ROOT/'.cache/divisions.zip')
    km = coastline(stations, ROOT/'.cache/coast.shp')
    if not np.all(np.isfinite(km)) or np.median(km) < 50:
        raise ValueError('Invalid coastline distances')
    output = {s['id']: [s['lat'], s['lon'], units.get(s['id']), round(k*10)]
              for s, k in zip(stations, km)}
    print(len(units), 'stations in divisions. NC:', sorted({units.get(s['id'], '-') for s in stations if s['state']=='NC'}))
    (ROOT/'pipeline/geography.json').write_text(json.dumps(output, separators=(',', ':'))+'\n')
