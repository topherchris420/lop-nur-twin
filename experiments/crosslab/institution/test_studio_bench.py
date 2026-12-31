"""Exercise the bench suite in journal CI and check the redacted handoff."""
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

from memory import Journal, digest
from studio import StudioHistory
from test_studio import AUTHOR, REVIEWER, READER, summary

BENCH = Path(__file__).resolve().parents[1] / "bench"
sys.path.insert(0, str(BENCH))
import test_bench


def load_tests(loader, tests, pattern):
    tests.addTests(loader.loadTestsFromModule(test_bench))
    return tests


class BenchHandoffTests(unittest.TestCase):
    def test_source_digest_only_pending_review(self):
        source = json.loads((BENCH / "synthetic-summary.json").read_bytes())
        checksum = source.pop("digest")
        self.assertEqual(digest(source), checksum)
        packet = summary(round=source["round_digest"], sources=[checksum],
                         outcome="unreplicated", finding="Synthetic calibration example only.",
                         dissent="The fixture has no physical observations.")
        with TemporaryDirectory() as folder:
            journal = Journal(Path(folder) / "journal.sqlite")
            studio = StudioHistory(journal)
            proposal = studio.propose(AUTHOR, packet)
            self.assertEqual(studio.inspect(REVIEWER, proposal)["summary"], packet)
            with self.assertRaises(PermissionError):
                studio.export(READER, proposal)
            stored = json.dumps(journal.snapshot())
            for private in ("source_id", "stats", source["csv_digest"], source["plan_digest"]):
                self.assertNotIn(private, stored)
