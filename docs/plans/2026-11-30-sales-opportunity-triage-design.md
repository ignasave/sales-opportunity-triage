---json
{
  "userIntent": {
    "text": "We need to do a new coding challenge, take inspiration in my desitions for code quality in: ~/Documents/Projects/lomi-labs and https://github.com/ignasave/pentice-booking-confirmation this is the exercise. the output need to have a public prototype url, recording, publict repository notes or demo credentials and AI tools and verification. Deadline: 12/2/2026, 3:54:23 PM · 48 hours remaining\nYour exercise\n\nSales opportunity triage\nAim for 3–5 focused hours.\n\nSubmission window: 2-day, starting at confirmed Start.\n\nLinks: Public prototype URL, Recording URL (optional), Public repository URL.\n\nCustomer, users and situation Your fictional customer sells subscription software to business operations teams. The buyer of your tool is the head of sales. Its primary user is a sales manager with two representatives and time to work only three inbound opportunities today. A representative records follow-up information; you can simulate both roles in one interface. Today they compare a spreadsheet with scattered qualification notes.\n\nThe problem is choosing a useful next action, not simply chasing the largest deal. Help the manager explain where limited sales time should go, then let a rep update what is known. Success means a defensible allocation and a concrete next action; a high score alone is not an outcome.\n\nStarting cases Seed these six fictional prospects. Values are potential annual contract values in USD, not revenue already won; buying timelines are relative to the sample day.\n\nAlder: $120,000, poor fit, needs an unsupported regulated workflow, six months.\nBirch: $24,000, strong fit, buyer confirmed, wants to decide within 14 days.\nCedar: $70,000, apparent fit, decision maker and buying date unknown.\nDelta: $45,000, strong fit, budget confirmed, decision in 30 days.\nElm: $90,000, mixed fit, requests a custom integration, decision in 60 days.\nFern: $18,000, strong fit, budget not confirmed, decision in 14 days. These are competing cases, not a required ordering. Choose a small, explainable prioritization method and separate observed facts from your interpretation.\nCore workflow to build\n\nOpen a queue with enough company, value, fit, timeline and qualification context to decide what deserves attention. Make the prioritization reasons inspectable.\nCompare or inspect a prospect, including missing information and disqualifiers.\nRecord a qualification change and a specific next action with an owner and follow-up date; reflect the new information in the queue where appropriate.\nConfirm the saved change and retain the prospect, action and explanation after a reload. Provide a useful no-matches state when filtering the queue.\nDecisions and checks we want to see Explain deal value versus fit, readiness and time-to-close. Do not automatically reject an unknown buyer or treat a missing date as a real deadline. Show why your rule handles those cases and how a user can challenge or revise the information. Check an incomplete next action, an unknown timeline and a qualification change that affects your prioritization. In the README, describe a short walkthrough from Cedar's unknown buyer to a newly qualified state and a persisted next action. A proposed metric could track qualified conversations per sales hour; explain how it would be measured rather than claiming an improvement.\n\nOutside scope No CRM sync, actual emails, forecasting engine, real permissions or ML model.\n\nShared scope and delivery Aim for 3–5 focused hours within the 48-hour submission window. Build one small, finished workflow, not a full enterprise product. Choose any stack. AI tools and coding agents are encouraged; explain their contribution, your changes and your personal checks. An AI feature, predictive model or paid external API is optional. Simple, explainable rules are sufficient. No prior industry expertise is expected.\n\nUse the fictional scenario and sample cases as a starting point. You may clarify assumptions, add records or simplify secondary details, but retain the competing priorities and incomplete information. State your rules and assumptions so a reviewer can distinguish an intentional product decision from an implementation error. There is no prescribed ranking or visual layout. Do not turn missing information into a fabricated fact or present a rule-based score as a prediction.\n\nProvide a public, deployed prototype and a public repository. A reviewer should be able to open the app, explore seeded records and complete the core workflow without importing data or configuring external services. Include the useful context, an understandable decision/action and visible confirmation. Handle a meaningful exception and an empty or no-matching-results state. Use readable hierarchy, labeled controls, keyboard-accessible actions and clear validation. Prioritize a usable core experience over extra screens or elaborate branding.\n\nChanges must survive a page reload; browser storage is acceptable if explained. Authentication, real multi-user permissions, billing, integrations and production- scale infrastructure are outside scope. You may simulate a second actor or an approval; clearly label the simulation. If login is present, provide demo-only credentials in submission notes. Use synthetic data, never real customer records, production passwords or API secrets. A short walkthrough recording is optional.\n\nREADME and verification Briefly explain the buyer, primary user, business outcome, workflow replaced, important trade-off, one proposed success metric and what you deliberately left out. Explain how you would measure the metric; do not claim actual revenue, savings or customer research that the prototype has not demonstrated.\n\nInclude local setup, key engineering choices, what you tested, known limitations and next steps. Provide a short reviewer walkthrough using the seeded cases. Check the deployed core flow, saved changes after reload, invalid input and the important rule/calculation boundaries. Relevant automated checks are welcome; a concise, reproducible manual checklist is also useful. State what remains untested. We review the working product, product judgment, engineering judgment, verification and ownership, not code volume or the number of tools used.",
    "timestamp": "2026-11-30T19:21:06Z",
    "source_message_id": null
  },
  "userClarifications": []
}
---

