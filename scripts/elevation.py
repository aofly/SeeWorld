import time
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path

import requests
from PIL import Image

root = Path(".cache/dem")
root.mkdir(parents=True, exist_ok=True)


def download(t):
    z, x, y = t
    path = root / f"{z}-{x}-{y}.png"
    if path.exists():
        return
    url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
    for i in range(3):
        try:
            r = requests.get(url, timeout=25)
            r.raise_for_status()
            assert Image.open(BytesIO(r.content)).size == (256, 256)
            path.write_bytes(r.content)
            return
        except Exception as e:
            if i == 2:
                print(t, e, flush=True)
            time.sleep(i + 1)


if __name__ == "__main__":
    with ThreadPoolExecutor(10) as pool:
        for z, xs, ys in [
            (4, range(16), range(16)),
            (7, range(88, 116), range(40, 60)),
        ]:
            list(pool.map(download, [(z, x, y) for x in xs for y in ys]))


def render(out):
    import numpy as np
    from scipy.ndimage import gaussian_filter

    # Web Mercator. Render a whole sheet before splitting to avoid seams.
    for z, x0, y0, w, h in [(4, 0, 0, 16, 16), (7, 88, 40, 28, 20)]:
        dem = np.zeros((256 * h, 256 * w), dtype=np.float32)
        for x in range(w):
            for y in range(h):
                a = np.asarray(
                    Image.open(root / f"{z}-{x0 + x}-{y0 + y}.png").convert("RGB"),
                    dtype="f",
                )
                dem[y * 256 : y * 256 + 256, x * 256 : x * 256 + 256] = (
                    a[:, :, 0] * 256 + a[:, :, 1] + a[:, :, 2] / 256 - 32768
                )
        sea = dem < 0
        palette = [
            (-10000, "72a9d0"),
            (-5000, "8bbde1"),
            (-2000, "9ecded"),
            (-500, "afd9ef"),
            (-80, "bee4f2"),
            (-1, "c2e7f4"),
            (0, "a7d19b"),
            (100, "b5dca4"),
            (350, "cce2a4"),
            (620, "e2e4aa"),
            (1000, "f3e4af"),
            (1600, "f2d49f"),
            (2400, "e6b88a"),
            (3500, "d59e79"),
            (4500, "d5ae96"),
            (5300, "e8d6c6"),
            (6100, "fffdfa"),
        ]
        stops, colors = zip(*palette)
        colors = np.array([list(bytes.fromhex(c)) for c in colors])
        shade = np.zeros_like(dem)
        for radius, power in [(0.55, 43), (2, 28), (8, 16)]:
            a, b = np.gradient(gaussian_filter(dem, radius))
            shade += np.tanh((a + b) * radius / (390 if z == 7 else 680)) * power
        shade[sea] *= 0.13
        rgb = np.empty((*dem.shape, 3), dtype="uint8")
        for i in range(3):
            rgb[:, :, i] = np.clip(np.interp(dem, stops, colors[:, i]) + shade, 0, 255)
        img = Image.fromarray(rgb)
        if z == 7:
            img.resize((1400, 1000)).save(".cache/asia.jpg", quality=92)
        for level in [0, 1, 2, 3, 4] if z == 4 else [5]:
            step = 2 ** (z - level)
            px = 1024 if z == 7 else 256
            sheet = img.resize(
                (w // step * px, h // step * px), Image.Resampling.LANCZOS
            )
            for x in range(w // step):
                for y in range(h // step):
                    tile = sheet.crop((x * px, y * px, (x + 1) * px, (y + 1) * px))
                    tile.save(
                        out / f"{level}-{x + x0 // step}-{y + y0 // step}.webp",
                        quality=87,
                    )
