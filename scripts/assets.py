"""Package and restore immutable, checksum-pinned datasets (Python standard library)."""

import hashlib
import json
import shutil
import subprocess
import sys
import urllib.request
import zipfile
from datetime import datetime, timezone
from pathlib import Path

out = Path("public/data")
manifest = Path("data/manifest.json")
cache = Path(".cache")
metrics = ["pop", "gdp", "per"]
parts = {"atlas": ["admin", "cn", "history", "water", "terrain"], "wdi": metrics}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def files(key):
    if key == "water":
        return [out / "cities.json", out / "water.pmtiles"]
    if key in ["admin", "history", "terrain"]:
        return sorted(p for p in (out / key).rglob("*") if p.is_file())
    return [out / (key + ".json")]


def valid(key, row):
    paths = files(key)
    return (
        len(paths) == row["files"]
        and all(p.exists() for p in paths)
        and sha(b"".join(hashlib.sha256(p.read_bytes()).digest() for p in paths))
        == row["hash"]
    )


def restore(force=False):
    info = json.loads(manifest.read_text())
    out.mkdir(exist_ok=True, parents=True)
    cache.mkdir(exist_ok=True)
    for part, asset in info["assets"].items():

        def ok():
            return all(valid(k, info["catalog"][k]) for k in parts[part])

        if not force and ok():
            continue
        path = cache / (asset["tag"] + ".zip")
        if force or not path.exists() or sha(path.read_bytes()) != asset["sha256"]:
            url = (
                "https://github.com/aofly/SeeWorld/releases/download/"
                + asset["tag"]
                + "/"
                + path.name
            )
            with urllib.request.urlopen(url, timeout=120) as response:
                payload = response.read()
            if sha(payload) != asset["sha256"]:
                raise ValueError("Invalid asset checksum: " + part)
            path.write_bytes(payload)
        with zipfile.ZipFile(path) as z:
            for key in parts[part]:
                if (out / key).is_dir():
                    shutil.rmtree(out / key)
            z.extractall(out)
        if not ok():
            raise ValueError("Unpacked files differ: " + part)
    (out / "catalog.json").write_text(json.dumps(info["catalog"], ensure_ascii=False))


def run(*args):
    return subprocess.check_output(args, text=True).strip()


def package(publish=False):
    catalog = json.loads((out / "catalog.json").read_text())
    assets = json.loads(manifest.read_text())["assets"] if manifest.exists() else {}
    for part, keys in parts.items():
        for k in keys:
            if not valid(k, catalog[k]):
                raise ValueError("Data validation failed: " + k)
        tag = part + "-" + sha("".join(catalog[k]["hash"] for k in keys).encode())[:12]
        if assets.get(part, {}).get("tag") == tag:
            continue
        path = cache / (tag + ".zip")
        with zipfile.ZipFile(path, "w") as z:
            for key in keys:
                for p in files(key):
                    meta = zipfile.ZipInfo(str(p.relative_to(out)))
                    z.writestr(
                        meta,
                        p.read_bytes(),
                        compress_type=zipfile.ZIP_DEFLATED,
                        compresslevel=7,
                    )
        print(tag, path.stat().st_size, flush=True)
        if not publish:
            continue
        notes = (
            "观世 · SeeWorld 数据包。地理数据及统计的来源、授权和局限见仓库 DATA.md。\n\nSHA-256: "
            + sha(path.read_bytes())
        )
        if subprocess.run(
            ["gh", "release", "view", tag], capture_output=True
        ).returncode:
            run(
                "gh",
                "release",
                "create",
                tag,
                str(path),
                "--title",
                "SeeWorld · " + tag,
                "--target",
                run("git", "rev-parse", "HEAD"),
                "--notes",
                notes,
                "--latest=false",
            )
        info = json.loads(
            run("gh", "release", "view", tag, "--json", "publishedAt,assets")
        )
        asset = next(a for a in info["assets"] if a["name"] == path.name)
        if asset["size"] != path.stat().st_size or (
            asset.get("digest")
            and asset["digest"] != "sha256:" + sha(path.read_bytes())
        ):
            raise ValueError(tag)
        assets[part] = {"tag": tag, "sha256": sha(path.read_bytes())}
        for k in keys:
            catalog[k]["published"] = info["publishedAt"]
    if publish:
        (out / "catalog.json").write_text(json.dumps(catalog, ensure_ascii=False))
        manifest.write_text(
            json.dumps(
                {"assets": assets, "catalog": catalog}, ensure_ascii=False, indent=2
            )
            + "\n"
        )


def update():
    import build

    restore()
    (cache / "failed.txt").unlink(missing_ok=True)
    failed = []
    catalog = out / "catalog.json"
    for k in metrics:
        path = out / (k + ".json")
        data, previous = path.read_bytes(), catalog.read_bytes()
        try:
            build.bank(k, refresh=True)
            if not valid(k, json.loads(catalog.read_text())[k]):
                raise ValueError(k)
        except Exception as e:
            failed.append(k)
            print("::warning::保留之前版本", k, str(e))
            path.write_bytes(data)
            catalog.write_bytes(previous)
    rows = json.loads(catalog.read_text())
    t = datetime.now(timezone.utc)
    next_check = datetime(
        t.year + t.month // 12, t.month % 12 + 1, 1, 4, 17, tzinfo=timezone.utc
    ).isoformat()
    for k in metrics:
        rows[k]["next"] = next_check
    catalog.write_text(json.dumps(rows, ensure_ascii=False))
    if failed:
        (cache / "failed.txt").write_text(",".join(failed))


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd in ("restore", "verify"):
        restore(cmd == "verify")
    elif cmd in ("pack", "publish"):
        package(cmd == "publish")
    elif cmd == "update":
        update()
    else:
        raise ValueError(cmd)