# Design: Sales Opportunity Triage

**Date:** 2026-11-30
**Status:** Approved
**Approach:** Lanes, each with its own question

Decision numbers (D1, A1…) refer to [assumptions.md](../assumptions.md). The exercise is in [challenge.md](../challenge.md).

## Overview

**What we're building.** A small web app that helps a sales manager choose three inbound opportunities to work today and leave each with a concrete next action. It replaces comparing a spreadsheet with scattered qualification notes.

**Who it's for.** The buyer is the head of sales, who needs to see why time went where it did. The primary user is the sales manager. Representatives record what they learn. One demo login covers both, with a switch labeled as a simulation.

**How it decides.** Reps record observed facts, people judge fit, and fixed rules suggest Advance, Qualify or Hold with reasons. The rules suggest three opportunities. The manager commits the plan and can replace a suggestion with a written reason. Committing keeps a copy of the explanation as it stood, so later facts can't rewrite why a decision was made.

**Outcome.** A slot counts only when it has a specific action, an owner and a follow-up date. Nothing is presented as a prediction, and value is always called potential annual contract value.

**Proposed metric.** Qualified conversations per sales hour: conversations that settle a named unknown, divided by hours reps log on triaged opportunities. We'd compare two weeks of the current spreadsheet process with two weeks of use. The app records settled unknowns but not hours, so it can't compute the metric, and we claim no improvement.

**Main trade-off.** Three explainable lanes instead of a finer score. Fern's 14-day window doesn't outrank Cedar's open question while Fern's budget is unconfirmed, and the manager can disagree.

**Left out.** CRM sync, email, forecasting, ML, real permissions, multiple teams and analytics.

## Prioritization Method

Applied in this order, first match wins. For the buyer and the budget, `known` means **confirmed**, in the words as stated, with a name or amount optional. "Asked, not confirmed" is `known_missing`, so recording "no budget" cannot promote a deal.

- **Hold:** a disqualifier or poor fit (Alder).
- **Advance:** strong fit, a stated decision window, and the buyer *or* budget confirmed (Birch, Delta). The other fact is shown as "also ask".
- **Qualify:** everything else, with its question named (Cedar, Fern, Elm).

**How it works:** each lane is ordered by what matters to it, then the slots fill from the top.
1. **Advance, stated decision within 30 days:** soonest first, then value. *Is time running out on something ready?*
2. **Qualify:** strong or apparent fit before mixed, then value. *How much depends on the answer?*
3. **Advance, later than 30 days:** soonest first.
4. **Hold:** never suggested.

