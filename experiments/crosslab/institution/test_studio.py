"""Operator-only bridge tests. Everything, including credentials, is temporary."""
from hashlib import sha256
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import tempfile
import unittest

from memory import Journal, Principal, canonical, digest, event
from studio import HANDOFF, StudioHistory, guidance, validate_handoff


AUTHOR = Principal("author", "researcher")
REVIEWER = Principal("moderator", "reviewer")
READER = Principal("visitor", "reader")


def summary(**updates):
    return {"schema": HANDOFF, "round": digest("closed round"), "question": "Can we distinguish tone order?",
            "sources": [digest("study"), digest("replication")], "finding": "The two runs disagreed.",
            "dissent": "Both patterns could reflect initial positions.",
            "outcome": "conflicting", "prior": None, **updates}


class StudioTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "journal.sqlite"
        self.journal = Journal(self.path)
        self.studio = StudioHistory(self.journal)

    def test_full_lifecycle_and_idempotent_retries_after_restart(self):
        packet = summary()
        proposal = self.studio.propose(AUTHOR, packet)
        self.assertEqual(self.studio.inspect(REVIEWER, proposal)["review"], "pending")
        with self.assertRaises(PermissionError):
            self.studio.export(READER, proposal)
        reopened = StudioHistory(Journal(self.path))
        self.assertEqual(proposal, reopened.propose(AUTHOR, packet))
        self.assertEqual(self.studio.inspect(REVIEWER, proposal)["summary"], packet)
        self.assertEqual(len(self.journal.snapshot()), 1)
        request = "1" * 32
        decision = reopened.review(REVIEWER, proposal, "approve", request)
        value = self.studio.export(READER, proposal)
        self.assertEqual(value, {
            "schema": "rain-studio-context/v1", "proposal": proposal, "decision": decision,
            "context": ("Reviewed context only. Reported result (conflicting). The two runs disagreed. "
                        "Dissent. Both patterns could reflect initial positions.")})
        self.studio.review(REVIEWER, proposal, "revoke", "2" * 32)
        self.assertEqual(decision, reopened.review(REVIEWER, proposal, "approve", request))
        self.assertEqual(proposal, reopened.propose(AUTHOR, packet))
        with self.assertRaises(PermissionError):
            reopened.export(AUTHOR, proposal)
        self.assertEqual([r["event"]["kind"] for r in self.journal.snapshot()],
                         ["guidance", "decision", "decision"])

    def test_ancestry_and_revocations_block_further_use(self):
        parent = self.studio.propose(AUTHOR, summary())
        packet = summary(round=digest("second round"), outcome="negative", prior=parent)
        with self.assertRaises(PermissionError):
            self.studio.propose(AUTHOR, packet)
        self.studio.review(REVIEWER, parent, "approve", "1" * 32)
        child = self.studio.propose(AUTHOR, packet)
        self.studio.review(REVIEWER, child, "approve", "2" * 32)
        self.assertIn("negative", self.studio.export(AUTHOR, child)["context"])
        self.assertEqual(self.journal.snapshot()[2]["event"]["refs"], [parent])
        self.studio.review(REVIEWER, parent, "revoke", "3" * 32)
        with self.assertRaises(PermissionError):
            self.studio.export(AUTHOR, child)
        with self.assertRaises(PermissionError):
            self.studio.review(REVIEWER, child, "approve", "4" * 32)
        with self.assertRaises(PermissionError):
            self.studio.propose(AUTHOR, summary(prior=child))
        self.studio.review(REVIEWER, child, "reject", "5" * 32)
        self.assertEqual(self.studio.inspect(REVIEWER, child)["review"], "reject")

    def test_permissions_and_wrong_checkpoint(self):
        with self.assertRaises(PermissionError):
            self.studio.propose(REVIEWER, summary())
        with self.assertRaises(ValueError):
            StudioHistory(self.journal, digest("untrusted")).propose(AUTHOR, summary())
        proposal = self.studio.propose(AUTHOR, summary())
        with self.assertRaises(PermissionError):
            self.studio.inspect(READER, proposal)
        for actor in (READER, AUTHOR, Principal(AUTHOR.name, "reviewer")):
            with self.assertRaises(PermissionError):
                self.studio.review(actor, proposal, "approve", "d" * 32)
        self.assertEqual(len(self.journal.snapshot()), 1)

    def test_reject_general_or_inconsistent_guidance_even_if_reviewed(self):
        item = summary()
        for index, packet in enumerate([
            event("guidance", "other", "External memo"),
            guidance(item, "other"),
            {**guidance(item, "studio." + item["round"]), "text": "Contradicts the report."},
            {**guidance(item, "studio." + item["round"]), "data": summary(prior=digest("missing"))},
        ]):
            raw = self.journal.append(AUTHOR, packet)
            self.journal.append(REVIEWER, event("decision", packet["subject"], "Approved.", [raw],
                                               disposition="approve", request_id=str(index) * 32))
            with self.assertRaises(ValueError):
                self.studio.export(AUTHOR, raw["hash"])

    def test_bounds_and_private_fields(self):
        for update in (
            {"sources": []}, {"sources": [digest("a")] * 2}, {"sources": list(map(digest, range(9)))},
            {"sources": [None]}, {"prior": "A" * 64}, {"private_notes": "do not store"},
            {"finding": "a\u202eb"}, {"question": "q" * 501}, {"outcome": "verified"},
            {"finding": "unredacted@example.test"}, {"dissent": "bearer token"},
            {"dissent": ""}, {"question": "a\nb"}, {"round": 1}, {"dissent": "🌿" * 201},
        ):
            with self.subTest(update=update), self.assertRaises(ValueError):
                validate_handoff(summary(**update))
        full = summary(question="🌿" * 250, finding="β" * 600, dissent="λ" * 400,
                       outcome="unreplicated")
        key = self.studio.propose(AUTHOR, full)
        self.studio.review(REVIEWER, key, "approve", "3" * 32)
        text = self.studio.export(READER, key)["context"]
        self.assertLessEqual(len(text.encode("utf-16-le")), 1120 * 2)
        self.assertIn(full["finding"], text)
        self.assertIn(full["dissent"], text)

    def test_cli_file_boundary_and_separate_credentials(self):
        policy = self.path.with_name("policy.json")
        tokens = {p: secrets.token_hex(32) for p in (READER, AUTHOR, REVIEWER)}
        policy.write_text(canonical({p.name: {"role": p.role, "token_sha256": sha256(t.encode()).hexdigest()}
                                     for p, t in tokens.items()}))
        policy.chmod(0o600)
        packet = self.path.with_name("handoff.json")

        def run(actor, *argv, denied=False):
            command = [sys.executable, "-B", str(Path(__file__).with_name("studio.py")),
                       str(self.path), str(policy), *argv]
            result = subprocess.run(command, text=True, capture_output=True,
                                    env={**os.environ, "RAIN_MEMORY_TOKEN": tokens[actor]})
            self.assertNotIn(tokens[actor], result.stdout + result.stderr)
            if denied:
                self.assertNotEqual(result.returncode, 0)
                self.assertFalse(result.stdout)
                self.assertNotIn("hidden", result.stderr)
                return
            self.assertEqual(result.returncode, 0, result.stderr)
            return json.loads(result.stdout)

        valid = canonical(summary())
        for bad in ('{"finding":"hidden",' + valid[1:], valid + " " * 12_000, "[]" * 30):
            packet.write_text(bad)
            run(AUTHOR, "import", packet, denied=True)
        packet.write_text(valid)
        key = run(AUTHOR, "import", packet)["proposal"]
        self.assertEqual(run(REVIEWER, "inspect", key)["summary"], summary())
        run(AUTHOR, "export", key, denied=True)
        approval = run(REVIEWER, "review", key, "approve", "--request-id", "4" * 32)
        self.assertEqual(run(READER, "export", key)["decision"], approval["decision"])


if __name__ == "__main__":
    unittest.main()
