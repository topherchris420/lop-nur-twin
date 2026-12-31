import { rehearseCenter } from "./rain-center.mjs";

/** Offline form rehearsal. All participants are test doubles. No external endpoints. */
export async function rehearseStudies(custodian, peer, check) {
  // The enclosing research panel polls its discovery status every two seconds,
  // including while a nested dialog is active. No inputs belong in those reads.
  const sessions = [custodian, peer];
  const start = sessions.map((s) => s.log.rainRequests.length);
  const origin = new URL(custodian.page.url()).origin;
  function actions(s) {
    async function input(prefix, value) {
      await s.page.evaluate(
        (prefix, value) => {
          const label = [...document.querySelectorAll(".is-work label")].find((l) =>
            l.textContent.trim().startsWith(prefix),
          );
          const field = label?.querySelector("input,textarea");
          if (!field) throw new Error("Missing independent study input " + prefix);
          const set = Object.getOwnPropertyDescriptor(
            Object.getPrototypeOf(field),
            "value",
          ).set;
          set.call(field, value);
          field.dispatchEvent(new Event("input", { bubbles: true }));
        },
        prefix,
        value,
      );
    }
    const start = async (i) =>
      s.page.evaluate(
        (i) => document.querySelectorAll(".is-choices button")[i].click(),
        i,
      );
    const leave = async () => {
      await s.click("Close workspace");
      await s.click("Discard and exit");
    };
    const approve = async (name) => {
      const digest = await s.page.$eval(".is-consent code", (c) => c.textContent);
      await s.page.$eval(".is-consent input[type=checkbox]", (el) => el.click());
      await input("First 8", "invalid");
      if (!(await s.page.$eval(".is-consent button", (el) => el.disabled)))
        throw new Error("Wrong approval enabled " + name);
      await input("First 8", digest.slice(0, 8));
      await s.click(name);
    };
    return { start, leave, input, approve };
  }
  for (const s of [custodian, peer]) {
    await s.click("Independent studies");
    await s.page.waitForSelector(".is-choices", { visible: true });
  }
  const a = actions(custodian),
    b = actions(peer);
  await custodian.axe("Independent studies");
  await a.start(0);
  await custodian.click("Review assignments");
  await a.approve("Open four assignments");
  const seats = ["James", "Jasmine", "Luca", "Elena"];
  let noLeaks = true;
  for (const seat of seats) {
    await custodian.click("Save " + seat + " brief");
    const packet = await custodian.saved("rain-" + seat + "-brief");
    await b.start(1);
    await b.input("Or paste seat packet", packet);
    await peer.click("Open assignment");
    await b.input("Private notes", "private scratch " + seat);
    await b.input("Independent conclusion", "Synthetic answer " + seat);
    await b.input("What would change", "Synthetic counterexample " + seat);
    await peer.click("Seal independent reply");
    await peer.click("Save sealed reply");
    const reply = await peer.saved("rain-" + seat + "-reply");
    noLeaks &&=
      !reply.includes("private scratch") && !packet.includes("Synthetic answer");
    if (seat === "James") {
      await peer.page.evaluate(() =>
        [...document.querySelectorAll(".is-work summary")]
          .find((s) => s.textContent.includes("private research history"))
          .click(),
      );
      await b.input("Research topic", "Synthetic step response");
      await b.input("What led to this position", "Private review fixture");
      await peer.click("Append private entry");
      await peer.click("Save updated history");
      const history = await peer.saved("rain-James-history");
      check(
        "Personal history follows only its own sealed reply",
        JSON.parse(history).entries[0].reply === JSON.parse(reply).digest &&
          !history.includes("private scratch") &&
          !reply.includes("Private review fixture"),
      );
    }
    await b.leave();
    await a.input("Or paste sealed reply", reply);
    await custodian.click("Register reply");
    if (seat !== "Elena") await custodian.click("Reveal all four");
    noLeaks &&= !(await custodian.text()).includes("Synthetic answer");
  }
  await custodian.click("Reveal all four");
  const visible = await custodian.text();
  check(
    "Four separate packets withhold drafts and peer responses until reveal",
    noLeaks && seats.every((s) => visible.includes("Synthetic answer " + s)),
  );
  await a.input(
    "Competing explanation",
    "Initial conditions could explain the contrast.",
  );
  await a.input("Distinguishing check", "Compare disjoint starting blocks.");
  await custodian.click("Record challenge");
  await custodian.click("Plan or resume a blinded comparison");
  await a.input("Primary start", "1701");
  await a.input("Repeat start", "6201");
  await custodian.click("Review both seed blocks");
  await a.approve("Run primary");
  await custodian.click("Save blind task");
  const task = await custodian.saved("rain-blind-task");
  await b.start(2);
  await b.input("Or paste blind task", task);
  await peer.click("Review method");
  await b.approve("Run repeat");
  await peer.click("Save repeat receipt");
  const receipt = await peer.saved("rain-repeat");
  await a.input("Or paste returned repeat receipt", receipt);
  await custodian.click("Check receipt");
  await a.approve("Replay and unblind");
  await custodian.click("Save verified comparison");
  const report = JSON.parse(await custodian.saved("rain-comparison"));
  check(
    "The blind task withholds the first seed, measurements and discussion",
    Object.keys(JSON.parse(task)).sort().join(",") ===
      "digest,protocol,schema,seed,studyId" &&
      !task.includes("Synthetic answer") &&
      report.request.repeat.digest === JSON.parse(receipt).digest,
  );
  await a.input("What did you learn", "Synthetic UI rehearsal only.");
  await a.input("What remains", "No physical test.");
  await custodian.click("Preview private draft");
  await custodian.click("Save memory proposal");
  const memory = JSON.parse(await custodian.saved("rain-memory"));
  check(
    "Redacted journal proposal preserves dissent, standing and report lineage",
    memory.sources.includes(report.digest) &&
      memory.round === report.request.primary.plan.roundDigest &&
      memory.outcome === report.outcome &&
      memory.dissent === "No physical test." &&
      !JSON.stringify(memory).includes("Synthetic answer"),
  );
  await custodian.axe("Study archive and foundry");
  await a.leave();
  await custodian.click("Research Center");
  await custodian.page.waitForSelector(".er-programs button", { visible: true });
  await custodian.axe("Center for Experimental Research");
  async function back() {
    await custodian.click("All programs");
    await custodian.click("Discard and return");
  }
  for (const title of ["Palimpsest", "Resonance", "Emergence"]) {
    await custodian.page.evaluate(
      (t) => document.querySelector('[data-program="' + t + '"]').click(),
      title,
    );
    check(
      "Project " + title + " opens without starting a study",
      await custodian.page.evaluate(
        (t) =>
          [...document.querySelectorAll(".er-center h3")].some((h) =>
            h.textContent.includes(t),
          ) && !document.querySelector(".er-center .is-consent"),
        title,
      ),
    );
    await custodian.axe("Project " + title);
    await back();
  }
  await custodian.click("Research histories & prototypes");
  await a.input(
    "Or paste james research history",
    await peer.saved("rain-James-history"),
  );
  await custodian.click("Read private history");
  await a.input("What do you expect the detector", "Synthetic step.");
  await a.input("Positive threshold", "2");
  await custodian.click("Freeze detector");
  await a.input("Source reference", "Offline fixture");
  await a.input("Signal units", "normalized");
  await a.input("Samples ·", "[0,0,3,3,0,0]");
  await custodian.click("Review prototype test");
  await custodian.axe("Prototype review");
  await a.approve("Run approved prototype");
  await custodian.click("Save test record");
  const trace = JSON.parse(await custodian.saved("rain-prototype-trace"));
  check(
    "Prototype waits for approval and identifies the second consecutive high sample",
    trace.onsets.join(",") === "4" &&
      !trace.authorizes_execution &&
      !trace.scientificEvidence,
  );
  await back();
  await custodian.click("Replay diagnostics");
  await a.input("Or paste reference text", '{"id":"synthetic","value":1}');
  await custodian.click("Stage reference");
  await a.input("Or paste repeat text", '{"id":"synthetic","value":3}');
  await custodian.click("Stage repeat");
  await a.approve("Compare retained records");
  await custodian.click("Save diagnostic report");
  const diff = JSON.parse(await custodian.saved("rain-replay-differences"));
  check(
    "Replay diagnosis locates a changed field without running the underlying experiment",
    diff.changed === 1 &&
      diff.examples[0].field === "/value" &&
      diff.examples[0].change === 2 &&
      !diff.authorizes_execution,
  );
  await back();
  await rehearseCenter(custodian, peer, check, a, b, report, back);
  const requests = sessions.flatMap((s, i) => s.log.rainRequests.slice(start[i]));
  const unexpected = requests.filter(
    (r) => r.url !== origin + "/api/rain/discovery" || r.method !== "GET" || r.hasBody,
  );
  check(
    "Independent transfers send no data and permit only the panel’s fixed discovery status reads",
    !unexpected.length &&
      sessions.every((s) =>
        s.log.requests.every(
          (url) =>
            url.startsWith(origin + "/") ||
            url.startsWith("blob:") ||
            url.startsWith("data:"),
        ),
      ),
    JSON.stringify({ reads: requests.length, unexpected }),
  );
  const csp = await peer.page.evaluate(() => globalThis.__csp);
  check(
    "The independent participant has no page errors or CSP violations",
    !csp.length && !peer.log.errors.length,
    JSON.stringify({ csp, errors: peer.log.errors }),
  );
}