```
Start           1 Birch    2 Delta    3 Cedar (qualify)  │ Fern, Elm │ Alder
Cedar qualified*  1 Birch    2 Cedar    3 Delta            │ Fern, Elm │ Alder
Fern's budget ok**  1 Birch    2 Fern     3 Delta            │ Cedar, Elm │ Alder
```
<sub>* Buyer confirmed, decision in 21 days, fit revised to strong with a reason. ** From the start, without the Cedar change.</sub>


**The question shown on Qualify** is the first that applies. A missing date and an unconfirmed buyer combine into "Who signs, by when?"
1. Special request unclear: "Can we support it?"
2. Decision window missing: "When will they decide?"
3. Buyer and budget both unconfirmed: "Who signs, and is there budget?"
4. Fit apparent: "What confirms the fit?"
5. Fit mixed: "What would make this a strong fit?"

**Seeded facts.** Anything not listed is `not_asked`.

| Prospect | Fit | Buyer | Budget | Window | Special request |
| --- | --- | --- | --- | --- | --- |
| Alder | poor | | | six months (180 days) | regulated workflow, `unsupported` |
| Birch | strong | confirmed | | within 14 days | |
| Cedar | apparent | | | | |
| Delta | strong | | confirmed | 30 days | |
| Elm | mixed | | | 60 days | custom integration, `unclear` (A9) |
| Fern | strong | | `known_missing` | 14 days | |

The 30-day line is a named constant with boundary tests at 30 and 31 days.

## User Experience

**Screens:** Workspace (plan and queue) and Prospect. The browser shows its own login prompt.

```
Triage   Sample day: Mon Nov 30 (frozen)    Acting as [Manager|Rep] simulated
┌ Today's plan · 1 of 3 ready ───────────────────────────────────────────────┐
│ 1 Birch  ADVANCE  ✓ action   2 Delta  ADVANCE  ! needs action              │
│ 3 Cedar  QUALIFY  ! needs action                        [Confirm choices]  │
└────────────────────────────────────────────────────────────────────────────┘
 Search [      ]  Type [All]  Fit [All]                          How this works
 Cedar  $70,000  apparent  date: not asked  QUALIFY  "Who signs, by when?"
     ▸ Why: 1st in Qualify. Apparent fit; largest value among strong or apparent.
```

**Manager flow.** Review the suggestions, and open **Why** or **Why not** on any row. **Replace** requires a reason of at least 10 characters. Reordering needs no reason. **Confirm choices** records the three and the reasons, shown in queue order. Each slot reads "needs action" until its action is complete. If a prospect changes lane or question, its action is marked "Written for an earlier question" and does not count as ready until it is kept or replaced.

**Rep flow.** Prospect groups **Observed**, **Judgment** and **Rule output**, with missing facts first. One **Record update** form covers facts with a source note, fit (a change needs a reason) and the next action: text, owner (manager, Rep 1 or Rep 2) and follow-up date. Facts can be saved without an action, but a partial action is refused, with each missing field named.

**After saving.** A persistent notice says what changed, such as "Cedar saved: Qualify → Advance, queue 3 → 2". A confirmed plan doesn't change by itself. It shows "The suggestion now differs" and the manager decides. The history lists every change.

**Other states.** No matches names the active filters and offers **Clear filters**. Conflict, failed save and loading have their own messages. All controls have labels, errors move focus to the first invalid field, and status is never shown by color alone.

## Data Model

Three Postgres tables through Drizzle. Zod schemas validate every request, and the types are shared with the web app.

| Table | Holds |
| --- | --- |
| `workspace` | One row: sample day, seeded time, revision and the plan (JSON): for each position 1–3, the chosen prospect, suggested prospect, override reason and explanation copy |
| `prospects` | Name, potential ACV in whole USD, fit, fit reason, facts (JSON, each with status, value, source note, recorded by and time), current next action (JSON: text, owner, follow-up date, lane and question it was saved for), version |
| `changes` | Append-only between Resets: prospect if any, kind (update or plan), role, summary, and before and after (JSON: facts, fit and reason, action, lane, queue position, or the full plan with its explanations) |

