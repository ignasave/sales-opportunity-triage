# Sales opportunity triage

A small web app for a sales manager who can work three inbound opportunities today. Fixed rules suggest three with reasons that can be inspected. The manager confirms or replaces them, and a rep records what was learned and a concrete next action.

- **Prototype:** https://sales-opportunity-triage-one.vercel.app
- **Video walkthrough (7:56):** https://youtu.be/PeKD36Wyhr0, recorded on a local copy
- **Demo login:** in the private submission notes, never in this repository
- **The exercise, in our words:** [docs/challenge.md](docs/challenge.md)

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
| `pnpm verify`           | Lint, typecheck and unit tests: lanes, questions, order, the 30 and 31 day boundary, drafts, readiness, texts | 316 of 316 passed |
| `pnpm test:integration` | The API against Postgres: login on every route, all-or-nothing updates, conflicts, plan, history, Reset       | 83 of 83 passed   |
| `pnpm test:e2e`         | The Cedar walkthrough, queue and filters, prospect page, update form, plan, keyboard-only update, axe scan    | 56 of 56 passed   |
| `pnpm smoke`            | The deployed app: refused login, queue, save and reload, Reset                                                | 3 of 3 passed     |

The browser tests reset the database they run against before every test. `pnpm smoke` needs `PUBLIC_URL`, `DEMO_USER` and `DEMO_PASSWORD` in the environment, and it ends with a Reset. It was last run against the public URL above on 2026-12-01.

CI (`.github/workflows/ci.yml`) runs the first three on every push.

### Manual checklist

Run on the public URL by the agent, with a script in Chromium, on 2026-12-01. Row 5 included an invalid save and a reload. Reset afterwards.

| #   | Check                                                                            | Result | Date       |
| --- | -------------------------------------------------------------------------------- | ------ | ---------- |
| 1   | The page asks for a login, and shows no prospect before it                       | Passed | 2026-12-01 |
| 2   | A wrong password is refused                                                      | Passed | 2026-12-01 |
| 3   | The list shows Birch, Delta, Cedar, Fern, Elm, Alder in that order               | Passed | 2026-12-01 |
| 4   | Cedar's decision window reads "Not asked", with no date                          | Passed | 2026-12-01 |
| 5   | The Cedar walkthrough above, steps 1 to 8                                        | Passed | 2026-12-01 |
| 6   | A filter with no matches names the filters, and Clear filters restores the queue | Passed | 2026-12-01 |
| 7   | Replacing Delta with Fern is refused without a reason and saved with one         | Passed | 2026-12-01 |
| 8   | With Cedar open in two tabs, the second save says "This prospect changed"        | Passed | 2026-12-01 |
| 9   | Reset asks first, then shows the new sample day                                  | Passed | 2026-12-01 |
| 10  | At a phone width the page does not scroll sideways                               | Passed | 2026-12-01 |
| 11  | An update can be saved with the keyboard alone                                   | Passed | 2026-12-01 |
| 12  | `pnpm smoke` passes against the public URL                                       | Passed | 2026-12-01 |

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

- **Call notes** leave the app: pasting one sends it to OpenAI. Use fictional notes only. The key has its own project with a $5 monthly limit. Beyond that, calls are not limited per visitor.
- **Shared data.** Everyone with the login sees and changes the same prospects.
- **Login guesses are not limited**, so the password must be long and random. There is no logout: close the browser.
- **Reset starts a new sample day** from the browser's date and clears the plan and the history, for everyone.
- Slots can be replaced but not reordered. A plan is shown in queue order.
- A refused fact names the fact, not the exact field inside it.
- English only. Dates are shown as `YYYY-MM-DD`.

## Next steps

In this order. The first two decide whether the tool is worth building on.

1. **Watch real use.** Two weeks with one manager and two reps: where they swap a suggestion, and the reason they give. Those reasons say which rule is wrong.
2. **Measure the metric.** Record the hours spent per opportunity, so qualified conversations per sales hour can be computed against a baseline.
3. **Add and import prospects.** Start with a spreadsheet import, because that is what the team has today. A CRM sync comes later.
4. **Show due follow-ups** on the day they fall, so a next action does not end when it is saved.
5. **Let a manager edit the rules** that are numbers today, such as the 30 days and the three slots, with a preview of what would move and an entry in the history.

## How the system design would improve

The design fits one team, six prospects and a demo login. This is what would change, and what would make it worth doing.

| Today                                                                         | Where it stops working                                                                    | Improvement                                                                                                                                                                            |
| ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One shared login, and the role is chosen in the browser                       | More than one real user: the history cannot prove who did what                            | Sign-in through an identity provider, with the person and role taken from the session and checked on the server                                                                        |
| One workspace for everyone                                                    | Two teams, or two reviewers at once                                                       | A workspace id on every table, enforced by row-level security in Postgres                                                                                                              |
| Every save updates the single workspace row and its revision                  | Many people saving at once queue behind each other, and any save makes a plan out of date | Lock only the prospect and keep a revision per plan, so a plan is refused only when one of its own facts changed                                                                       |
| Every read loads the whole history, and loads and ranks all prospects         | Thousands of prospects                                                                    | Page the history, filter in the database, and keep the lane and order as a copy that is rebuilt on a change. The rules stay the source, and a copy names the rule version it came from |
| Facts are one JSON column                                                     | Reports across prospects, or asking what was known on a past date                         | One row per fact, with who recorded it, its source and from when it held                                                                                                               |
| The rules have no version                                                     | A rule changes, and an old plan no longer explains itself                                 | A version on the rule set, stored with every plan. Old plans can be replayed, and a new version compared with past choices before it is used                                           |
| The history is written in the same transaction, and Reset clears it           | An audit, or another system that needs the changes                                        | An append-only log kept apart, and an outbox table that feeds reminders and a CRM. A failed delivery is retried and cannot undo a save                                                 |
| A call note is read inside the request, up to 45 seconds a call and one retry | Slow answers, retries and cost                                                            | A queue with a job per note, a limit per person, and stored results by note, so the same note is not paid for twice                                                                    |
| The model's answers were tried by hand                                        | A new model or prompt                                                                     | A fixed set of labeled notes that runs before each change and blocks a drop in accuracy. A person still accepts each fact                                                              |
| Errors are seen when someone reports them                                     | Anyone depends on it                                                                      | Request ids, error tracking, and alerts on failed saves, 409 rates and model spend                                                                                                     |

**What I would keep:** the rules as pure functions, the server as the only place that evaluates them, reasons computed from facts, and a person accepting what a model suggests. Each change above can be made behind those without touching them.

**What I would not do yet:** split this into services, or add a cache or event bus. One app and one Postgres database cover a team this size, and each of those adds ways to show a manager an outdated queue.
