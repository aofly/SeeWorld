"""Exercise refresh failure isolation on a private copy of the released data."""

import io
import json
import os
import shutil
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import assets
import build


class Updates(unittest.TestCase):
    def test_failure_isolation(self):
        root = Path.cwd()
        self.addCleanup(os.chdir, root)
        with tempfile.TemporaryDirectory(dir=".cache") as tmp:
            temp = Path(tmp).resolve()
            shutil.copytree("public/data", temp / "public/data")
            shutil.copytree("data", temp / "data")
            os.chdir(temp)
            before = json.loads(assets.manifest.read_text())["catalog"]

            def refresh(key, refresh):
                self.assertTrue(refresh)
                p = assets.out / (key + ".json")
                if key == "gdp":
                    p.write_bytes(b"")
                    raise OSError("interrupted download")
                r = before[key]
                build.record(
                    key,
                    r["name"],
                    r["source"],
                    r["url"],
                    r["kind"],
                    r["period"],
                    r["coverage"],
                    r["limit"],
                    [p],
                    build.now(),
                    r["updated"],
                )

            with patch.object(build, "bank", side_effect=refresh) as bank:
                with patch("sys.stdout", new_callable=io.StringIO) as output:
                    assets.update()
                    self.assertIn("interrupted download", output.getvalue())
                self.assertEqual(bank.call_count, 3)
            self.assertEqual(Path(".cache/failed.txt").read_text(), "gdp")
            after = build.load(build.catalog)
            for k in assets.metrics:
                self.assertTrue(assets.valid(k, before[k]))
                for field in ["processed", "published", "hash", "acquired", "log"]:
                    self.assertEqual(before[k][field], after[k][field])
            self.assertEqual(before["gdp"]["checked"], after["gdp"]["checked"])
            self.assertNotEqual(before["per"]["checked"], after["per"]["checked"])
            os.chdir(root)


if __name__ == "__main__":
    unittest.main()