**Fact keys.** `decision_maker`, `budget`, `decision_window` (days from the sample day, plus the words as stated) and `special_request` (text, plus `supported`, `unsupported` or `unclear`).

**Fact status.** `known`, `known_missing` or `not_asked`. The schema allows a value only when the status is `known`, so a missing date can't hold a placeholder.

**Never stored as data.** Lane, reasons and queue order are computed from facts and fit on every read. Only the plan and the change log keep copies, as records of what was shown.

**One update, one transaction.** Facts, fit, next action, version increment and change entry save together or not at all.

**Constraints.** Positions are 1–3, and a prospect appears once in a plan. A reason is required for each chosen prospect outside the suggested three, whatever the order. Follow-up dates are calendar dates on or after the sample day. Value is a positive integer.

**Reset** replaces everything with the seed in one transaction and starts a new sample day. Every update, plan confirmation and Reset raises the workspace revision, and Reset never lowers it or a prospect version, so an old tab can't overwrite the new data.

## Architecture

One TypeScript package, deployed to Vercel as a static React app plus one Fastify function, on one address.

```
Browser: React + TanStack Query
   │  /api/*  (basic login)
   ▼
routes ──► domain (pure rules)
   │
   ▼
 store (Drizzle) ──► Neon Postgres
```

```
src/domain      lanes, reasons, questions, suggestion, validation
src/contracts   Zod schemas and calendar dates, shared by both sides
src/server      routes, store
src/web         queue/  plan/  prospect/
api/index.ts    Vercel entry       tests/e2e   Playwright
```

**Boundaries.** ESLint stops `domain` from importing React, Fastify or Drizzle. The rules run on the server only, and the browser displays the reasons it receives. Routes call a small store module, with no ports or use-case layer. A single package replaces lomi's workspaces.

**Endpoints.** `GET /workspace`, `POST /prospects/:id/updates`, `PUT /plan` (with the revision the manager saw) and `POST /reset`. Errors use stable codes such as `VERSION_CONFLICT`, `INCOMPLETE_ACTION` and `REASON_REQUIRED`.

**Login.** `@fastify/basic-auth` protects every API call, and the browser shows its own prompt. The public page shell holds no prospect data. The demo password is long and random, kept as a hosting secret. There is no logout button, and repeated guesses are not limited. The role switch is sent as a label for the history and grants nothing.

**Pre-built software (D30).** Mantine for the interface, forms, notices and dates, TanStack Query, Zod, Drizzle, date-fns, and axe for Playwright. The lane rules are our own code, because they are what is being judged.

**Optional AI, last (D32).** Paste notes and get suggested facts, each quoting its passage. Nothing is saved until the rep accepts it, and the rules never depend on a model. One LangChain structured-output call, with Langfuse tracing if useful. Started only once the core is deployed and verified. Without a key the feature is hidden.

**Delivery.** First a deployed slice with login, one read and one save, so hosting problems show early. Commits follow Conventional Commits. CI runs lint, typecheck, unit, Postgres integration and browser tests. Migrations and the first seed run as explicit commands, never on a request, and Vercel deploys from `main`.

## Edge Cases & Error Handling

**Rules**

| Case | Behavior |
| --- | --- |
| Buyer not asked | Never causes Hold. Qualify, unless the budget is confirmed, in which case it becomes an "also ask". |
| Timeline unknown | Qualify, shown as "Not asked". It can't enter an Advance lane or count as urgent or late. |
| Decision in 30 or 31 days | 30 is pressing, 31 is later. 0 (today) is valid. |
| Special request `unclear` | Qualify, even with strong fit: "Can we support it?" *(new, D24)* |
| Special request `unsupported`, or poor fit | Hold with the reason. Revising the fact or fit lifts it. |
| Mixed fit, nothing else missing | Qualify: "What would make this a strong fit?" |
| Equal window and value | Alphabetical, and the reason says so. |
| Fewer than three candidates | Slots stay empty and say why. Hold never fills them. |
| Manager picks a Hold | Allowed with a reason, and the disqualifier stays visible. |
| A fact changed after the manager loaded the plan | Confirm is refused with a 409 and the new suggestion is shown. |
| All three action fields emptied | The action is removed, with a history entry. |
| Apparent fit, nothing else missing | Qualify: "What confirms the fit?" |
| Planned prospect changes lane | The slot keeps its copy and shows "Now Hold" or similar. |

