---
stage: spec
timestamp: 2026-11-30T19:40:05Z
sha: 71346ce
decided: ["14 stories, deployed slice (US-004) before the rules","D35 seed array, no fixed count, no add feature","D36 one English translation file","D37 reason codes with parameters (proposed)","D38 conflict keeps draft, latest values read-only","D39 sample day at seed or Reset, browser date (date proposed)","D40 no has-unknowns filter (proposed)","D3: challenge link stays git-ignored","D41 action out of date on lane or question change"]
rejected: ["Adding prospects in the UI: not asked for","Newer values beside each field: more work","Sample day at first login: ambiguous with shared data","AI story: separate spec after US-014 (D32)"]
risks: ["Time: login, API and database; cut history, then axe","Vercel, Neon and browser prompt untested: US-004 early","Neon cold start","Fern will be challenged","Password guesses not limited"]
files: ["tasks/prd-sales-opportunity-triage.md"]
remaining: ["A1 deadline time zone","Vercel login untested"]
---

PRD narrows only optional parts of the brief. No quantum.json yet: copy userIntent from the design doc front matter. Review: 6 findings, all resolved.
