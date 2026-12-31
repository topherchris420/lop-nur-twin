"""Private, human-reviewed program planning and residency handoffs. No execution."""
import argparse
import json
from pathlib import Path
import sqlite3
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "institution"))
from memory import IDENTIFIER, Journal, canonical, digest, event
from studio import StudioHistory, authenticated, read_object, require_hash, require_line


def check(ok):
    if not ok:
        raise ValueError("Invalid packet, stale assignment or inconsistent program state")


def fields(packet, schema, names):
    check(isinstance(packet, dict) and set(packet) == {"schema", *names.split()}
          and packet["schema"] == schema)


def charter(owner, plan):
    fields(plan, "rain-program/v1", "track question milestones hours memory")
    check(plan["track"] in ("focused", "exploratory"))
    require_line(plan["question"], 500)
    check(type(plan["hours"]) is int and 1 <= plan["hours"] <= 1_000_000)
    goals = plan["milestones"]
    check(isinstance(goals, list) and 1 <= len(goals) <= 8)
    for goal in goals:
        require_line(goal, 180)
    check(len(set(goals)) == len(goals))
    if plan["memory"] is not None:
        link = plan["memory"]
        check(isinstance(link, dict) and set(link) == {"proposal", "decision"})
        require_hash(link["proposal"])
        require_hash(link["decision"])
    subject = "program." + digest([owner, plan])
    return event("guidance", subject, plan["question"], **plan)


def context(journal, actor, plan, checkpoint):
    link = plan["memory"]
    if link is None:
        return None
    item = StudioHistory(journal, checkpoint).export(actor, link["proposal"])
    if item["decision"] != link["decision"]:
        raise PermissionError("The approved context has changed")
    return item["context"]


def propose(journal, actor, plan, checkpoint=None):
    if actor.role != "researcher":
        raise PermissionError("Researcher required")
    journal.snapshot(checkpoint)
    item = charter(actor.name, plan)
    context(journal, actor, plan, checkpoint)
    return journal.append(actor, item)["hash"]


