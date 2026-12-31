# Project Emergence

Does a team answer more held-out questions correctly after discussion than its members did separately? Project Emergence compares one later team judgment with **all four** first judgments from James, Jasmine, Luca and Elena. The comparison is descriptive. Case difficulty, missing answers, model assistance and prior exposure can all affect the result.

The Center scores records locally. It makes no model calls, runs no experiments, and grants no permission to do either. **Get separate human approval before any experiment.** A person must also approve each score against the digest of that study's locked decisions.

## 1. Register the cases before collecting judgments

Choose an independent key custodian who takes no part in the judgments. Work in a separate browser profile or device. In Project Emergence, choose **Prepare a blinded plan**. Download the private key template. Replace every placeholder and retain the completed file privately.

```json
{
  "schema": "rain-emergence-key/v1",
  "study": "pilot-01",
  "allowModel": false,
  "salt": "<fresh random 64 lowercase hex digits>",
  "periods": [
    {
      "start": "<YYYY-MM-DD>",
      "end": "<YYYY-MM-DD>",
      "cases": [
        {
          "id": "case-01",
          "question": "<Held-out question with options A and B>",
          "answer": "<A or B>",
          "source": "<64 lowercase hex digits for the source SHA-256>"
        }
      ]
    }
  ]
}
```

- Select cases previously unseen by both the team and the individual participants. Keep development cases out. Document the sampling method, period boundaries, discussion procedure and release rules before the first round.
- Use one to six chronologically ordered periods with inclusive calendar dates and no overlap. Include at least one case per period and at most 24 cases overall. Study and case IDs use one to 32 letters from the English alphabet, digits, hyphens or underscores. Use distinct case IDs and distinct single-line questions up to 500 characters.
- Set each answer from independent evidence. Keep the evidence files and their SHA-256 digests in custody. Use `A` or `B` as the answer. Include both options in the question. Leave out identifying details, answer hints and private information.
- Use a new private salt for every study. A salt protects a small answer space from simple guessing before release. Use a local generator such as `python -c "import secrets; print(secrets.token_hex(32))"`. The tool checks the salt's format. Its randomness is the custodian's responsibility.
- Use UTF-8 JSON up to 64 KiB per input. Duplicate keys and unexpected fields fail validation.

Load the private key and save the resulting blinded registration. Its digest binds the roster, periods, model policy, scoring rule and commitment to the original key. It omits the salt, correct labels and source hashes. Record and retain the digest independently before any judgments. Give the coordinator the blinded plan and convey the expected digest separately.

## 2. Record first judgments, then the team decision

The coordinator chooses **Coordinate a registered study**. Check the full registration digest and roster against the copy retained before collection. Only proceed while blind to the key.

1. Open Independent Studies separately. Use the exact registered question, no reading, no journal context, and the registered model policy. Keep the original role assignments. Follow the usual human approval and separate workspace procedure. A plan that allows model assistance still requires separate permission to use a model.
2. Require each first conclusion to contain exactly `A`, `B` or `abstain`. Put the falsifier in its own field. Keep replies apart until all four have been sealed.
3. Retain the first round and record its completed reveal digest separately. Save the private round JSON. The shared brief and the four individual responses have different digests. Import the completed reveal with its separate pin. The Center reconstructs every response, checks the exact question and policy, rejects a reused round ID, and retains the completed reveal digest and four reply digests.
4. Only after the reveal, hold the planned discussion and record the single team answer. Use `abstain` for an explicit abstention. Mark a missing team answer when no judgment arrived. If no complete eligible round exists, retain the case as missing for both sides. Preserve partial replies and deviations privately for audit. Never substitute a more favorable attempt.
5. Repeat in roster order. Review the complete list, then lock all decisions and omissions. Save the decisions and give their digest to the custodian before requesting the key. The decisions include the plan digest. The custodian should record only the first valid lock for that registration.

The page has no persistent storage. For multi-period work, retain the original rounds, their independent pins and dated team decisions in private custody. Enter them together in one scoring visit. Keep the scoring tab open until the report is saved. If interrupted, reconstruct from the original records and compare the full lock digest with the custodian's retained value. There is no import of an approved score or shortcut around review.

## 3. Score and interpret

Load the original released key. A changed answer, source digest, salt, case or period fails the registration check. Review the lock digest again, confirm the human review and type its first eight characters to authorize one score. Save the private report. It includes the retired answer labels and source digests. Keep the report away from future participants and retire these cases from held-out use.

| Measure               | Interpretation                                                                                                                                                                                                                                                                                                          |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registered difference | For N cases, subtract the number of correct first judgments divided by 4N from the number of correct team judgments divided by N. Multiply by 100 for percentage points. Missing and abstaining answers earn no credit. This measures correct answers delivered per registered opportunity.                             |
| Paired changes        | Compare each answered first judgment with its answered team counterpart. Count wrong to correct, correct to wrong, stable correct and stable wrong. The paired difference is 100 times improvements minus regressions, divided by the number of answered pairs. With zero answered pairs the difference is unavailable. |
| Missing range         | Recalculate the registered difference at both extremes for missing answers. The low end assigns credit to missing first judgments only. The high end assigns credit to missing team answers only. Abstentions stay fixed. These bounds describe sensitivity to missing answers.                                         |
| Period change         | Subtract the previous period's registered difference from the current period's. Report the change only for adjacent periods that each contain answered pairs. The pooled comparison weights every registered case equally.                                                                                              |

Read coverage alongside both differences. All four comparisons within one case share a team answer. Treat the case as the unit of analysis. A period change alone cannot establish learning, independence or a causal effect. The tool does not authenticate authors, verify the substance of the external evidence, or prove that collection followed the declared dates. Retain the preregistration, source records and decision history for independent review.

Run the synthetic contract tests with `node_modules/.bin/vitest run src/bethesda/rain/emergenceStudy.test.ts`.
