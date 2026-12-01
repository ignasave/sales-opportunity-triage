# Sales opportunity triage

A small web app for a sales manager who can work three inbound opportunities today. Fixed rules suggest three with reasons that can be inspected. The manager confirms or replaces them, and a rep records what was learned and a concrete next action.

- **Prototype:** https://sales-opportunity-triage-one.vercel.app
- **Demo login:** in the private submission notes, never in this repository
- **The exercise as given:** [docs/challenge.md](docs/challenge.md)

## Who it is for

- **Buyer:** the head of sales, who needs to see why limited time went where it did.
- **Primary user:** a sales manager with two representatives.
- **Outcome:** a defensible allocation of three slots, each with a specific next action, an owner and a follow-up date. A high score alone is not an outcome, so the app has no score.
- **Workflow replaced:** comparing a spreadsheet with scattered qualification notes.

One demo login covers both roles. The **Acting as Manager | Rep** switch is a simulation: it labels what gets saved and grants nothing.

## The rules

Reps record **observed** facts. A person **judges** fit. Fixed rules compute the **rule output**. Nothing is a prediction, and value is always the _potential_ annual contract value.

A fact is `Confirmed`, `Asked, not confirmed` or `Not asked`. Only a confirmed fact has a value. The first lane that matches wins:

| Lane        | When                                                                                                |
| ----------- | --------------------------------------------------------------------------------------------------- |
| **Hold**    | Poor fit, an unsupported special request, or a stated lack of access to the buyer. Never suggested. |
| **Advance** | Strong fit, a stated decision window, and the buyer _or_ the budget confirmed.                      |
| **Qualify** | Everything else, with the first open question named, such as "Who signs, by when?"                  |

The queue has four groups, and the three slots fill from the top:

1. Advance with a stated decision within 30 days: soonest first, then higher value.
2. Qualify: strong or apparent fit before mixed, then higher value.
3. Advance with a decision later than 30 days: soonest first, then higher value.
4. Hold.

With the six seeded prospects this gives Birch, Delta and Cedar, then Fern and Elm, then Alder.

**Value versus fit, readiness and time to close.** Value only orders prospects inside a group. It never moves one into another group, so Alder's $120,000 stays on Hold and raising Cedar's value cannot make it Advance.

**Unknowns.** An unknown buyer never causes Hold. Only "No access", recorded with what was said, does. An unknown decision date keeps a prospect on Qualify, and it is never treated as urgent or late. "Asked, not confirmed" does not count as confirmed, so recording "no budget yet" cannot promote a deal.

**How to challenge a result.** Open the prospect and revise a fact or the fit, and the rules run again. Or replace a slot in today's plan with a written reason. A confirmed plan keeps a copy of its reasons and does not change when facts change later. Changing one slot keeps the confirmation of the others.

Every decision and assumption behind these rules, including the ones that could be wrong, is in [docs/assumptions.md](docs/assumptions.md). The design is in [docs/plans/2026-11-30-sales-opportunity-triage-design.md](docs/plans/2026-11-30-sales-opportunity-triage-design.md).

## Trade-off

Three explainable lanes instead of a finer score. Fern decides in 14 days, but its budget is unconfirmed, so it sits behind Cedar's larger open question. A reviewer may disagree, and so may the manager: **Why it is here** shows the reason, and **Put in today** records theirs.

## Proposed metric

**Qualified conversations per sales hour:** conversations that settle a named unknown, divided by the hours reps log on triaged opportunities. It would be measured by comparing two weeks of the current spreadsheet process with two weeks of use. The app records settled unknowns in its history but not hours, so it cannot compute this. No improvement is claimed.

## Left out on purpose

A score, CRM sync, email, forecasting, a predictive model, real permissions, multiple teams, analytics, adding or deleting prospects, logout and a limit on login attempts.

## Cedar walkthrough

These are the steps of the main browser test, `tests/e2e/walkthrough.spec.ts`.

1. Open **Cedar** from the list. It is on Qualify, third in the queue, with "Who signs, by when?".
2. Press **Record** beside **Buyer** and beside **Decision window**. Set **Buyer** to Confirmed with "Buyer confirmed" and a source note. Set **Decision window** to Confirmed with 21 days, the words as stated and a source note. Save.
3. The notice reads "Lane: Qualify → Qualify. Queue position: 3 → 3." Cedar is still on Qualify, now with "What confirms the fit?".
4. Press **Revise** beside **Fit** and set it to Strong with a reason. Save. The notice reads "Lane: Qualify → Advance. Queue position: 3 → 2."
5. Type a next action without an owner or a date and save. It is refused with a message at each missing field, and what you typed stays.
6. Choose **Noor (Rep 1)** as owner and a follow-up date on or after the sample day. Save.
7. Reload. The facts with their source notes, the fit reason, the lane, the reasons and the next action are all still shown.
8. In the list, Cedar is second, and its slot reads "Ready: Noor (Rep 1)" with the date.

