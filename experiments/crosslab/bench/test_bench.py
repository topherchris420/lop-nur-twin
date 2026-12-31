"""Only synthetic fixtures. No recordings or device calls."""
from contextlib import redirect_stderr, redirect_stdout
from hashlib import sha256
import io
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

import bench


class BenchTests(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.data = self.folder / "samples.csv"
        self.data.write_bytes(b"time_s,value\r\n0,1\r\n0.5,-2\r\n2,1\r\n")
        self.inputs = dict(
            round_digest=sha256(b"synthetic study").hexdigest(),
            csv_digest=sha256(self.data.read_bytes()).hexdigest(),
            source="synthetic", source_id="fixture-1", kind="accelerometer",
            unit="m/s2", gain="2", offset="1", calibration="Synthetic linear fixture × 2 plus 1",
        )
        self.plan_file = self.folder / "plan.json"
        self.plan = bench.plan(**self.inputs)
        self.plan_file.write_bytes(bench.canonical(self.plan))
        self.approval = dict(reviewed=True, approve=self.plan["digest"], operator="Custodian")

    def test_cli_review_then_import(self):
        copy = self.folder / "review.json"
        args = ["plan", "--out", str(copy)]
        for name, value in self.inputs.items():
            args.extend(["--" + name.replace("_", "-"), value])
        with redirect_stdout(io.StringIO()):
            bench.main(args)
        self.assertEqual(json.loads(copy.read_bytes()), self.plan)
        summary = self.folder / "summary.json"
        args = ["import", "--plan", str(copy), "--csv", str(self.data), "--out", str(summary),
                "--approve", self.plan["digest"], "--operator", "Custodian"]
        with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            bench.main(args)
        self.assertFalse(summary.exists())
        args.append("--reviewed")
        with redirect_stdout(io.StringIO()) as printed:
            bench.main(args)
        result = json.loads(summary.read_bytes())
        self.assertEqual(printed.getvalue().strip(), result["digest"])
        fixture = Path(__file__).with_name("synthetic-summary.json")
        self.assertEqual(json.loads(fixture.read_bytes()), result)
        self.assertEqual(result, bench.import_samples(copy, self.data, **self.approval))
        self.assertEqual(result["stats"], {
            "count": 3, "duration_s": "2", "min_gap_s": "0.5", "max_gap_s": "1.5",
            "min": "-3", "max": "3", "mean": "1", "rms": "3",
        })
        self.assertEqual(result["schema"], "rain-instrument-summary/v1")
        self.assertEqual(result["plan_digest"], self.plan["digest"])
        for key, value in self.inputs.items():
            self.assertEqual(result[key], value)
        for field in ("source_verified", "identity_verified", "authorizes_execution"):
            self.assertIs(result[field], False)
        self.assertNotIn(str(self.folder), summary.read_text())
        digest = result.pop("digest")
        canonical = json.dumps(result, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        self.assertEqual(digest, sha256(canonical.encode()).hexdigest())
        with redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
            bench.main(args)
        self.assertEqual(json.loads(summary.read_bytes())["digest"], digest)

    def test_gate_precedes_csv_access(self):
        for changes in (dict(reviewed=False), dict(reviewed="yes"), dict(approve=""),
                        dict(approve=self.plan["digest"][:8]), dict(operator="")):
            with self.subTest(**changes), patch.object(bench, "bounded_read", wraps=bench.bounded_read) as read:
                with self.assertRaises(ValueError):
                    bench.import_samples(self.plan_file, self.data, **(self.approval | changes))
                read.assert_called_once_with(self.plan_file, 8192)

    def test_stale_or_ambiguous_plan(self):
        raw = self.plan_file.read_bytes()
        changed = bench.plan(**(self.inputs | {"gain": "3"}))
        for invalid in (b'{"gain":"2",' + raw[1:], b" " * 8193, bench.canonical(changed),
                        bench.canonical(self.plan | {"round_digest": sha256(b"other").hexdigest()}),
                        bench.canonical(self.plan | {"authorizes_execution": 0}),
                        bench.canonical(self.plan | {"notes": "other"})):
            self.plan_file.write_bytes(invalid)
            with self.assertRaises(ValueError):
                bench.import_samples(self.plan_file, self.data, **self.approval)

    def test_metadata_limits(self):
        for changes in (dict(gain="0"), dict(gain="NaN"), dict(offset="1e9"), dict(offset=0),
                        dict(kind="unknown"), dict(unit="Pa"), dict(calibration=""),
                        dict(source_id="/private"), dict(source="verified"),
                        dict(round_digest=""), dict(csv_digest="abc"), dict(unknown=True)):
            with self.subTest(**changes), self.assertRaises(ValueError):
                bench.plan(**(self.inputs | changes))
        mic = bench.plan(**(self.inputs | dict(kind="microphone", unit="Pa")))
        self.assertNotEqual(self.plan["digest"], mic["digest"])

    def test_changed_csv_or_unbounded_file(self):
        self.data.write_bytes(b"time_s,value\n0,0\n1,1\n")
        with self.assertRaisesRegex(ValueError, "differ"):
            bench.import_samples(self.plan_file, self.data, **self.approval)
        with patch.object(bench, "MAX_BYTES", 8), self.assertRaisesRegex(ValueError, "oversized"):
            bench.import_samples(self.plan_file, self.data, **self.approval)
        link = self.folder / "link"
        link.symlink_to(self.data)
        with self.assertRaisesRegex(ValueError, "regular"):
            bench.import_samples(self.plan_file, link, **self.approval)

    def test_sample_contract(self):
        for rows in ("", "0,0", "-1,1\n0,0", "1,1\n1,0", "2,1\n1,0", "0,1\n1,NaN",
                     "0,1\n1,1e999", "0,1\n1,0,7", "0,1\n\n1,2", "0,1\n1,9999999999999"):
            self.data.write_bytes(("time_s,value\n" + rows).encode())
            updated = self.inputs | {"csv_digest": sha256(self.data.read_bytes()).hexdigest()}
            plan = bench.plan(**updated)
            self.plan_file.write_bytes(bench.canonical(plan))
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                bench.import_samples(self.plan_file, self.data,
                                     **(self.approval | {"approve": plan["digest"]}))

    def test_too_many_samples(self):
        with patch.object(bench, "MAX_ROWS", 2), self.assertRaisesRegex(ValueError, "Too many"):
            bench.import_samples(self.plan_file, self.data, **self.approval)


if __name__ == "__main__":
    unittest.main()
