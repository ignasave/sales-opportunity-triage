# PRD: Sales Opportunity Triage

**Date:** 2026-11-30
**Design:** [2026-11-30-sales-opportunity-triage-design.md](../docs/plans/2026-11-30-sales-opportunity-triage-design.md)
**Decisions:** [assumptions.md](../docs/assumptions.md) (D and A numbers)

No code exists yet. Every file path under `src`, `api`, `tests` or `.github` is `[NEW]`.

## 1. Introduction/Overview

A sales manager with two representatives can work three inbound opportunities today, and compares a spreadsheet with scattered notes to choose them. This app suggests three with inspectable reasons, lets the manager confirm or replace them, and lets a rep record what was learned and a concrete next action. Fixed rules decide. Nothing is a prediction.

## 2. Goals

- The six seeds produce Birch, Delta, Cedar as the suggestion, then Fern and Elm on Qualify and Alder on Hold.
- Every lane, position and suggestion shows its reasons.
- No unknown fact is given a value or causes Hold.
- An update, its action and its explanation are still shown after a reload.
- A reviewer completes the Cedar walkthrough on the public URL with only the login.

## 3. User Stories

Every story also has: **typecheck and lint pass**.

### US-001: Project scaffold
**Description:** As the owner, I want a checked TypeScript project so that every later change is verified.
- [ ] `pnpm verify` runs lint, typecheck and unit tests and exits 0
- [ ] `tsconfig` has `strict: true`; Node 24 and pnpm 10 are pinned in `package.json`
- [ ] ESLint fails on an import of `react`, `fastify` or `drizzle-orm` from `src/domain`
- [ ] CI runs `pnpm verify` on push
- [ ] Typecheck/lint passes

### US-002: Database schema and seed
**Description:** As a reviewer, I want seeded prospects so that I can start without importing data.
- [ ] A migration creates `workspace`, `prospects` and `changes` as in the design
- [ ] `pnpm db:migrate` and `pnpm db:seed` are separate commands, and seeding a database that has data exits non-zero without changing it
- [ ] The seed is one array matching the design's seeded-facts table and the brief's values
- [ ] The fact schema refuses a value unless status is `known`, and refuses `known` without a value and a source note
- [ ] A test with a seventh prospect in the array passes with no other code change (D35)
- [ ] Typecheck/lint passes

### US-003: Login, read and reset API
**Description:** As the owner, I want data behind a login so that strangers cannot change it.
- [ ] Every `/api` route returns 401 with `WWW-Authenticate: Basic` without valid credentials
- [ ] Credentials come only from environment variables, and the server refuses to start without them
- [ ] `GET /api/workspace` returns the sample day, revision and prospects
- [ ] `POST /api/reset` with a `YYYY-MM-DD` date restores the seed, sets the sample day, clears the plan and `changes`, and raises the revision and every prospect version, in one transaction
- [ ] `POST /api/reset` with `2026-02-30` returns 400 and changes nothing
- [ ] Integration tests run against Postgres in Docker and as a CI service
- [ ] Typecheck/lint passes

### US-004: Deployed slice
**Description:** As the owner, I want the thinnest version live so that hosting problems show early.
- [ ] A page at the public URL lists prospect names from the API after the browser's login prompt
- [ ] Reset works there, and the new revision is still shown after a reload
- [ ] Before login, the page shows no prospect name
- [ ] *Owner:* connect Vercel, accept Neon's terms and set the secrets
- [ ] Verify in browser (Chrome) that the prompt appears (D31)
- [ ] Typecheck/lint passes

### US-005: Lane and question rules
**Description:** As a manager, I want each prospect's type of work so that I know what the next hour would do.
- [ ] Order is Hold, then Advance, then Qualify, as in the design
- [ ] Seeds: Birch and Delta Advance; Cedar, Fern and Elm Qualify; Alder Hold
- [ ] Windows 0 and 30 are pressing, 31 is later, and an unknown window never gives Advance
- [ ] Each of the five questions is returned in its listed order, and Cedar's seed returns the combined "who and when" code
- [ ] A `known_missing` budget with an unknown buyer never gives Advance
- [ ] Strong fit with an `unclear` request gives Qualify, and with `unsupported` gives Hold
- [ ] Results are codes with parameters, not sentences (D37)
- [ ] Typecheck/lint passes

### US-006: Order, suggestion and reasons
**Description:** As a manager, I want three suggested opportunities with reasons so that I can defend the choice.
- [ ] Queue order is Advance ≤30 days (soonest, value), Qualify (strong or apparent before mixed, then value), Advance >30 days (soonest, value), Hold. Remaining ties are by name.
- [ ] The three orderings in the design are tested
- [ ] Raising only Cedar's value never puts it in Advance
- [ ] Fewer than three non-Hold prospects gives fewer suggestions, and Hold is never suggested
- [ ] Each prospect has a "why this position" reason, and each unsuggested one a "why not" reason
- [ ] `GET /api/workspace` includes lane, question, position, reasons and suggestion
- [ ] Typecheck/lint passes

