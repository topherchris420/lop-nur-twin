"""Program tests run with the institutional journal's existing CI suite."""
from pathlib import Path
import sys
import tempfile
import unittest

from memory import Journal, Principal, digest, event
from studio import StudioHistory
from test_studio import summary

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "programs"))
from program import Program, propose

OWNER = Principal("james", "researcher")
REVIEWER = Principal("evaluator", "reviewer")
GUEST = Principal("composer", "researcher")


def plan(**changes):
    return {"schema": "rain-program/v1", "track": "exploratory",
            "question": "Does an ending reveal its preparation?",
            "milestones": ["Document a control", "Find a counterexample"],
            "hours": 6, "memory": None, **changes}


def checkpoint(program, **changes):
    status = program.inspect(OWNER)
    return {"schema": "rain-program-checkpoint/v1", "previous": status["previous"],
            "decision": status["decision"], "round": digest("round one"),
            "hours": 2, "result": "met", "note": "A reset erased the effect.", **changes}


def invitation(**changes):
    return {"schema": "rain-residency/v1", "assignee": GUEST.name,
            "discipline": "Composition", "question": "Which tone would you vary?", **changes}


def response(brief, **changes):
    return {"schema": "rain-resident-return/v1", "invitation": brief["invitation"],
            "response": "Change the probe, then compare displacements.",
            "credit": "Guest composer", "artifact": digest("sketch"), **changes}


class ProgramTests(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.path = Path(tmp.name) / "journal.sqlite"
        self.journal = Journal(self.path)
        self.key = propose(self.journal, OWNER, plan())
        self.program = Program(self.journal, self.key)

    def approve(self):
        return self.program.review(REVIEWER, "approve", "a" * 32)["decision"]

    def test_separate_review_and_cross_visit_progress(self):
        self.assertEqual(self.key, propose(self.journal, OWNER, plan()))
        self.assertEqual(self.program.inspect(OWNER)["status"], "pending")
        with self.assertRaises(ValueError):
            self.program.submit(OWNER, "checkpoint", checkpoint(self.program))
        with self.assertRaises(PermissionError):
            self.program.review(OWNER, "approve", "c" * 32)
        self.approve()
        first = checkpoint(self.program)
        with self.assertRaises(ValueError):
            self.program.submit(GUEST, "checkpoint", first)
        key = self.program.submit(OWNER, "checkpoint", first)["record"]
        reopened = Program(Journal(self.path), self.key, key)
        self.assertEqual(reopened.inspect(OWNER)["next_milestone"], "Find a counterexample")
        self.assertEqual(reopened.inspect(OWNER)["remaining_hours"], 4)
        for bad in (first, checkpoint(reopened), checkpoint(reopened, round=digest(2), hours=5),
                    checkpoint(reopened, round=digest(2), hours=True),
                    checkpoint(reopened, round=digest(2), run_experiment=True)):
            with self.assertRaises(ValueError):
                reopened.submit(OWNER, "checkpoint", bad)
        reopened.submit(OWNER, "checkpoint", checkpoint(reopened, round=digest("two")))
        self.assertEqual(self.program.inspect(OWNER)["status"], "complete")
        with self.assertRaises(ValueError):
            self.program.submit(OWNER, "invite", invitation())

    def test_decline_and_credit_in_separate_residencies(self):
        self.approve()
        brief = self.program.submit(OWNER, "invite", invitation())
        self.assertEqual(set(brief), {"schema", "program", "invitation", "discipline",
                                      "question", "authorizes_execution"})
        self.assertFalse(brief["authorizes_execution"])
        with self.assertRaises(PermissionError):
            self.program.inspect(GUEST)
        with self.assertRaises(ValueError):
            self.program.submit(OWNER, "contribute", response(brief))
        with self.assertRaises(ValueError):
            self.program.submit(GUEST, "contribute", response(brief, response=None))
        self.program.submit(GUEST, "contribute", response(brief))
        with self.assertRaises(ValueError):
            self.program.submit(GUEST, "contribute", response(brief, credit="Changed"))
        other = self.program.submit(OWNER, "invite", invitation(question="Can you also draw the ending?"))
        self.program.submit(GUEST, "contribute", response(other, response=None, credit=None, artifact=None))
        state = Program(Journal(self.path), self.key).inspect(REVIEWER)
        self.assertEqual(state["residency"][0]["reply"]["credit"], "Guest composer")
        self.assertIsNone(state["residency"][1]["reply"]["response"])
        self.assertFalse(any(item["open"] for item in state["residency"]))

    def test_revocation_closes_old_invitations_and_checkpoints(self):
        self.approve()
        early = checkpoint(self.program)
        brief = self.program.submit(OWNER, "invite", invitation())
        self.program.review(REVIEWER, "revoke", "b" * 32)
        self.assertFalse(self.program.inspect(OWNER)["residency"][0]["open"])
        with self.assertRaises(ValueError):
            self.program.submit(OWNER, "checkpoint", early)
        self.program.review(REVIEWER, "approve", "c" * 32)
        with self.assertRaises(ValueError):
            self.program.submit(GUEST, "contribute", response(brief))
        with self.assertRaises(ValueError):
            self.program.submit(OWNER, "checkpoint", early)
        self.program.submit(OWNER, "checkpoint", checkpoint(self.program, result="blocked", hours=6))
        self.assertEqual(self.program.inspect(OWNER)["status"], "exhausted")

    def test_withdrawn_memory_cannot_guide_later_work(self):
        studio = StudioHistory(self.journal)
        key = studio.propose(OWNER, summary())
        decision = studio.review(REVIEWER, key, "approve", "b" * 32)
        charter = plan(track="focused", memory={"proposal": key, "decision": decision})
        p = Program(self.journal, propose(self.journal, OWNER, charter))
        p.review(REVIEWER, "approve", "c" * 32)
        self.assertIn("conflicting", p.inspect(OWNER)["reviewed_context"])
        studio.review(REVIEWER, key, "revoke", "d" * 32)
        self.assertIsNone(p.inspect(OWNER)["reviewed_context"])
        self.assertEqual(p.inspect(OWNER)["status"], "memory-withdrawn")
        studio.review(REVIEWER, key, "approve", "e" * 32)
        with self.assertRaises(PermissionError):
            p.submit(OWNER, "invite", invitation())
        fresh = studio.export(OWNER, key)
        charter["memory"]["decision"] = fresh["decision"]
        self.assertNotEqual(p.key, propose(self.journal, OWNER, charter))

    def test_invalid_plans_and_checkpoint_forks_fail_closed(self):
        for invalid in (plan(milestones=[]), plan(milestones=["a", "a"]), plan(hours=False),
                        plan(hours=-1), plan(track="authorized"), plan(secret="hidden")):
            with self.assertRaises(ValueError):
                propose(self.journal, OWNER, invalid)
        decision = self.approve()
        self.program.submit(OWNER, "checkpoint", checkpoint(self.program))
        stale = checkpoint(self.program, previous=self.key, round=digest("fork"))
        self.journal.append(OWNER, event("protocol", self.program.subject, stale["note"],
                                         [self.key, decision], **stale))
        with self.assertRaises(ValueError):
            self.program.inspect(OWNER)


if __name__ == "__main__":
    unittest.main()