## Local setup

Needs Node 24, pnpm 10 and Docker.

```sh
pnpm install
docker compose up -d        # Postgres on 127.0.0.1:54329, no password
cp .env.example .env        # then fill it in, see below
pnpm db:migrate
pnpm db:seed
pnpm dev                    # http://localhost:5173
```

`OPENAI_API_KEY` is optional. Without it, call notes are off and everything else works.

In `.env`, set `DATABASE_URL` and `TEST_DATABASE_URL` to `postgres://triage@localhost:54329/triage`, and choose any `DEMO_USER` and `DEMO_PASSWORD`. The browser asks for them when the page loads.

## Engineering choices

- **One TypeScript package:** React, shadcn/ui (Radix and Tailwind), react-hook-form and TanStack Query in `src/web`, Fastify in `src/server`, Drizzle on Postgres.
- **Rules are pure functions** in `src/domain`. ESLint stops that folder from importing React, Fastify or Drizzle.
- **Only the server evaluates the rules.** It returns reason codes with parameters, and the browser turns them into text from one file, `src/web/locales/en.ts`.
- **Lane, reasons and order are computed on every read** and never stored, so a label cannot contradict the facts under it. Only the confirmed plan and the history keep copies.
- **One update is one transaction:** facts, fit, next action, version and a history row are saved together or not at all.
- **Outdated copies are refused.** Each prospect has a version and the workspace a revision. A stale save gets a 409, the draft is kept, and the form sends only the fields that were edited, so a retry does not undo someone else's change.
- **Drafts outlive a change of prospect.** What is typed on one prospect is kept in the page while another is open, and marked in the list. It is lost on a reload, after the browser's own warning.
- **Validation lives on the server.** The form shows the server's refusal at each field instead of repeating the rules in the browser.
- **Call notes** are optional. A LangGraph graph (`src/server/notes`) asks an OpenAI model, through the OpenAI SDK, for facts with exact quotes, fixed code rejects a quote that is not in the note, and a second call checks that the quote states the fact. It suggests and never saves: a person puts each fact in the form. The lane always comes from the rules.
- **Preview and Compare** are computed by the server with the same rules as a save.
- **Login** is HTTP basic authentication on every `/api` route. The page shell holds no prospect data.

## What was tested

Last run on 2026-12-01, on macOS with Chromium.

| Command                 | What it covers                                                                                                | Result            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- | ----------------- |
| `pnpm verify`           | Lint, typecheck and unit tests: lanes, questions, order, the 30 and 31 day boundary, drafts, readiness, texts | 314 of 314 passed |
| `pnpm test:integration` | The API against Postgres: login on every route, all-or-nothing updates, conflicts, plan, history, Reset       | 83 of 83 passed   |
| `pnpm test:e2e`         | The Cedar walkthrough, queue and filters, prospect page, update form, plan, keyboard-only update, axe scan    | 53 of 53 passed   |
| `pnpm smoke`            | The deployed app: refused login, queue, save and reload, Reset                                                | 3 of 3 passed     |

The browser tests reset the database they run against before every test. `pnpm smoke` needs `PUBLIC_URL`, `DEMO_USER` and `DEMO_PASSWORD` in the environment, and it ends with a Reset. It was last run against the public URL above on 2026-12-01.

CI (`.github/workflows/ci.yml`) runs the first three on every push.

### Not tested

- Call notes with a real model. The tests use a stand-in, so they do not check the model's answers. Seven notes were tried by hand with the real model on 2026-11-30, through the graph: stated, negated, hedged, third-party, empty and prompt-injection notes. All gave the expected facts or none. That is a small sample.
- Screen readers with real users. The axe scan covers two pages and finds no serious or critical issue, which is not the same thing.
- Safari and Firefox.
- Load, and two people saving at the same moment beyond the conflict tests.
- Database failover and a slow first request after the database has been idle.

### Manual checklist

Run on the public URL by the agent, with a script in Chromium, on 2026-12-01. Row 5 included an invalid save and a reload. Reset afterwards.