### US-007: Record update endpoint
**Description:** As a rep, I want to save facts, fit and a next action together so that nothing is half recorded.
- [ ] `POST /api/prospects/:id/updates` takes the version, a role label and any of facts, fit with reason, or action
- [ ] An action missing text, owner or date returns 400 `INCOMPLETE_ACTION` listing each missing field, and saves nothing
- [ ] Text or a reason under 10 characters after trimming, an unknown owner, Feb 30 and a date before the sample day are refused. The sample day is accepted.
- [ ] A fit change without a reason returns 400 `REASON_REQUIRED`
- [ ] An outdated version returns 409 `VERSION_CONFLICT`. Repeating a saved request records one change.
- [ ] An update that changes nothing returns 400 `NO_CHANGE`. Re-sending the same action when its saved lane or question differs from the current one succeeds and updates both.
- [ ] Omitted fields are unchanged. A saved update raises the prospect version and the workspace revision.
- [ ] A saved action records the lane and question after the update. A null action removes it.
- [ ] A `changes` row holds before and after facts, fit, action, lane and position, and the response returns them
- [ ] If the `changes` insert fails, the prospect is unchanged
- [ ] Typecheck/lint passes

### US-008: Confirm plan endpoint
**Description:** As a manager, I want to confirm three choices so that the allocation is a recorded decision.
- [ ] `PUT /api/plan` takes the revision, a role label and up to three distinct prospects, at least as many as are suggested
- [ ] A prospect outside the suggestion without a reason returns 400 `REASON_REQUIRED`. Reordering the suggested three needs none.
- [ ] A Hold prospect is accepted with a reason
- [ ] An outdated revision returns 409 `VERSION_CONFLICT`, including one read before a prospect update. Confirming raises the revision.
- [ ] `GET /api/workspace` returns the plan with its reasons
- [ ] The plan and a `changes` row keep each slot's reasons, and a later fact change does not alter them
- [ ] Typecheck/lint passes

### US-009: Queue
**Description:** As a manager, I want a filterable queue so that I can see what deserves attention.
- [ ] Each row shows name, potential annual contract value, fit, window, buyer and budget status, lane, question and position
- [ ] An unknown window reads "Not asked" or "Asked, not confirmed", with no date
- [ ] Search by name, and filters by lane and fit
- [ ] No matches names the active filters and offers **Clear filters**
- [ ] **How this works** states the four ordering groups, the 30-day boundary, when value counts and how unknown buyers and dates are handled
- [ ] Loading and failed-load states are shown, the latter with **Try again**
- [ ] All interface text is in one English translation file (D36)
- [ ] Verify in browser, including a 390px width with no horizontal page scroll
- [ ] Typecheck/lint passes

### US-010: Inspect a prospect
**Description:** As a manager, I want facts, judgment and rule output apart so that I can challenge the result.
- [ ] Observed shows each fact's source note, and Judgment shows the current fit reason
- [ ] Sections **Observed**, **Judgment** and **Rule output** appear, with unknown facts first in Observed
- [ ] Rule output shows the lane, why or why not, any disqualifier and any "also ask", and says which facts or fit to revise
- [ ] `GET /api/workspace` includes history. History lists updates and plans with role, time and before and after
- [ ] A link opens the prospect by URL and survives a reload
- [ ] Verify in browser
- [ ] Typecheck/lint passes

### US-011: Record update form
**Description:** As a rep, I want one form so that I can save what I learned and what happens next.
- [ ] Facts, fit and action can be edited, and all inputs have visible labels
- [ ] Each refused field shows its own message, and focus moves to the first one
- [ ] After a save, a notice stays until dismissed with lane and position before and after
- [ ] The form sends only the fields the rep changed. After a 409 and re-save, a fact changed elsewhere and not edited in the draft keeps its latest value.
- [ ] On 409 the page says "This prospect changed. Your draft is kept.", shows the latest values in the read-only part, and the next save uses the latest version
- [ ] On a network failure it shows "Not saved" and **Try again**, and the draft remains
- [ ] The Manager/Rep switch is labeled as a simulation
- [ ] Verify in browser
- [ ] Typecheck/lint passes

