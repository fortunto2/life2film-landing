# /// script
# requires-python = ">=3.12"
# dependencies = ["shapely"]
# ///
"""Build public/maps/{world,cities}.json for /tools/travel-map-video/ from Natural Earth 1:10m (public domain).

    uv run scripts/build-map.py <folder with ne_10m_{land,lakes,admin_0_boundary_lines_land,populated_places}.geojson>

The GeoJSON files: https://github.com/nvkelso/natural-earth-vector (geojson/). Lines are simplified to 0.01 degree
(about 1 km), stored as delta-coded hundredths of a degree. Only undisputed international borders are kept, and a
city on disputed ground carries no country: the tool draws a trip, not a claim.
"""
import json
import re
import sys
from pathlib import Path

from shapely.geometry import MultiLineString, shape
from shapely.ops import linemerge

SRC, OUT = Path(sys.argv[1]), Path(__file__).parent.parent / "public" / "maps"
LANGS = ["EN", "ES", "PT", "TR", "ID", "RU"]
# Natural Earth's Portuguese is Portugal's; the page is read in Brazil. The Brazilian name is the one shown,
# the other stays at the end of the row, where the search still finds it.
BRAZIL = {"Nova Iorque": "Nova York", "Banguecoque": "Bangkok", "Moscovo": "Moscou", "Amesterdão": "Amsterdã", "Teerão": "Teerã",
          "Singapura": "Cingapura", "Nova Deli": "Nova Délhi", "Madrid": "Madri", "Bagdade": "Bagdá", "Helsínquia": "Helsinque",
          "Copenhaga": "Copenhague", "Riade": "Riad", "Estugarda": "Stuttgart", "Quieve": "Kiev", "Bordéus": "Bordeaux", "Colónia": "Colônia",
          "Mónaco": "Mônaco", "Antália": "Antalya"}
TOL = 0.01


def features(name: str) -> list[dict]:
    return json.loads((SRC / f"ne_10m_{name}.geojson").read_text())["features"]


def coded(coords) -> list[int]:
    """[x0, y0, dx, dy, ...] in hundredths of a degree, repeated points dropped."""
    out: list[int] = []
    px = py = 0
    for x, y, *_ in coords:
        qx, qy = round(x * 100), round(y * 100)
        if out and qx == px and qy == py:
            continue
        out += [qx - px, qy - py]
        px, py = qx, qy
    return out


def rings(name: str, min_area: float, keep=lambda p: True) -> list[list[int]]:
    found = []
    for f in features(name):
        if not keep(f["properties"]):
            continue
        g = shape(f["geometry"])
        for poly in getattr(g, "geoms", [g]):
            if poly.area < min_area:
                continue
            found += [coded(r.simplify(TOL).coords) for r in [poly.exterior, *poly.interiors] if len(r.coords) > 3]
    return [r for r in found if len(r) >= 8]


def borders() -> list[list[int]]:
    lines = []
    for f in features("admin_0_boundary_lines_land"):
        if f["properties"]["FEATURECLA"] == "International boundary (verify)":
            g = shape(f["geometry"])
            lines += list(getattr(g, "geoms", [g]))
    merged = linemerge(MultiLineString(lines))
    found = [coded(line.simplify(TOL).coords) for line in getattr(merged, "geoms", [merged])]
    return [b for b in found if len(b) >= 4]


def disputed(p: dict) -> bool:
    crimea = 32.4 < p["LONGITUDE"] < 36.7 and 44.3 < p["LATITUDE"] < 46.1
    return crimea or p["ISO_A2"] == "-99"


def cities() -> list[list]:
    """[lat, lon, country or '', name in LANGS order; a trailing run equal to English is cut], biggest first."""
    rows = []
    for f in sorted(features("populated_places"), key=lambda f: -f["properties"]["POP_MAX"]):
        p = f["properties"]
        en = p["NAME_EN"] or p["NAME"]
        names = [re.sub(r"\s*\(.*\)", "", n) for n in (en, *((p[f"NAME_{lang}"] or en) for lang in LANGS[1:]))]
        if p["ISO_A2"] == "ID":  # Indonesian formal names: «Kota Yogyakarta» is the city of Yogyakarta
            names[LANGS.index("ID")] = names[LANGS.index("ID")].removeprefix("Kota ")
        pt = names[LANGS.index("PT")]
        if pt in BRAZIL:
            names[LANGS.index("PT")] = BRAZIL[pt]
            names.append(pt)
        while len(names) > 1 and names[-1] == names[0]:
            names.pop()
        rows.append([round(p["LATITUDE"], 2), round(p["LONGITUDE"], 2), "" if disputed(p) else p["ISO_A2"], *names])
    return rows


OUT.mkdir(parents=True, exist_ok=True)
world = {"land": rings("land", 0.0003), "lakes": rings("lakes", 0.02, lambda p: p["scalerank"] <= 5), "borders": borders()}
for name, data in {"world": world, "cities": cities()}.items():
    path = OUT / f"{name}.json"
    path.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False))
    print(path.name, path.stat().st_size // 1024, "KB")
print({k: (len(v), sum(map(len, v)) // 2) for k, v in world.items()})
