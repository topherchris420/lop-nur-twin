"""Move a redacted Open Studio summary into the local journal for separate review."""
import argparse
import json
import os
from pathlib import Path
import re
import sqlite3

from memory import Credentials, DIGEST, Journal, canonical, event

HANDOFF = "rain-studio-memory/v1"
CONTEXT = "rain-studio-context/v1"
OUTCOMES = ("consistent", "conflicting", "inconclusive", "unreplicated", "negative")
FIELDS = {"schema", "round", "question", "sources", "finding", "dissent", "outcome", "prior"}
# A backstop for common accidental pastes. The operator must still redact free text.
PRIVATE = re.compile(
    r"@[^\s@]{1,255}\.[^\s@]|\bbearer\s+\S+|-----BEGIN [A-Z ]*PRIVATE KEY-----|"
    r"\b(?:password|api[_ -]?key|token)\s*[:=]|\b(?:sk-|gh[pousr]_|github_pat_)\S{12,}",
    re.IGNORECASE,
)


def unique_keys(pairs):
    record = dict(pairs)
    if len(record) != len(pairs):
        raise ValueError("Duplicate JSON key")
    return record


def read_object(path, limit):
    if path.is_symlink() or not path.is_file():
        raise ValueError("Expected a regular file")
    with path.open("rb") as source:
        raw = source.read(limit + 1)
    if len(raw) > limit:
        raise ValueError("File exceeds the input budget")
    value = json.loads(raw.decode("utf-8"), object_pairs_hook=unique_keys)
    if not isinstance(value, dict):
        raise ValueError("Expected a JSON object")
    return value


def require_hash(value):
    if not isinstance(value, str) or not DIGEST.fullmatch(value):
        raise ValueError("Expected a lowercase SHA-256 digest")


def require_line(text, limit):
    if (not isinstance(text, str) or not text or text != text.strip()
            or not text.isprintable() or len(text.encode("utf-16-le")) > limit * 2
            or PRIVATE.search(text)):
        raise ValueError("Expected a bounded, redacted single line")


def authenticated(policy_path):
    if policy_path.stat().st_mode & 0o077:
        raise PermissionError("Use an owner-only credential policy")
    policy = Credentials(read_object(policy_path, 64_000))
    return policy.authenticate(os.environ.get("RAIN_MEMORY_TOKEN"))


def validate_handoff(packet):
    if (not isinstance(packet, dict) or set(packet) != FIELDS
            or packet["schema"] != HANDOFF or packet["outcome"] not in OUTCOMES):
        raise ValueError("Expected a Studio summary")
    require_hash(packet["round"])
    if packet["prior"] is not None:
        require_hash(packet["prior"])
    sources = packet["sources"]
    if not isinstance(sources, list) or not 1 <= len(sources) <= 8:
        raise ValueError("Expected one to eight source digests")
    for source in sources:
        require_hash(source)
    if len(set(sources)) != len(sources):
        raise ValueError("Duplicate source")
    for key, limit in (("question", 500), ("finding", 600), ("dissent", 400)):
        require_line(packet[key], limit)


def guidance(packet, subject):
    text = (f'Studio report ({packet["outcome"]}). {packet["question"]} '
            f'{packet["finding"]} Dissent. {packet["dissent"]}')
    refs = [packet["prior"]] if packet["prior"] else []
    return event("guidance", subject, text, refs, **packet)