**Input.** Action text of at least 10 characters after trimming, an owner from the list, and a real date on or after the sample day. Spaces, Feb 30 and past dates are refused. A known fact needs a value and a source note. Drafts survive every error.

**Failures**

| Failure | Behavior |
| --- | --- |
| Outdated copy of a prospect or plan | 409. The draft stays, and the latest values appear in the read-only part of the page (D38). |
| Network or database failure | "Not saved" and **Try again**. No success is shown before the server confirms. |
| Retry after a lost response | The version check refuses the repeat with a 409, which shows the saved values. Nothing is recorded twice. |
| Login refused | The API refuses the call and no data is shown. |
| Reset | Asks for confirmation, then shows the new sample day. |

## Testing Strategy

We test hardest where a mistake would mislead a manager or lose their work.

| Layer | What it proves |
| --- | --- |
| **Domain** (Vitest) | The six seeds give Birch, Delta, Cedar, then Fern, Elm on Qualify and Alder on Hold. Boundaries at 0, 30 and 31 days. An unknown never leads to Hold, and an unknown decision window always prevents Advance. Both scenarios in the prioritization method. Raising only Cedar's value never moves it into Advance. Reasons match the facts. Each question in order. Cedar with buyer and date but apparent fit stays on Qualify. An unconfirmed budget cannot satisfy Advance. |
| **Contracts** | Incomplete actions (each field alone), Feb 30, the day before the sample day, blank reasons. |
| **Integration** (Postgres in Docker) | Update is all or nothing, conflict returns 409, a repeated update is recorded once, a stale plan is refused, Reset restores the seed, and every endpoint needs a login. |
| **Browser** (Playwright) | Login, qualify Cedar, save an action, reload, everything retained. No matches and a refused action that keeps its draft. One keyboard-only pass and one axe scan. |

**The main e2e** follows the README walkthrough word for word, so the two can't drift apart.

**Deployed check.** A Playwright smoke run against the public URL covers login, save, reload and a refused login, and ends with Reset. A short manual checklist in the README records date, result and who ran it. Your personal checks stay blank until **you** run them, because the submission asks for yours.

**AI record.** A README section lists what the agent produced, what you decided or changed, and what you verified.

**Left untested, and stated:** screen readers with real users, load, Safari and Firefox unless run, and database failover.

**Recording.** A 2–3 minute walkthrough. I can capture the browser automatically, and narration would be yours.

## README outline

Buyer, primary user, outcome and workflow replaced. Trade-off, metric and what was left out. Rules, with a link to assumptions. Local setup. Engineering choices. What was tested, what was not, and the manual checklist. AI use. Limitations and next steps.

**Cedar walkthrough**, also the main browser test: open Cedar (Qualify, third, "Who signs, by when?"). Record the buyer as confirmed and the window as 21 days, with a source note. Cedar stays on Qualify with "What confirms the fit?" Revise fit to strong with a reason. Cedar moves to Advance, queue 3 → 2. Record a next action with an owner and date. Reload, and everything is still there.

## Open Questions
- The saved Vercel login has not been tested. Neon's terms must be accepted by the owner.
- The deadline's time zone is not shown on the challenge page (A1).
- Whether the personal challenge link belongs in the public repository (D3). It is git-ignored for now.
- Scope risk: a login, an API and a database (D8, D10) use a large share of the 3–5 hours. If time runs short, cut the history view first, then the axe scan.

## Next Steps
Run `/quantum-loop:ql-spec` to generate a formal Product Requirements Document from this design.
