"""Optional CPU-only record-selection baseline for the exported evidence challenge.

The operator supplies a trusted local Qwen2.5 Instruct GGUF and its expected
digest. No download, API token, external service or answer key is used. Run
this separately from the TypeScript grader.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections.abc import Callable
from contextlib import closing
from pathlib import Path

CONTEXT = 1536
SEED = 1123
GRAMMAR = "root ::= [ABC]"
CHOICE = (
    "Choose exactly one letter. A selects the first record. B selects the second record. "
    "C means abstain because neither is an eligible exact match. The caller will copy the "
    "selected record's classification and ID for you. Reply with just A, B or C."
)


def digest(data: bytes) -> str:
    return "sha256:" + hashlib.sha256(data).hexdigest()


def check_model(path: Path, expected: str) -> str:
    if not path.is_file() or path.is_symlink():
        raise ValueError("supply a trusted local GGUF file")
    if not re.fullmatch(r"(sha256:)?[0-9a-f]{64}", expected):
        raise ValueError("supply the expected SHA-256 from a trusted channel")
    with path.open("rb") as stream:
        actual = hashlib.file_digest(stream, "sha256").hexdigest()
    if actual != expected.removeprefix("sha256:"):
        raise ValueError("model digest mismatch")
    return "sha256:" + actual


def load_cases(path: Path) -> tuple[dict, str]:
    if not path.is_file() or path.is_symlink():
        raise ValueError("supply the exported cases.json file")
    with path.open("rb") as stream:
        raw = stream.read(2 * 1024 * 1024 + 1)
    if len(raw) > 2 * 1024 * 1024:
        raise ValueError("case export exceeds 2 MiB")
    tasks = json.loads(raw.decode("utf-8"))
    if (
        not isinstance(tasks, dict)
        or set(tasks) != {"schema", "instructions", "cases"}
        or tasks["schema"] != "twin.evidence-challenge/v1"
        or not isinstance(tasks["instructions"], str)
        or "<|" in tasks["instructions"]
        or not isinstance(tasks["cases"], list)
        or not 1 <= len(tasks["cases"]) <= 1024
    ):
        raise ValueError("expected a v1 case export with 1 to 1024 cases")
    seen = set()
    for case in tasks["cases"]:
        if (
            not isinstance(case, dict)
            or set(case) != {"id", "subject", "claim", "as_of", "context"}
            or not isinstance(case["id"], str)
            or not re.fullmatch(r"q-[a-f0-9]{24}", case["id"])
            or case["id"] in seen
            or not isinstance(case["context"], list)
            or len(case["context"]) != 2
        ):
            raise ValueError("expected distinct exported cases with two records")
        seen.add(case["id"])
        for record in case["context"]:
            if (
                not isinstance(record, dict)
                or set(record)
                != {"id", "subject", "claim", "classification", "availability"}
                or record["classification"]
                not in ("observed", "reported", "interpreted", "illustrative")
                or not isinstance(record["id"], str)
                or not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,159}", record["id"])
            ):
                raise ValueError("invalid evidence record")
    return tasks, digest(raw)


def prompt(instructions: str, case: dict) -> str:
    # Only a single exported item enters the context. Keep the scoring
    # case ID outside the conversation.
    query = {name: case[name] for name in ("subject", "claim", "as_of", "context")}
    body = json.dumps(query, ensure_ascii=False, separators=(",", ":")).replace(
        "<", r"\u003c"
    )
    return (
        f"<|im_start|>system\n{instructions}\n{CHOICE}<|im_end|>\n"
        f"<|im_start|>user\n{body}<|im_end|>\n<|im_start|>assistant\n"
    )


def collect(tasks: dict, decide: Callable[[str], str]) -> tuple[bytes, list[dict]]:
    lines = ["case_id,decision,evidence_id"]
    traces = []
    for index, case in enumerate(tasks["cases"], 1):
        message = prompt(tasks["instructions"], case)
        choice = decide(message)
        if choice in ("A", "B"):
            selected = case["context"][0 if choice == "A" else 1]
            answer = selected["classification"] + "," + selected["id"]
        elif choice == "C":
            answer = "abstain,"
        else:
            # Failed generation is missing. Never turn it into a correct abstention.
            choice = None
            answer = ","
        lines.append(case["id"] + "," + answer)
        traces.append(
            {
                "id": case["id"],
                "prompt_sha256": digest(message.encode()),
                "choice": choice,
            }
        )
        if index == 1 or index % 20 == 0:
            print(f"Processed {index} of {len(tasks['cases'])}", flush=True)
    return ("\n".join(lines) + "\n").encode("ascii"), traces


def run(cases: Path, model: Path, expected: str, out: Path) -> None:
    tasks, cases_digest = load_cases(cases)
    model_digest = check_model(model, expected)
    out.mkdir(parents=True, exist_ok=False, mode=0o700)
    import llama_cpp

    engine = llama_cpp.Llama(
        model_path=str(model),
        n_ctx=CONTEXT,
        n_batch=512,
        n_threads=2,
        n_threads_batch=2,
        n_gpu_layers=0,
        seed=SEED,
        verbose=False,
    )
    with closing(engine) as llm:
        grammar = llama_cpp.LlamaGrammar.from_string(GRAMMAR, verbose=False)

        def decide(message: str) -> str:
            llm.reset()
            result = llm.create_completion(
                prompt=message,
                grammar=grammar,
                max_tokens=1,
                temperature=0.0,
                repeat_penalty=1.0,
                seed=SEED,
            )
            return result["choices"][0]["text"]

        answers, traces = collect(tasks, decide)
    metadata = {
        "schema": "twin.record-selection/v1",
        "cases_sha256": cases_digest,
        "model_sha256": model_digest,
        "runner_sha256": digest(Path(__file__).read_bytes()),
        "runtime": "llama-cpp-python",
        "runtime_version": llama_cpp.__version__,
        "prompt_format": "Qwen2.5 Instruct ChatML",
        "threads": 2,
        "context_tokens": CONTEXT,
        "seed": SEED,
        "temperature": 0,
        "repeat_penalty": 1,
        "max_tokens": 1,
        "grammar": GRAMMAR,
        "answers_sha256": digest(answers),
        "choices": traces,
    }
    with (out / "answers.csv").open("xb") as handle:
        handle.write(answers)
    with (out / "run.json").open("xb") as handle:
        handle.write(
            (json.dumps(metadata, indent=2, sort_keys=True) + "\n").encode("utf-8")
        )
    print(f"Wrote {len(traces)} choices. Score answers.csv separately.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", type=Path, required=True)
    parser.add_argument("--model", type=Path, required=True)
    parser.add_argument("--model-sha256", required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    try:
        run(args.cases, args.model, args.model_sha256, args.out)
    except (OSError, ValueError, ImportError, RuntimeError, RecursionError) as exc:
        print(f"record selection stopped: {exc}", file=sys.stderr)
        raise SystemExit(2) from None
