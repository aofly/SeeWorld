"""Build independent, validated static atlas layers. Run at repository root."""

import csv
import hashlib
import io
import json
import sqlite3
import subprocess
import sys
import zipfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

import requests
import shapefile
import shapely as geo

cache = Path(".cache")
out = Path("public/data")
catalog = out / "catalog.json"
cache.mkdir(exist_ok=True)
out.mkdir(exist_ok=True, parents=True)


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def sha(data):
    return hashlib.sha256(data).hexdigest()


def dump(path, value):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(
        json.dumps(value, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    )


def load(path):
    return json.loads(path.read_text())


def fetch(name, url, expected=None, refresh=False):
    path = cache / name
    if not path.exists() or refresh:
        res = requests.get(url, timeout=100)
        res.raise_for_status()
        if expected and sha(res.content) != expected:
            raise ValueError(name + " hash")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(res.content)
    if expected and sha(path.read_bytes()) != expected:
        raise ValueError(name + " hash")
    return path


def timestamp(path):
    return datetime.fromtimestamp(path.stat().st_mtime, timezone.utc).isoformat(
        timespec="seconds"
    )


def record(
    key, name, source, url, kind, period, coverage, limit, files, acquired, updated=None
):
    rows = load(catalog) if catalog.exists() else {}
    paths = sorted(files)
    assert paths and all(0 < p.stat().st_size < 25_000_000 for p in paths)
    digest = sha(b"".join(hashlib.sha256(p.read_bytes()).digest() for p in paths))
    old = rows.get(key, {})
    if old.get("hash") == digest:
        rows[key]["checked"] = now()
        rows[key]["updated"] = updated
    else:
        rows[key] = dict(
            name=name,
            source=source,
            url=url,
            kind=kind,
            period=period,
            coverage=coverage,
            limit=limit,
            size=sum(p.stat().st_size for p in paths),
            files=len(paths),
            hash=digest,
            acquired=acquired,
            processed=now(),
            updated=updated,
            checked=now(),
            published=None,
            log=old.get("log", [])[:11],
        )
        rows[key]["log"].insert(
            0, dict(time=now(), hash=digest[:10], coverage=coverage)
        )
    dump(catalog, rows)
    print(key, coverage, flush=True)


def feature(g, **props):
    return dict(
        type="Feature", geometry=json.loads(geo.to_geojson(g)), properties=props
    )


def fc(features):
    return dict(type="FeatureCollection", features=features)


def simplify(g, t):
    smooth = geo.simplify(g, t, preserve_topology=False)
    if smooth.is_empty or smooth.geom_type not in ("Polygon", "MultiPolygon"):
        smooth = g.simplify(t)
    return geo.set_precision(smooth, 0.0001, mode="pointwise")


def label(g):
    part = max(geo.get_parts(g), key=lambda p: p.area)
    p = (
        geo.maximum_inscribed_circle(part.simplify(0.01), tolerance=0.01).coords[0]
        if part.area > 0.05
        else part.representative_point().coords[0]
    )
    return [round(v, 4) for v in p]


def admin():
    fn = "cnmaps_data-1.1.2-py3-none-any.whl"
    wheel = fetch(
        fn,
        "https://files.pythonhosted.org/packages/py3/c/cnmaps-data/" + fn,
        "db9f0f6b80ea81819d1c65fbc038753845925a375fe9986dbe626236f7d0d273",
    )
    base = cache / "cndata/cnmaps_data/data"
    if not base.exists():
        zipfile.ZipFile(wheel).extractall(cache / "cndata")
    db = sqlite3.connect(base / "index/administrative.db")
    index = {}
    groups = defaultdict(list)
    parents = {}
    for level, kind, tol in [
        ("国", "国家和地区", 0.049),
        ("省", "省级", 0.019),
        ("市", "地级", 0.006),
        ("区县", "县级", 0.0018),
    ]:
        rows = db.execute(
            'select country,iso3,province,city,district,path from administrative where level=? and kind="陆地" order by path',
            [level],
        )
        for country, iso, province, city, county, path in rows:
            code = iso if not province else Path(path).stem
            if level == "市" and province == city:
                continue
            if code in index:
                continue
            parent = parents.get(
                (province, city), parents.get(province, "CHN" if province else "")
            )
            if level == "市":
                parents[(province, city)] = code
                if code[-2:] != "00":
                    continue
            if code == parent:
                parent = parents[province]
            if level == "省":
                parents[province] = code
            g = geo.from_geojson((base / "datasets" / path).read_bytes())
            if not g.is_valid:
                g = g.buffer(0)
            name = county or city or province or country
            if code == "CHN":
                name = "中国"
            p = label(g)
            main = max(geo.get_parts(g), key=lambda a: a.area)
            bounds = (
                main.bounds
                if (g.bounds[2] - g.bounds[0])
                > max(15, 2 * (main.bounds[2] - main.bounds[0]))
                and not province
                else g.bounds
            )
            if code == "460000":
                bounds = main.bounds
            entry = dict(
                id=code,
                name=name,
                parent=parent,
                kind=kind,
                point=p,
                bounds=list(map(lambda x: round(x, 5), bounds)),
            )
            index[code] = entry
            groups[parent or "world"].append(feature(simplify(g, tol), id=code))
    assert all(not e["parent"] or e["parent"] in index for e in index.values())
    count = Counter(i["kind"] for i in index.values())
    assert count["省级"] == 34 and count["县级"] >= 2800 and count["国家和地区"] >= 240
    for key, features in groups.items():
        dump(out / f"admin/{key}.json", fc(features))
    sea = load(base / "datasets/administrative/amap/maritime/100000.geojson")
    dump(out / "admin/sea.json", sea)
    dump(out / "admin/index.json", index)
    record(
        "admin",
        "中国区划与世界边界",
        "cnmaps-data 1.1.2",
        "https://github.com/cnmetlab/cnmaps-data",
        "社区整理",
        "实际日期未知",
        " · ".join(f"{v} 个{k}" for k, v in count.items()),
        "高德来源中国区划与世界银行国界衔接。世界记录含争议区，地级按展示层级计，直辖市直接列区县，台湾仅省级。经纬度按包内原值，坐标转换细节未核实。标签为面内计算点。简化边界仅供学习，非标准地图。",
        (out / "admin").glob("*"),
        timestamp(wheel),
    )


def yearbook():
    url = "https://www.stats.gov.cn/sj/ndsj/2025/"
    files = [
        fetch(f + ".jpg", url + "html/C" + f + ".jpg", digest)
        for f, digest in [
            (
                "02-05",
                "6afd253cf5acbab9205abb9cbdcd6aae2cff977420a94f9d338f83b7f50bf32c",
            ),
            (
                "03-09",
                "9576529a881b83beac4718594f3a26d2e1949947a65c7e375b4a5f1c6a69688e",
            ),
        ]
    ]
    rows = {}
    for r in csv.DictReader(open("data/yearbook-2025.csv")):
        rows[r["code"] + "0000"] = dict(
            seat=r["seat"],
            pop={str(y): int(r[str(y)]) for y in range(2015, 2025)},
            gdp={"2024": float(r["gdp2024"])},
            per={"2024": int(r["per2024"])},
        )
    assert len(rows) == 31 and set(rows) <= set(load(out / "admin/index.json"))
    for r in rows.values():
        estimate = (
            r["gdp"]["2024"] * 10000 / ((r["pop"]["2023"] + r["pop"]["2024"]) / 2)
        )
        assert abs(estimate / r["per"]["2024"] - 1) < 0.01
    dump(out / "cn.json", rows)
    record(
        "cn",
        "分地区人口与经济",
        "国家统计局 · 中国统计年鉴 2025",
        url,
        "官方统计",
        "人口 2015–2024 · 经济 2024",
        f"{len(rows)} 个省级地区 · {len(rows) * 12} 个观测值",
        "人工摘录表 2-5、3-9。人口为年末数，不含现役军人。地区生产总值按当年价格，初步核算。港澳台无同表数据。驻地为编辑补充。",
        [out / "cn.json"],
        max(map(timestamp, files)),
    )


def bank(key, refresh=False):
    indicator, title = {
        "pop": ("SP.POP.TOTL", "世界人口"),
        "gdp": ("NY.GDP.MKTP.CD", "世界 GDP"),
        "per": ("NY.GDP.PCAP.CD", "世界人均 GDP"),
    }[key]
    file = fetch(
        "wb" if key == "pop" else key,
        "https://api.worldbank.org/v2/en/indicator/"
        + indicator
        + "?downloadformat=csv",
        refresh=refresh,
    )
    z = zipfile.ZipFile(file)
    rows = list(
        csv.reader(
            io.StringIO(
                z.read(next(f for f in z.namelist() if f.startswith("API_"))).decode(
                    "utf-8-sig"
                )
            )
        )
    )
    ids = {i for i, e in load(out / "admin/index.json").items() if not e["parent"]}
    series = {}
    for row in rows[5:]:
        if not row or row[1] not in ids:
            continue
        assert row[3] == indicator
        values = {
            y: float(v)
            for y, v in zip(rows[4][4:], row[4:])
            if v and y.isdigit() and int(y) >= 1990
        }
        if values:
            series[row[1]] = values
    years = set().union(*(s.keys() for s in series.values()))
    path = out / (key + ".json")
    n = sum(map(len, series.values()))
    assert len(series) > 175 and n > 4500 and "CHN" in series and max(years) >= "2024"
    assert all(v > 0 for values in series.values() for v in values.values())
    assert sum("2024" in r for r in series.values()) >= 170
    if path.exists():
        old = load(path)
        assert n >= 0.98 * sum(map(len, old.values())) and set(old) <= set(series)
    dump(path, series)
    record(
        key,
        title,
        "世界银行 · WDI",
        "https://data.worldbank.org/indicator/" + indicator,
        "国际统计",
        min(years) + "–" + max(years),
        f"{len(series)} 个经济体 · {n} 个观测值",
        (
            "年中人口估计，按常住人口口径。"
            if key == "pop"
            else "现价美元，受汇率、通胀和统计修订影响。"
        )
        + "仅纳入可匹配世界边界的经济体。年份覆盖不齐，缺失不补零。CC BY 4.0。",
        [path],
        timestamp(file),
        rows[2][1],
    )


def natural():
    import gzip

    import mapbox_vector_tile as mvt
    from pmtiles.tile import Compression, TileType, zxy_to_tileid
    from pmtiles.writer import Writer
    from pyproj import Transformer
    from shapely.ops import transform

    project = Transformer.from_crs(4326, 3857, always_xy=True).transform
    geoms = []
    props = []
    files = []
    seats = {e["seat"] for e in load(out / "cn.json").values()} | {
        "台北",
        "香港",
        "澳门",
        "深圳",
    }
    locations = []
    for k, layer in [
        ("rivers", "physical/ne_10m_rivers_lake_centerlines"),
        ("lakes", "physical/ne_10m_lakes"),
        ("places", "cultural/ne_10m_populated_places"),
    ]:
        path = fetch(k, "https://naturalearth.s3.amazonaws.com/10m_" + layer + ".zip")
        files.append(path)
        z = zipfile.ZipFile(path)
        reader = shapefile.Reader(
            **{
                i.split(".")[-1]: io.BytesIO(z.read(i))
                for i in z.namelist()
                if i.endswith(("shp", "dbf", "shx"))
            }
        )
        for rec in reader.iterShapeRecords():
            a = rec.record.as_dict()
            if k == "places":
                n = a["NAME_ZH"]
                if n and (
                    (n in seats and a["ADM0_A3"] in ["CHN", "TWN", "HKG", "MAC"])
                    or a["FEATURECLA"] == "Admin-0 capital"
                ):
                    locations.append([n, rec.shape.points[0], a["ADM0_A3"]])
                continue
            if not rec.shape.points or a["scalerank"] > 8:
                continue
            g = geo.geometry.shape(rec.shape.__geo_interface__)
            if not g.is_valid:
                g = g.buffer(0)
            if g.is_empty:
                continue
            geoms.append(transform(project, g))
            props.append(
                dict(rank=a["scalerank"], kind=k, name=a["name_zh"] or a["name"])
            )
    tree = geo.STRtree(geoms)
    half = 20037508.342789244
    assert len(geoms) > 1000
    with (out / "water.pmtiles").open("wb") as f:
        writer = Writer(f)
        for z in range(7):
            width = half * 2 / (1 << z)
            for x in range(1 << z):
                for y in range(1 << z):
                    l = -half + x * width
                    t = half - y * width
                    bounds = (l, t - width, l + width, t)
                    box = geo.box(*bounds).buffer(width * 0.01)
                    features = []
                    for i in sorted(tree.query(box)):
                        if props[i]["rank"] > z + 2:
                            continue
                        clipped = (
                            geoms[i]
                            .intersection(box)
                            .simplify(width / 3500, preserve_topology=False)
                        )
                        if (
                            clipped.is_empty
                            or clipped.geom_type == "GeometryCollection"
                        ):
                            continue
                        features.append(dict(geometry=clipped, properties=props[i]))
                    if features:
                        data = mvt.encode(
                            dict(name="water", features=features),
                            default_options={"quantize_bounds": bounds},
                        )
                        writer.write_tile(
                            zxy_to_tileid(z, x, y), gzip.compress(data, mtime=0)
                        )
        writer.finalize(
            dict(tile_compression=Compression.GZIP, tile_type=TileType.MVT),
            dict(vector_layers=[dict(id="water", fields={})]),
        )
    dump(out / "cities.json", locations)
    record(
        "water",
        "河流、湖泊与城市点位",
        "Natural Earth 1:10m",
        "https://www.naturalearthdata.com/",
        "公开制图",
        "实际日期未知",
        f"{len(geoms)} 段河流或湖面 · {len(locations)} 个点位",
        "公共领域。按显示等级筛选，河流可能分段。部分中文名称为旧称，点位仅用于标注。",
        [out / "water.pmtiles", out / "cities.json"],
        max(map(timestamp, files)),
    )


def history():
    base = "https://raw.githubusercontent.com/DeanChensj/jiangshan-map/caa141d7db87c0c22d9e99191c0292a8595cb0cf/"
    files = []
    for key, digest in [
        (
            "js/atlas_snapshots.js",
            "868e622e6304647e562763045f544a864171f5f2dd646051749283baf1e87d6b",
        ),
        (
            "js/china_geo_data.js",
            "aa50363b6283aee1f91a56512d31a71b27c935de4520925c62bcb689839d43e6",
        ),
        (
            "js/i18n_dict.js",
            "8a91e10776e128286cd975b2b2ab7b3c309ea944b0f27ca4dba2be7905a8faea",
        ),
        (
            "js/map_data.js",
            "7e5350da93626b8b0af2a7cf62f941106409fddae484eb518c29a75a035d9893",
        ),
        (
            "scripts/export_geojson.cjs",
            "4aa35484db0dd14d8210f09c681e102b2ebd11e8efe42d4d64cd24c83b996120",
        ),
    ]:
        files.append(fetch(key, base + key.replace(".cjs", ".js"), digest))
    subprocess.run(["node", str(files[-1])], check=True)
    src = cache / "geojson"
    index = load(src / "index.json")
    assert index["prefecture_layer"].startswith("not exported")
    phases = []
    for d in index["dynasties"]:
        for p in d["phases"]:
            sheet = load(src / p["file"])
            assert all(
                f["properties"]["layer"] in ("region", "polity")
                for f in sheet["features"]
            )
            phases.append(
                dict(
                    dynasty=d["title"],
                    caption=sheet.get("caption") or p.get("overview") or d["title"],
                    note=sheet.get("note"),
                    **p,
                )
            )
            dump(out / "history" / p["file"], fc(sheet["features"]))
    dump(out / "history/index.json", phases)
    record(
        "history",
        "中国历史疆域",
        "江山时序 · DeanChensj",
        "https://github.com/DeanChensj/jiangshan-map",
        "历史重建",
        "前 403 年至 1948 年",
        f"{len(index['dynasties'])} 个时期 · {len(phases)} 幅分期图",
        "© 2026 DeanChensj · GPL-3.0。由 caa141d 版导出政权与一级区划，未使用受限府州数据。边界、称谓和分期存在不确定性。",
        (out / "history").rglob("*json"),
        max(map(timestamp, files)),
    )


def relief():
    import elevation

    subprocess.run([sys.executable, "scripts/elevation.py"], check=True)
    dest = out / "terrain"
    dest.mkdir(exist_ok=True)
    elevation.render(dest)
    record(
        "terrain",
        "分层设色与山体阴影",
        "AWS Terrain Tiles",
        "https://registry.opendata.aws/terrain-tiles/",
        "高程派生",
        "多期合成 · 年份未知",
        f"全球与东亚 · {len(list(dest.glob('*.webp')))} 张图块",
        "Mapzen，SRTM、GMTED2010、ETOPO1 等。地形采用相对明暗与分层插色，低于海平面的洼地可能呈蓝色，不用于精密测高。",
        dest.glob("*.webp"),
        max(map(timestamp, elevation.root.glob("*.png"))),
    )


if __name__ == "__main__":
    admin()
    yearbook()
    for key in ["pop", "gdp", "per"]:
        bank(key)
    history()
    natural()
    relief()
