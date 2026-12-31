/** Synthetic end-to-end transfers inside the isolated Studio rehearsal. */
import { createHash } from "node:crypto";
const fixtureDigest = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");
export async function rehearseCenter(custodian, peer, check, a, b, report, back) {
  const program = async (s, t) =>
    s.page.evaluate(
      (t) => document.querySelector('[data-program="' + t + '"]').click(),
      t,
    );
  const get = async (s, label, stem) => {
    await s.click(label);
    return JSON.parse(await s.saved("rain-" + stem + ".json"));
  };
  async function enterTest(s, access, name, packet, action, pin = false) {
    if (pin) await access.input("Expected digest for " + name, packet.digest);
    await access.input("Or paste " + name, JSON.stringify(packet, null, 2));
    await s.click(action);
    let errs = await s.page.evaluate(() =>
      [...document.querySelectorAll(".er-center [role=alert]")].map((el) => el.innerText),
    );
    if (errs.length) throw Error(action + " " + errs.join(","));
  }
  const mock = (label) => ({ label, sha256: fixtureDigest("fixture:" + label) });
  // Forecasts and outcomes are arithmetic fixtures, never produced by DRR.
  await program(custodian, "Resonance");
  const design = await get(custodian, "Save blank design", "transition-design");
  Object.assign(design, {
    study: "fixture-one",
    signal: "Synthetic index",
    cadence: "One step",
    historySource: mock("Fixture input"),
    drrMethod: mock("Fixture metadata"),
    trainingIds: ["old"],
    heldOut: true,
    horizon: 2,
    eventLevel: 0.6,
    alertLevel: 0.5,
    systems: [
      [0.2, 0.25],
      [0.2, 0.4],
      [0.3, 0.4],
      [0.4, 0.1],
    ].map((history, i) => ({ id: "test-" + i, cutoff: 100 + i, history })),
  });
  await enterTest(custodian, a, "completed design", design, "Freeze design");
  const pred = await get(custodian, "Save forecast template", "transition-forecasts");
  Object.assign(pred, {
    operator: "Forecaster",
    source: mock("Synthetic predictions"),
    onlyFrozenHistory: true,
    outcomesUnseen: true,
  });
  pred.forecasts.forEach((f, i) => (f.probability = [0.5, 0.2, 0.999999, 0][i]));
  await enterTest(custodian, a, "external drr forecasts", pred, "Commit forecasts");
  const observed = await get(custodian, "Save outcome template", "transition-outcomes");
  Object.assign(observed, {
    operator: "Custodian",
    source: mock("Synthetic followup"),
    forecastsUnseen: true,
  });
  observed.observations.forEach(
    (f, i) =>
      (f.future = [
        [0.42, 0.6],
        [0.7, 0.3],
        [0.5, 0.599999],
        [0.1, 0.5],
      ][i]),
  );
  await enterTest(
    custodian,
    a,
    "independent observations",
    observed,
    "Prepare human review",
  );
  await a.approve("Score paired forecasts");
  const resultR = await get(custodian, "Save full paired report", "transition-report");
  check(
    "Synthetic Resonance form preserves a false alarm, miss and two ties",
    resultR.comparison.ties === 2 &&
      resultR.comparison.drr.falseAlarms === 1 &&
      resultR.comparison.drr.misses === 1 &&
      !resultR.scientificEvidence &&
      !resultR.authorizes_execution,
  );
  await custodian.axe("Resonance report");
  await back();
  await program(custodian, "Emergence");
  await custodian.click("Prepare a blinded plan");
  const fixtureQ = "Synthetic case 1 · A or B?";
  const labels = {
    schema: "rain-emergence-key/v1",
    study: "fixture",
    salt: fixtureDigest("fixture only"),
    allowModel: false,
    periods: [
      {
        start: "2001-01-01",
        end: "2001-01-03",
        cases: [
          {
            id: "case-1",
            question: fixtureQ,
            answer: "A",
            source: fixtureDigest("fixture evidence"),
          },
        ],
      },
    ],
  };
  await enterTest(
    custodian,
    a,
    "private key json",
    labels,
    "Prepare blinded registration",
  );
  const plan = await get(custodian, "Save blinded plan", "emergence-plan");
  await back();
  await program(custodian, "Emergence");
  await custodian.click("Coordinate a registered study");
  await enterTest(custodian, a, "blinded registration", plan, "Review study");
  await a.approve("Open registered roster");
  // Reuse the real packet transfer UI for a new, unaided round. Empty the
  // test harness's download queue so a previous file cannot stand in for it.
  await b.leave();
  for (const s of [custodian, peer])
    await s.page.evaluate(() => {
      globalThis.__saved.length = 0;
    });
  await custodian.click("Independent studies");
  await a.start(0);
  await a.input("Shared question", fixtureQ);
  await custodian.click("Review assignments");
  await a.approve("Open four assignments");
  for (const [i, seat] of ["James", "Jasmine", "Luca", "Elena"].entries()) {
    const seatFile = await get(custodian, "Save " + seat + " brief", seat + "-brief");
    await b.start(1);
    await b.input("Or paste seat packet", JSON.stringify(seatFile));
    await peer.click("Open assignment");
    await b.input("Independent conclusion", ["A", "B", "B", "abstain"][i]);
    await b.input("What would change", "Synthetic private falsifier");
    await peer.click("Seal independent reply");
    const reply = await get(peer, "Save sealed reply", seat + "-reply");
    await b.leave();
    await a.input("Or paste sealed reply", JSON.stringify(reply));
    await custodian.click("Register reply");
  }
  await custodian.click("Reveal all four");
  const fakeReveal = await get(custodian, "Save private round", "round");
  await a.leave();
  await custodian.click("Research Center");
  await a.input("Completed round digest", fakeReveal.digest);
  await enterTest(
    custodian,
    a,
    "private four-seat reveal",
    fakeReveal,
    "Verify first judgments",
  );
  await custodian.click("Team A");
  await custodian.click("Lock all judgments and omissions");
  await enterTest(
    custodian,
    a,
    "released private key",
    labels,
    "Verify key against registration",
  );
  await a.approve("Score this study once");
  const resultE = await get(custodian, "Save scored report", "emergence-report");
  check(
    "Synthetic Emergence exchange retains the sealed round and team answer",
    resultE.rows[0].team === "A" &&
      resultE.rows[0].reading.round === fakeReveal.digest &&
      !JSON.stringify(plan).includes(labels.salt) &&
      !resultE.authorizes_execution &&
      !resultE.scientificEvidence,
  );
  await custodian.axe("Emergence report");
  await back();
  // Only the blind task crosses to the second context. Populate the blank
  // capture form with a synthetic grid, as in physicalComparison.test.ts.
  await program(custodian, "Palimpsest");
  await custodian.click("Register or compare as custodian");
  await enterTest(custodian, a, "simulation report", report, "Check simulation", true);
  await a.input("SHA-256 of the setup", fixtureDigest("synthetic setup"));
  await a.input("Maximum position error", "0.0001");
  await a.input("Model tolerance", "0.01");
  await custodian.page.$eval(".er-center input[type=checkbox]", (el) => el.click());
  await custodian.click("Review criterion");
  await a.approve("Register comparison");
  const blind = await get(custodian, "Save blind task", "physical-task");
  await peer.click("Research Center");
  await peer.page.waitForSelector(".er-programs button", { visible: true });
  await program(peer, "Palimpsest");
  await peer.click("Open an independent capture task");
  await enterTest(peer, b, "blind physical task", blind, "Review capture protocol", true);
  await b.input("Independent operator role", "Script.Observer");
  await b.approve("Approve capture plan");
  const coordinates = await get(peer, "Save blank coordinate template", "grain-centers");
  for (const [i, c] of coordinates.captures.entries()) {
    c.capturedAt = new Date().toISOString();
    c.captureDigest = fixtureDigest(["synthetic capture", i]);
    const shift = i < 6 ? 0 : i < 12 ? 500000 : 300000;
    for (let j = 0; j < 512; j++)
      c.xy.push(shift + (j % 32) * 10 + i, Math.floor(j / 32) * 10);
  }
  await enterTest(
    peer,
    b,
    "completed coordinates",
    coordinates,
    "Check and seal observations",
  );
  const sealed = await get(peer, "Save sealed return", "physical-return");
  await enterTest(custodian, a, "sealed return", sealed, "Check observations", true);
  await a.approve("Compare and disclose");
  const resultP = await get(
    custodian,
    "Save comparison and diagnostics",
    "physical-comparison",
  );
  check(
    "Synthetic Palimpsest files cross contexts and stay labeled synthetic",
    resultP.source_verified === false &&
      resultP.setup.source === "synthetic" &&
      !JSON.stringify(blind).includes(report.digest) &&
      !resultP.authorizes_execution &&
      !resultP.scientificEvidence,
  );
  await custodian.axe("Palimpsest diagnostics");
  await back();
  await peer.click("All programs");
  await peer.click("Discard and return");
  // Only rehearse preparation. Never click an execution or replay button here.
  await custodian.click("Open tone studies");
  for (const seat of ["James", "Jasmine", "Luca", "Elena"]) {
    await custodian.page.evaluate(
      (name) =>
        [...document.querySelectorAll(".tone-seats button")]
          .find((el) => el.innerText === name)
          .click(),
      seat,
    );
    check(
      "Review " + seat + " without launching a trial",
      await custodian.page.evaluate(
        (name) =>
          document
            .querySelector(".er-center")
            .innerText.includes("Freeze " + name + "’s plan") &&
          !document.querySelector(".er-center .is-consent"),
        seat,
      ),
    );
  }
  await custodian.axe("Four tone proposals");
  await custodian.click("Freeze Elena’s plan");
  const draft = await get(custodian, "Save frozen plan", "tone-plan");
  await a.input("Operator role label", "Synthetic.Reviewer");
  await a.input("First 8", "invalid");
  check(
    "An unapproved plan cannot run",
    !draft.authorizes_execution &&
      draft.testCount === 32 &&
      draft.trainingCount === 16 &&
      (await custodian.page.$eval(
        ".er-center .is-consent button",
        (button) => button.disabled,
      )),
  );
  await custodian.page.evaluate(() =>
    [...document.querySelectorAll(".er-center summary")]
      .find((el) => el.innerText.includes("Prepare the blind repeat"))
      .click(),
  );
  const task = await get(custodian, "Save blind repeat task", "tone-repeat-task");
  await peer.click("Open tone studies");
  await peer.page.evaluate(() =>
    [...document.querySelectorAll(".er-center summary")]
      .find((el) => el.innerText.includes("Restore a plan"))
      .click(),
  );
  await enterTest(peer, b, "saved plan", task, "Review saved plan", true);
  check(
    "The other device receives a disjoint repeat plan without any answer or authorization",
    task.stage === "repeat" &&
      task.firstSeed > draft.lastSeed &&
      !task.authorizes_execution &&
      !("rows" in task) &&
      !("approval" in task) &&
      !("verdict" in task) &&
      !JSON.stringify(task).includes(draft.digest) &&
      (await peer.page.$eval(".er-center", (el) =>
        el.textContent.includes("Blind repeat · 101–148"),
      )),
  );
  await peer.axe("Phone repeat plan");
  await back();
  await peer.click("All programs");
  await peer.click("Discard and return");
}
