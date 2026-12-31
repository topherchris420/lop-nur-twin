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
  await a.leave();
}