| #   | Check                                                                            | Result | Date       | Checked by |
| --- | -------------------------------------------------------------------------------- | ------ | ---------- | ---------- |
| 1   | The page asks for a login, and shows no prospect before it                       | Passed | 2026-12-01 | Agent      |
| 2   | A wrong password is refused                                                      | Passed | 2026-12-01 | Agent      |
| 3   | The list shows Birch, Delta, Cedar, Fern, Elm, Alder in that order               | Passed | 2026-12-01 | Agent      |
| 4   | Cedar's decision window reads "Not asked", with no date                          | Passed | 2026-12-01 | Agent      |
| 5   | The Cedar walkthrough above, steps 1 to 8                                        | Passed | 2026-12-01 | Agent      |
| 6   | A filter with no matches names the filters, and Clear filters restores the queue | Passed | 2026-12-01 | Agent      |
| 7   | Replacing Delta with Fern is refused without a reason and saved with one         | Passed | 2026-12-01 | Agent      |
| 8   | With Cedar open in two tabs, the second save says "This prospect changed"        | Passed | 2026-12-01 | Agent      |
| 9   | Reset asks first, then shows the new sample day                                  | Passed | 2026-12-01 | Agent      |
| 10  | At a phone width the page does not scroll sideways                               | Passed | 2026-12-01 | Agent      |
| 11  | An update can be saved with the keyboard alone                                   | Passed | 2026-12-01 | Agent      |
| 12  | `pnpm smoke` passes against the public URL                                       | Passed | 2026-12-01 | Agent      |

## AI use

**What the agents produced.** The design, the requirements, the plan, the code, the tests and the draft of this README were written by Claude through Claude Code, working story by story with the quantum-loop plugin. Each story was accepted only after its commands ran and passed. Rules and validation are fixed code. The one feature that calls a model is the optional call note, described above.

**Another submission.** After the first version was finished, the owner noticed another public submission for the same exercise. The agent read its public page, and some features were added after seeing it: call notes, Compare, the preview, Defer, the buyer, window and slot filters, the No access status and the check on vague actions. None of its code was copied. A score was left out on purpose.

**What the agent reviews found.** Reviews of the design, requirements and plan found contradictions before any code was written, for example a conflict retry that would have undone another person's change. The first deployment failed because server imports lacked `.js` extensions. A final read of the code found a Reset that could deadlock with a save, a reason that explained nothing for the first prospect in a group, and plan slots that did not show their next action. Each fix has a test that failed first, except the import fix, whose guard test was added with it.

**Owner decisions.** The agent offered options with trade-offs, and I chose:

- **Unknowns compete for a slot.** Finding out who signs can be worth one of today's three. I decided against a held slot, against a neutral middle value, which is close to a made-up fact, and against parking unknowns in a list.
- **Cedar over Fern.** I chose three named lanes over the other two methods I was offered, knowing what it does here: Fern decides in 14 days, yet its budget is unconfirmed, so it sits behind Cedar's larger open question. The manager can disagree and record why.
- **No score,** and I kept it that way after seeing a submission that has one.
- **The rules suggest, a person decides.** Facts, judgment and rule output stay apart, and nobody edits the rule output.
- **An action goes out of date when the lane or the question changes,** so finished work cannot count as today's next action.
- **A database behind an API** rather than browser storage, with a basic login to keep strangers out, designed for one reviewer.
- **Kept small.** I asked for less engineering and more pre-built software, and left adding prospects out because the brief does not ask for it.
- **Interface.** I turned down the first table, a lane board and the Mantine components, and settled on one split view with shadcn/ui, 20% smaller than first built.
- **AI only suggests.** I first put AI last, if time was left. After seeing the other submission I asked for call notes, using the OpenAI SDK. No rule or check uses a model.

**Owner checks.** I logged in to the live site and saw the six prospects, ran the app locally through several rounds and sent back what did not work, and brought in a review of the deployed app. That review found three defects, now fixed with tests: the list and the open form disagreed, drafts were lost when switching prospects, and a confirmed plan could get stuck. I ran Cedar myself in the recorded video, on a local copy of the app: a vague next action was refused, the corrected one was saved, and afterwards the facts with their quotes, the reason, the lane and the next action were all there. The agent ran the checklist above on the live site.

## Limitations

- **Call notes** leave the app: pasting one sends it to OpenAI. Use fictional notes only. Calls are not limited beyond the login.
- **Shared data.** Everyone with the login sees and changes the same prospects.
- **Login guesses are not limited**, so the password must be long and random. There is no logout: close the browser.
- **Reset starts a new sample day** from the browser's date and clears the plan and the history, for everyone.
- Slots can be replaced but not reordered. A plan is shown in queue order.
- A refused fact names the fact, not the exact field inside it.
- English only. Dates are shown as `YYYY-MM-DD`.

## Next steps

- Record hours per opportunity, so the proposed metric can be computed.
- Limit login attempts, and add a logout.
- A workspace per reviewer, so visitors do not see each other's changes.
- Test with a screen reader, and in Safari and Firefox.