### US-012: Today's plan
**Description:** As a manager, I want to confirm or replace the suggestion so that the final choice is mine.
- [ ] Three slots show "Suggested" or "Confirmed" and "Ready" or "Needs action", with a count of ready slots
- [ ] A slot is ready only with a complete action saved for its current lane and question. A test covers Cedar staying on Qualify while its question changes.
- [ ] An older action reads "Written for an earlier question" and offers **Keep**, which re-saves it
- [ ] **Replace** requires a reason
- [ ] A confirmed plan does not change when facts do; it shows "The suggestion now differs" and any slot's new lane
- [ ] A confirmed plan still shows its choices and reasons after a reload
- [ ] **Reset** asks for confirmation and then shows the new sample day
- [ ] Verify in browser
- [ ] Typecheck/lint passes

### US-013: Walkthrough tests
**Description:** As a reviewer, I want the walkthrough proven so that I can trust it.
- [ ] Playwright performs the README's Cedar steps, including Qualify with "What confirms the fit?" in between, queue 3 → 2, the saved action and a reload, after which Cedar's facts, fit reason, lane, reasons and action are all shown
- [ ] A test covers no matches and a refused action that keeps its draft
- [ ] One pass completes an update using only the keyboard
- [ ] An axe scan of the workspace and prospect pages has no serious or critical violations
- [ ] Typecheck/lint passes

### US-014: Release and README
**Description:** As a reviewer, I want a live app and an honest README so that I can judge it.
- [ ] `pnpm smoke` against the public URL checks refused login, login, save and reload, and Resets last
- [ ] The README follows the outline in the design and contains no password
- [ ] It includes a manual checklist with result fields left blank for the owner
- [ ] It says what is untested, and that Reset starts a new sample day
- [ ] *Owner:* make the repository public, run the checklist, Reset, record the walkthrough and submit
- [ ] Typecheck/lint passes

## 4. Functional Requirements

- FR-1: A fact's status shall be `known`, `known_missing` or `not_asked`, and only `known` shall carry a value.
- FR-2: The fact keys shall be `decision_maker`, `budget`, `decision_window` (integer 0–730 days) and `special_request` (text, plus `supported`, `unsupported` or `unclear`).
- FR-3: Fit shall be `strong`, `apparent`, `mixed` or `poor`.
- FR-4: Owners shall be `manager`, `rep_1` and `rep_2`.
- FR-5: Lane, question, reasons and order shall be computed on read and never stored except in the plan, in history, and as the lane and question an action was saved for.
- FR-6: A response reporting success shall be sent only after the transaction commits.
- FR-7: Value shall be labeled "potential annual contract value (USD)" wherever it is introduced.
- FR-8: The sample day shall change only on seed or Reset. Reset uses the browser's calendar date.
- FR-9: The server shall be the only place that evaluates the rules.
- FR-10: No code shall assume a fixed number of prospects.

## 5. Non-Goals (Out of Scope)

- CRM sync, email, forecasting, ML, real permissions, billing and multiple teams
- Adding, deleting or renaming prospects, or changing their value, in the interface
- Languages other than English
- Compare screen, login limit, logout and update IDs (D28, D31)
- Logging sales hours or computing the metric
- The optional AI feature (D32), which gets its own short spec only after US-014

## 6. Design Considerations

Follow the design's wireframe and Mantine components. Status is never shown by color alone.

## 7. Technical Considerations

React, Vite, Mantine, TanStack Query, react-i18next, Fastify with `@fastify/basic-auth`, Zod, Drizzle, Neon Postgres, Vercel.

**Risks**
- Login, API and database use much of the 3–5 hours. If short, cut the history view (US-010), then the axe scan.
- Vercel access is untested, Neon's terms need the owner, and the browser prompt is untested. US-004 comes early for this.
- Neon may be slow on the first request after idle. The loading state covers it.
- Fern is the case a reviewer will challenge. "Why not" and Replace answer it.
- Guesses at the password are not limited. It must be generated and long.

**Lifecycle**
- **First run:** seeded data and a suggestion, with "How this works" explaining the rules.
- **Returning:** the same data and sample day.
- **Update:** migrations run as a command before a deploy. Old data can be Reset, since it is synthetic.
- **Error recovery:** FR-6, US-007, US-009 and US-011.
- **Empty:** no matches (US-009), fewer than three suggestions (US-006), no action yet (US-012).
- **Uninstall:** N/A. Deleting the Vercel project and Neon database removes everything.

## 8. Success Metrics

- All acceptance criteria pass, and the deployed smoke run passes.
- **Proposed, not measured:** qualified conversations per sales hour, meaning conversations that settle a named unknown divided by hours reps log on triaged opportunities, comparing two weeks of the current process with two weeks of use. The app does not record hours, so it cannot compute this.

## 9. Open Questions

- The deadline's time zone (A1). Submit well before it.
- Whether the saved Vercel login works (US-004).
