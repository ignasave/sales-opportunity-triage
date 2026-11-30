# Challenge brief

The exercise exactly as given, read from the challenge page on 2026-11-30. Nothing between the rules below is edited. Our own reading of it is in [assumptions.md](assumptions.md).

Submission window: 2 days. Deadline: 12/2/2026, 3:54:23 PM as displayed on the page, which names no time zone.

---

Sales opportunity triage

Aim for 3–5 focused hours.

Submission window: 2-day, starting at confirmed Start.

Links: Public prototype URL, Recording URL (optional), Public repository URL.

Customer, users and situation Your fictional customer sells subscription software to business operations teams. The buyer of your tool is the head of sales. Its primary user is a sales manager with two representatives and time to work only three inbound opportunities today. A representative records follow-up information; you can simulate both roles in one interface. Today they compare a spreadsheet with scattered qualification notes.

The problem is choosing a useful next action, not simply chasing the largest deal. Help the manager explain where limited sales time should go, then let a rep update what is known. Success means a defensible allocation and a concrete next action; a high score alone is not an outcome.

Starting cases Seed these six fictional prospects. Values are potential annual contract values in USD, not revenue already won; buying timelines are relative to the sample day.

Alder: $120,000, poor fit, needs an unsupported regulated workflow, six months.
Birch: $24,000, strong fit, buyer confirmed, wants to decide within 14 days.
Cedar: $70,000, apparent fit, decision maker and buying date unknown.
Delta: $45,000, strong fit, budget confirmed, decision in 30 days.
Elm: $90,000, mixed fit, requests a custom integration, decision in 60 days.
Fern: $18,000, strong fit, budget not confirmed, decision in 14 days. These are competing cases, not a required ordering. Choose a small, explainable prioritization method and separate observed facts from your interpretation.

Core workflow to build

Open a queue with enough company, value, fit, timeline and qualification context to decide what deserves attention. Make the prioritization reasons inspectable.
Compare or inspect a prospect, including missing information and disqualifiers.
Record a qualification change and a specific next action with an owner and follow-up date; reflect the new information in the queue where appropriate.
Confirm the saved change and retain the prospect, action and explanation after a reload. Provide a useful no-matches state when filtering the queue.

Decisions and checks we want to see Explain deal value versus fit, readiness and time-to-close. Do not automatically reject an unknown buyer or treat a missing date as a real deadline. Show why your rule handles those cases and how a user can challenge or revise the information. Check an incomplete next action, an unknown timeline and a qualification change that affects your prioritization. In the README, describe a short walkthrough from Cedar's unknown buyer to a newly qualified state and a persisted next action. A proposed metric could track qualified conversations per sales hour; explain how it would be measured rather than claiming an improvement.

Outside scope No CRM sync, actual emails, forecasting engine, real permissions or ML model.

Shared scope and delivery Aim for 3–5 focused hours within the 48-hour submission window. Build one small, finished workflow, not a full enterprise product. Choose any stack. AI tools and coding agents are encouraged; explain their contribution, your changes and your personal checks. An AI feature, predictive model or paid external API is optional. Simple, explainable rules are sufficient. No prior industry expertise is expected.

Use the fictional scenario and sample cases as a starting point. You may clarify assumptions, add records or simplify secondary details, but retain the competing priorities and incomplete information. State your rules and assumptions so a reviewer can distinguish an intentional product decision from an implementation error. There is no prescribed ranking or visual layout. Do not turn missing information into a fabricated fact or present a rule-based score as a prediction.

Provide a public, deployed prototype and a public repository. A reviewer should be able to open the app, explore seeded records and complete the core workflow without importing data or configuring external services. Include the useful context, an understandable decision/action and visible confirmation. Handle a meaningful exception and an empty or no-matching-results state. Use readable hierarchy, labeled controls, keyboard-accessible actions and clear validation. Prioritize a usable core experience over extra screens or elaborate branding.

Changes must survive a page reload; browser storage is acceptable if explained. Authentication, real multi-user permissions, billing, integrations and production- scale infrastructure are outside scope. You may simulate a second actor or an approval; clearly label the simulation. If login is present, provide demo-only credentials in submission notes. Use synthetic data, never real customer records, production passwords or API secrets. A short walkthrough recording is optional.

README and verification Briefly explain the buyer, primary user, business outcome, workflow replaced, important trade-off, one proposed success metric and what you deliberately left out. Explain how you would measure the metric; do not claim actual revenue, savings or customer research that the prototype has not demonstrated.

Include local setup, key engineering choices, what you tested, known limitations and next steps. Provide a short reviewer walkthrough using the seeded cases. Check the deployed core flow, saved changes after reload, invalid input and the important rule/calculation boundaries. Relevant automated checks are welcome; a concise, reproducible manual checklist is also useful. State what remains untested. We review the working product, product judgment, engineering judgment, verification and ownership, not code volume or the number of tools used.

---

## Submission form

| Field | Required |
| --- | --- |
| Public prototype URL (HTTPS) | Yes |
| Recording URL | Optional on the form; we intend to provide one |
| Public repository URL (HTTPS) | Yes |
| Notes or demo credentials | Optional |
| AI tools and verification | Yes |
