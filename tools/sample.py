#!/usr/bin/env python3
"""Makes docs/sample.gpx: real roads in Kodaikanal (OpenStreetMap, via OSRM) and real heights (SRTM), with an invented runner."""
import json, math, random, time, urllib.request
from datetime import datetime, timedelta, timezone
get = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'gpx-sample/1.0'}), timeout=25))
stops = ';'.join(f'{77.4892 + .9 / 111.2 / math.cos(math.radians(10.2381)) * math.cos(math.radians(a)):.5f},{10.2381 + .9 / 111.2 * math.sin(math.radians(a)):.5f}' for a in (0, 90, 180, 270, 0))
line = get(f'https://router.project-osrm.org/route/v1/foot/{stops}?overview=full&geometries=geojson')['routes'][0]['geometry']['coordinates']
def far(a, b):
    r = math.pi / 180; x = (b[0] - a[0]) * r * math.cos((a[1] + b[1]) / 2 * r); y = (b[1] - a[1]) * r
    return 6371000 * math.hypot(x, y)
# The router drives into side roads and back out to reach a stop. Cut those there-and-back bits.
i = 0
while i < len(line):
    j = next((j for j in range(len(line) - 1, i, -1) if line[j] == line[i] and 2 * abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(line[i:j], line[i + 1:j + 1]))) < 4e-6 and j - i < len(line) * .5), None)
    if j: del line[i:j]
    i += 1
at = [0]
for a, b in zip(line, line[1:]): at.append(at[-1] + far(a, b))
def on(d):
    i = max(1, next((k for k, v in enumerate(at) if v >= d), len(at) - 1)); u = (d - at[i - 1]) / max(1e-6, at[i] - at[i - 1])
    return [line[i - 1][j] + (line[i][j] - line[i - 1][j]) * u for j in (0, 1)]
total = min(at[-1], 10050); keys = [total * i / 199 for i in range(200)]; high = []
for k in range(0, 200, 100):
    q = '|'.join(f'{p[1]:.5f},{p[0]:.5f}' for p in map(on, keys[k:k + 100]))
    high += [r['elevation'] for r in get('https://api.opentopodata.org/v1/srtm30m?locations=' + q)['results']]; time.sleep(1.2)
for _ in range(4): high = [sum(high[max(0, i - 2):i + 3]) / len(high[max(0, i - 2):i + 3]) for i in range(200)]
def up(d):
    f = min(198.999, d / total * 199); i = int(f); return high[i] + (high[i + 1] - high[i]) * (f - i)
random.seed(4); d, t, start, out = 0, 0.0, datetime(2026, 11, 14, 0, 42, tzinfo=timezone.utc), []
while d < total:
    lon, lat = on(d); slope = (up(min(total, d + 40)) - up(d)) / 40
    out.append(f'<trkpt lat="{lat + random.gauss(0, 7e-6):.6f}" lon="{lon + random.gauss(0, 7e-6):.6f}"><ele>{up(d):.1f}</ele><time>{(start + timedelta(seconds=round(t))).isoformat().replace("+00:00", "Z")}</time></trkpt>')
    pace = 345 - 45 * d / total + 900 * max(-.05, slope) + 14 * math.sin(d / 700); v = 1000 / pace; t += 3; d += 3 * v
open('docs/sample.gpx', 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Runback sample" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>Kodaikanal hill loop</name><type>running</type><trkseg>\n' + '\n'.join(out) + '\n</trkseg></trk></gpx>\n')
print(round(at[-1]), 'm of road', len(out), 'points', round(t / 60, 1), 'min', round(min(high)), 'to', round(max(high)), 'm')
