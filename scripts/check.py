"""Offline integrity, coverage and provenance checks for a restored build."""

import json

from assets import out, parts, valid


def load(p):
    return json.loads((out / p).read_text())


catalog = load("catalog.json")
assert set(catalog) == set(sum(parts.values(), []))
for key, row in catalog.items():
    assert valid(key, row), key
    assert row["source"] and row["url"].startswith("https://") and row["period"]
    assert row["log"][0]["hash"] == row["hash"][:10]
index = load("admin/index.json")
seen = set()
for path in (out / "admin").glob("*.json"):
    if path.stem in ("index", "sea"):
        continue
    for f in json.loads(path.read_text())["features"]:
        i = f["properties"]["id"]
        assert i not in seen, i
        assert path.stem == (index[i]["parent"] or "world"), i
        assert (
            f["geometry"]["type"] in ("MultiPolygon", "Polygon")
            and f["geometry"]["coordinates"]
        ), i
        seen.add(i)
assert seen == set(index)
for i, r in index.items():
    x, y = r["point"]
    assert -180 <= x <= 180 and -90 <= y <= 90
    path = set()
    while i:
        assert i not in path
        path.add(i)
        i = index[i]["parent"]
assert index["110101"]["parent"] == "110000" and index["510104"]["parent"] == "510100"
assert len(load("cn.json")) == 31
for key in parts["wdi"]:
    series = load(key + ".json")
    assert len(series) > 175 and set(series) <= seen
    assert all(v > 0 for values in series.values() for v in values.values())
    assert len([r for r in series.values() if "2024" in r]) >= 170
phases = load("history/index.json")
assert len(phases) >= 200
for p in phases:
    assert p["from"] <= p["to"] and p["from"] and p["to"]
    features = load("history/" + p["file"])["features"]
    assert features and all(
        f["properties"]["layer"] in ("region", "polity") for f in features
    )
assert len(list(out.rglob("*.webp"))) == 376
assert max(f.stat().st_size for f in out.rglob("*") if f.is_file()) < 25_000_000
print(
    len(index),
    "regions,",
    len(phases),
    "historical phases,",
    sum(r["files"] for r in catalog.values()),
    "verified files",
)
