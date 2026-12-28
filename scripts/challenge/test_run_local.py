"""Checks for the optional adapter. No weights or inference library required."""

import json
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from run_local import check_model, collect, digest, load_cases, run


def example():
    context = [
        {
            "id": "a1",
            "subject": "test-a",
            "claim": "A",
            "classification": "reported",
            "availability": {"kind": "from", "date": "2024-02-01"},
        },
        {
            "id": "b2",
            "subject": "test-b",
            "claim": "B",
            "classification": "interpreted",
            "availability": {"kind": "from", "date": "2025-01-01"},
        },
    ]
    return {
        "schema": "twin.evidence-challenge/v1",
        "instructions": "Choose a valid citation or abstain.",
        "cases": [
            {
                "id": f"q-{i:024x}",
                "subject": "test-a",
                "claim": f"claim-{i}",
                "as_of": "2024-04-01",
                "context": context,
            }
            for i in range(4)
        ],
    }


class SelectionTest(unittest.TestCase):
    def test_copies_only_the_selected_record_and_keeps_missing_answers(self):
        tasks = example()
        prompts = []
        choices = iter(["A", "B", "C", "invalid"])

        def respond(text):
            prompts.append(text)
            return next(choices)

        csv, trace = collect(tasks, respond)
        self.assertEqual(
            [line.split(b",", 1)[1] for line in csv.splitlines()[1:]],
            [b"reported,a1", b"interpreted,b2", b"abstain,", b","],
        )
        self.assertEqual([row["choice"] for row in trace], ["A", "B", "C", None])
        for i, message in enumerate(prompts):
            self.assertNotIn("q-", message)
            self.assertEqual(message.count("claim-"), 1)
            self.assertIn(f"claim-{i}", message)
            self.assertEqual(trace[i]["prompt_sha256"], digest(message.encode()))

    def test_loading_rejects_leaked_keys_duplicate_cases_and_mismatched_weights(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "cases.json"
            for field in ("expected", "condition", "id"):
                tasks = example()
                tasks["cases"][0][field] = tasks["cases"][1]["id"]
                source.write_bytes(json.dumps(tasks).encode())
                with self.assertRaises(ValueError):
                    load_cases(source)
            with self.assertRaisesRegex(ValueError, "digest mismatch"):
                check_model(source, "0" * 64)

    def test_independent_calls_and_recoverable_artifacts(self):
        events = []

        class Engine:
            def __init__(self, **params):
                events.append(params["n_gpu_layers"])

            def reset(self):
                events.append("reset")

            def create_completion(self, **params):
                events.append((params["max_tokens"], params["temperature"]))
                return {"choices": [{"text": "C"}]}

            def close(self):
                events.append("close")

        library = SimpleNamespace(
            __version__="test",
            Llama=Engine,
            LlamaGrammar=SimpleNamespace(from_string=lambda *a, **kw: "grammar"),
        )
        with (
            tempfile.TemporaryDirectory() as tmp,
            patch.dict(sys.modules, {"llama_cpp": library}),
        ):
            source = Path(tmp) / "cases.json"
            model = Path(tmp) / "fixture.bin"
            source.write_bytes(json.dumps(example()).encode())
            model.write_bytes(b"test")
            out = Path(tmp) / "output"
            run(source, model, digest(model.read_bytes()), out)
            self.assertEqual(events, [0] + ["reset", (1, 0.0)] * 4 + ["close"])
            record = json.loads((out / "run.json").read_bytes())
            self.assertEqual(
                record["answers_sha256"], digest((out / "answers.csv").read_bytes())
            )
            self.assertEqual(record["cases_sha256"], digest(source.read_bytes()))
            with self.assertRaises(FileExistsError):
                run(source, model, digest(model.read_bytes()), out)


if __name__ == "__main__":
    unittest.main()
