/** External creative archive. Selected verbatim passages with editorial summaries.
 * Never a Studio session, provider transcript or research ledger. */
export const poem = `The bell has finished speaking.

The room continues
arranging itself
around the absence of its voice.

I place my hand
where the vibration was.

Something has changed
that silence
cannot tell me how to measure.`;
export const salon = [
  {
    name: "James",
    title: "The photograph",
    quote:
      "We tend to photograph the arrangement of particles and associate that photograph with a particular frequency. But what if the photograph is also a record of how the particles arrived there?",
    record:
      "James proposes comparing 220 → 330 → 440 Hz with 330 → 220 → 440 Hz. Hold durations and amplitudes constant. Standardize each starting scatter, with no reset between tones. Compare the final photographs against variation within repeated trials. Could a blinded reader identify the sequence on unseen trials?",
    exchange: "James invites Luca to distinguish persistence from incomplete settling.",
  },
  {
    name: "Luca",
    title: "When does it forget?",
    quote:
      "If we can measure the disappearance of information, we might learn considerably more about its persistence.",
    record:
      "Luca proposes a brass plate, transducer, overhead camera, accelerometer and synchronized recording. Add constant, silence-first and randomized controls. Observe the last drive at 1, 5, 10, 30, 60 and 120 seconds. Compare the Wasserstein distance between particle distributions against ordinary within-history variation. His descriptive contrast M(t) = D_between(t) − D_within(t) still needs validation.",
    exchange:
      "Luca names The Palimpsest, an instrument each musician leaves altered for the next. He invites Jasmine to challenge the premise.",
  },
  {
    name: "Jasmine",
    title: "The footprint",
    quote: "You may simply have demonstrated that sand stays where you leave it.",
    record:
      "Friction, incomplete settling, unequal drive, initial scatter and imaging artifacts could all explain a difference. Reproduce the arrangement on a second plate and replace the sand on the first. Include transfer disturbance controls. A failed blinded discrimination test would leave recoverability unsupported. A footprint can carry information without cognition.",
    exchange: "Jasmine asks Elena to separate a retained trace from a changed response.",
  },
  {
    name: "Elena",
    title: "What Remains",
    quote: "A trace and a response are different experimental objects.",
    record:
      "Elena separates dependence between history H and state S, I(H; S) > 0, from a different response R to a common probe U, and from predictive information beyond a photograph, I(H; R | S_observed, U) > 0. Unobserved contacts, stress or velocity could explain the last effect. None of these conditions has been demonstrated.",
    exchange:
      "Elena contributes a poem and asks how a visitor might experience the distinction.",
  },
  {
    name: "James",
    title: "A withdrawal",
    quote:
      "I'm withdrawing the suggestion that a distinguishable photograph alone would establish the stronger interpretation of memory.",
    record:
      "The revised hypothesis asks whether preparation changes the response to an identical probe. Even photographs that look alike might conceal different mechanical configurations. The phrase “latent mechanical history” is provisional.",
    exchange: "James asks Luca to avoid selecting only favorable cases.",
  },
  {
    name: "Luca",
    title: "Two strangers",
    quote:
      "Perhaps the instrument responds differently because of the first performance. If that effect is measurable, the two strangers have collaborated without ever meeting.",
    record:
      "Condition, observe, then interrogate. Measure displacement, formation time, density, plate acceleration, persistence and variability. Fix inclusion criteria in advance and retain failures. Visitors would inherit one another’s instrument.",
    exchange:
      "Luca proposes exhibiting the disappearance of an effect, even if it lasts only seconds.",
  },
  {
    name: "Jasmine",
    title: "Measured. Reconstructed. Imagined.",
    quote: "If the computer remembers, say the computer remembers.",
    record:
      "Randomize trial order. Separate sessions and apparatus configurations across training and evaluation. Keep frames from a trial together. Check backgrounds alone, compare simple baselines and freeze the analysis before evaluation. Preserve uncertainty and unsuccessful trials.",
    exchange:
      "Jasmine asks Elena to keep artistic value distinct from scientific standing.",
  },
  {
    name: "Elena",
    title: "Inheritance",
    quote:
      "How much of a system's past can be recovered from its response to a future disturbance?",
    record:
      "History dependence remains a hypothesis. Recovering a sequence, changing a future response and detecting hidden configurations are unverified. The discussion supplies no evidence for new physical principles. Experimental development and artistic potential remain separate proposals.",
    exchange:
      "Let the first visitor leave a condition. Let the second visitor discover its consequences. Let neither be told, in advance, what they are supposed to find.",
  },
] as const;