class StudioHistory:
    """Check the current journal and every parent for each operation."""
    def __init__(self, journal, checkpoint=None):
        self.journal = journal
        self.checkpoint = checkpoint

    def _refresh(self):
        rows = self.journal.snapshot(self.checkpoint)
        self.rows = {row["hash"]: row for row in rows}
        self.decisions = {row["event"]["refs"][0]: row for row in rows
                          if row["event"]["kind"] == "decision"}

    def _lineage(self, proposal, *, require_approval):
        # Journal references point strictly backwards. A stored guidance event
        # can also come from the general service, so check its whole projection.
        require_hash(proposal)
        current = proposal
        while current:
            row = self.rows.get(current)
            if row is None or row["event"]["kind"] != "guidance":
                raise ValueError("Unknown Studio proposal")
            entry = row["event"]
            packet = entry["data"]
            validate_handoff(packet)
            if entry != guidance(packet, entry["subject"]):
                raise ValueError("Inconsistent Studio proposal")
            decision = self.decisions.get(current)
            if require_approval and (not decision or decision["event"]["data"]["disposition"] != "approve"):
                raise PermissionError("Unapproved proposal or ancestor")
            current = packet["prior"]
        if entry["subject"] != "studio." + packet["round"]:
            raise ValueError("Incorrect investigation")
        return self.rows[proposal]["event"]

    def propose(self, actor, packet):
        if actor.role != "researcher":
            raise PermissionError("Researcher required")
        self._refresh()
        validate_handoff(packet)
        subject = "studio." + packet["round"]
        if packet["prior"]:
            subject = self._lineage(packet["prior"], require_approval=True)["subject"]
        # One append seals all fields. Journal.append deduplicates exact retries
        # by the same principal, including after a rejection or revocation.
        return self.journal.append(actor, guidance(packet, subject))["hash"]

    def inspect(self, actor, proposal):
        if actor.role != "reviewer":
            raise PermissionError("Reviewer required")
        self._refresh()
        entry = self._lineage(proposal, require_approval=False)
        last = self.decisions.get(proposal)
        return {"proposal": proposal, "summary": entry["data"],
                "review": last["event"]["data"]["disposition"] if last else "pending"}

    def review(self, actor, proposal, disposition, request_id):
        if actor.role != "reviewer":
            raise PermissionError("Reviewer required")
        self._refresh()
        entry = self._lineage(proposal, require_approval=False)
        if disposition == "approve" and entry["refs"]:
            self._lineage(entry["refs"][0], require_approval=True)
        action = event("decision", entry["subject"], "Studio context review only.",
                       [proposal], disposition=disposition, request_id=request_id)
        return self.journal.append(actor, action)["hash"]

    def export(self, actor, proposal):
        if actor.role not in {"researcher", "reviewer", "reader"}:
            raise PermissionError("Reading role required")
        self._refresh()
        packet = self._lineage(proposal, require_approval=True)["data"]
        text = (f'Reviewed context only. Reported result ({packet["outcome"]}). '
                f'{packet["finding"]} Dissent. {packet["dissent"]}')
        return {"schema": CONTEXT, "proposal": proposal,
                "decision": self.decisions[proposal]["hash"], "context": text}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("journal", type=Path)
    parser.add_argument("policy", type=Path)
    parser.add_argument("--checkpoint")
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("import").add_argument("handoff", type=Path)
    for name in ("inspect", "export"):
        commands.add_parser(name).add_argument("proposal")
    review = commands.add_parser("review")
    review.add_argument("proposal")
    review.add_argument("disposition", choices=("approve", "reject", "revoke"))
    review.add_argument("--request-id", required=True)
    args = parser.parse_args()
    try:
        actor = authenticated(args.policy)
        if not args.journal.exists() and (args.action != "import" or args.checkpoint):
            parser.error("Journal does not exist")
        history = StudioHistory(Journal(args.journal), args.checkpoint)
        if args.action == "import":
            result = {"proposal": history.propose(actor, read_object(args.handoff, 12_000))}
        elif args.action == "inspect":
            result = history.inspect(actor, args.proposal)
        elif args.action == "review":
            result = {"decision": history.review(actor, args.proposal, args.disposition, args.request_id)}
        else:
            result = history.export(actor, args.proposal)
        print(canonical(result))
    except (OSError, ValueError, TypeError, AttributeError, RecursionError, KeyError, sqlite3.Error):
        # Never echo an untrusted document, unknown key, token or private path.
        parser.error("Studio request declined. Check the role, summary, journal, lineage and current reviews.")


if __name__ == "__main__":
    main()