class Program:
    """Reconstruct one plan using its verified journal history on every visit."""
    def __init__(self, journal, key, checkpoint=None):
        require_hash(key)
        self.journal, self.key, self.checkpoint = journal, key, checkpoint

    def _refresh(self):
        key = self.key
        records = self.journal.snapshot(self.checkpoint)
        root = next((row for row in records if row["hash"] == key), None)
        check(root is not None)
        self.owner, self.plan = root["actor"], root["event"]["data"]
        check(root["event"] == charter(self.owner, self.plan))
        self.subject = root["event"]["subject"]
        self.disposition, self.decision = "pending", None
        self.last, self.completed, self.hours, self.stopped = key, 0, 0, False
        self.updates, self.invitations, self.replies = {}, {}, {}
        for row in records[root["seq"]:]:
            e, actor, ref = row["event"], row["actor"], row["hash"]
            if e["subject"] != self.subject:
                continue
            if e["kind"] == "decision" and e["refs"] == [key]:
                self.disposition, self.decision = e["data"]["disposition"], ref
            elif e["kind"] == "protocol":
                check(e == self._progress(actor, e["data"]))
                update = e["data"]
                self.updates[update["round"]] = update
                self.hours += update["hours"]
                self.completed += int(update["result"] == "met")
                self.stopped = update["result"] == "stop"
                self.last = ref
            elif e["kind"] == "handoff":
                check(e == self._invite(actor, e["data"]["assignee"], e["text"], e["data"]["question"]))
                self.invitations[ref] = e
            elif e["kind"] == "receipt":
                reply = json.loads(e["text"])
                check(e == self._return(actor, reply))
                self.replies[reply["invitation"]] = reply

    def _context(self, actor):
        return context(self.journal, actor, self.plan, self.checkpoint)

    def _status(self):
        if self.disposition != "approve":
            return self.disposition
        if self.stopped:
            return "stopped"
        if self.completed == len(self.plan["milestones"]):
            return "complete"
        if self.hours == self.plan["hours"]:
            return "exhausted"
        return "active"

    def _progress(self, actor, data):
        fields(data, "rain-program-checkpoint/v1", "previous decision round hours result note")
        check(self._status() == "active" and actor == self.owner)
        check(data["previous"] == self.last and data["decision"] == self.decision)
        require_hash(data["round"])
        check(data["round"] not in self.updates)
        check(type(data["hours"]) is int and 0 < data["hours"] <= self.plan["hours"] - self.hours)
        check(data["result"] in ("continue", "met", "blocked", "stop"))
        require_line(data["note"], 600)
        return event("protocol", self.subject, data["note"], [self.last, self.decision], **data)

    def _invite(self, actor, assignee, discipline, question):
        check(self._status() == "active" and actor == self.owner and assignee != actor)
        check(isinstance(assignee, str) and IDENTIFIER.fullmatch(assignee))
        require_line(discipline, 80)
        require_line(question, 400)
        return event("handoff", self.subject, discipline, [self.key, self.decision],
                     assignee=assignee, question=question)

    def _return(self, actor, reply):
        fields(reply, "rain-resident-return/v1", "invitation response credit artifact")
        invitation = reply["invitation"]
        require_hash(invitation)
        item = self.invitations.get(invitation)
        check(self._status() == "active" and item is not None and invitation not in self.replies)
        check(item["refs"][1] == self.decision and actor == item["data"]["assignee"])
        if reply["response"] is None:
            check(reply["credit"] is None and reply["artifact"] is None)
        else:
            require_line(reply["response"], 600)
            if reply["credit"] is not None:
                require_line(reply["credit"], 60)
            if reply["artifact"] is not None:
                require_hash(reply["artifact"])
        return event("receipt", self.subject, canonical(reply), [invitation])

    def inspect(self, actor):
        self._refresh()
        if actor.role != "reviewer" and not (actor.role == "researcher" and actor.name == self.owner):
            raise PermissionError("Only owner or reviewer may inspect the plan")
        status = self._status()
        try:
            approved_memory = self._context(actor)
        except PermissionError:
            status, approved_memory = "memory-withdrawn", None
        goals = self.plan["milestones"]
        return {"program": self.key, "plan": self.plan, "decision": self.decision,
                "status": status, "remaining_hours": self.plan["hours"] - self.hours,
                "previous": self.last, "milestones_met": self.completed,
                "next_milestone": goals[self.completed] if status == "active" else None,
                "rounds": list(self.updates.values()), "reviewed_context": approved_memory,
                "residency": [{"invitation": key, "discipline": entry["text"],
                               "reply": self.replies.get(key),
                               "open": status == "active" and key not in self.replies
                                       and entry["refs"][1] == self.decision}
                              for key, entry in self.invitations.items()],
                "authorizes_execution": False}

    def review(self, actor, disposition, request_id):
        if actor.role != "reviewer":
            raise PermissionError("Separate reviewer required")
        self._refresh()
        if disposition == "approve":
            self._context(actor)
        action = event("decision", self.subject, "Planning only. No experimental authority.",
                       [self.key], disposition=disposition, request_id=request_id)
        return {"decision": self.journal.append(actor, action)["hash"]}

    def submit(self, actor, action, packet):
        if actor.role != "researcher":
            raise PermissionError("Researcher required")
        self._refresh()
        self._context(actor)
        if action == "checkpoint":
            entry = self._progress(actor.name, packet)
        elif action == "invite":
            fields(packet, "rain-residency/v1", "assignee discipline question")
            entry = self._invite(actor.name, packet["assignee"], packet["discipline"], packet["question"])
        elif action == "contribute":
            entry = self._return(actor.name, packet)
        else:
            raise ValueError("Unknown action")
        key = self.journal.append(actor, entry)["hash"]
        if action == "invite":
            return {"schema": "rain-resident-brief/v1", "invitation": key, "program": self.key,
                    "discipline": packet["discipline"], "question": packet["question"],
                    "authorizes_execution": False}
        return {"record": key}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("journal", type=Path)
    parser.add_argument("policy", type=Path)
    parser.add_argument("--checkpoint", dest="head")
    commands = parser.add_subparsers(dest="action", required=True)
    commands.add_parser("plan").add_argument("file", type=Path)
    for name in ("inspect", "review", "checkpoint", "invite", "contribute"):
        command = commands.add_parser(name)
        command.add_argument("program")
        if name == "review":
            command.add_argument("disposition", choices=("approve", "reject", "revoke"))
            command.add_argument("--request-id", required=True)
        elif name != "inspect":
            command.add_argument("file", type=Path)
    args = parser.parse_args()
    try:
        actor = authenticated(args.policy)
        if not args.journal.exists() and (args.action != "plan" or args.head):
            parser.error("Journal does not exist")
        journal = Journal(args.journal)
        if args.action == "plan":
            result = {"program": propose(journal, actor, read_object(args.file, 12_000), args.head)}
        else:
            program = Program(journal, args.program, args.head)
            if args.action == "inspect":
                result = program.inspect(actor)
            elif args.action == "review":
                result = program.review(actor, args.disposition, args.request_id)
            else:
                result = program.submit(actor, args.action, read_object(args.file, 12_000))
        print(canonical(result))
    except (OSError, ValueError, TypeError, AttributeError, RecursionError, KeyError, sqlite3.Error):
        parser.error("Request declined. Check the operator, current program, packet and review state.")


if __name__ == "__main__":
    main()
