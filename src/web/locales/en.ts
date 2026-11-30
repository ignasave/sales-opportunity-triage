/** All interface text lives here (D36). */
export const en = {
  app: {
    title: 'Triage',
    sampleDay: 'Sample day: {{day}} (frozen)',
    revision: 'Revision',
    loading: 'Loading the prospects…',
    loginNeeded: 'Log in to see the prospects.',
    loadFailed: 'The prospects could not be loaded.',
    tryAgain: 'Try again',
    reset: 'Reset',
    close: 'Close',
  },
  queue: {
    title: 'Queue',
    empty: 'There are no prospects yet.',
    search: 'Search by name',
    lane: 'Lane',
    fit: 'Fit',
    all: 'All',
    noMatches: 'No prospects match: {{filters}}.',
    clearFilters: 'Clear filters',
    why: 'Why',
    whyNot: 'Why not',
    column: {
      name: 'Prospect',
      value: 'Potential annual contract value (USD)',
      fit: 'Fit',
      window: 'Decision window',
      buyerBudget: 'Buyer and budget',
      lane: 'Lane',
      question: 'Question to answer',
      position: 'Queue position',
      why: 'Reasons',
    },
    filterBy: {
      search: 'name contains "{{search}}"',
      lane: 'lane is $t(lane.{{lane}})',
      fit: 'fit is $t(fit.{{fit}})',
    },
  },
  how: {
    title: 'How this works',
    intro:
      'Fixed rules place each prospect in a lane and order the queue. Nothing here is a prediction. The three slots for today fill from the top of the queue.',
    groupsTitle: 'The queue has four groups, in this order:',
    groups: [
      'Advance, stated decision within 30 days: the soonest decision first, then the higher potential annual contract value.',
      'Qualify, with its open question named: strong or apparent fit before mixed, then the higher value.',
      'Advance, stated decision later than 30 days: the soonest decision first, then the higher value.',
      'Hold, for a poor fit or an unsupported request: never suggested.',
    ],
    boundary:
      'The 30-day boundary: a decision stated for day 30 is still pressing, and day 31 is later.',
    value:
      'When value counts: only inside a group, after the decision date (Advance) or the fit (Qualify). A larger value never moves a prospect into another group.',
    unknowns:
      'Unknown buyers and dates: an unknown is never given a value and never causes Hold. Advance needs a strong fit, a stated decision date, and the buyer or the budget confirmed. Without a stated date a prospect stays on Qualify and is never treated as urgent or late. "Asked, not confirmed" does not count as confirmed.',
    challenge:
      'To challenge a result, open the prospect and revise its facts or its fit. The rules then run again.',
  },
  value: { label: 'Potential annual contract value (USD)' },
  lane: { advance: 'Advance', qualify: 'Qualify', hold: 'Hold' },
  fit: { strong: 'Strong', apparent: 'Apparent', mixed: 'Mixed', poor: 'Poor' },
  factStatus: {
    known: 'Confirmed',
    known_missing: 'Asked, not confirmed',
    not_asked: 'Not asked',
  },
  fact: {
    decision_maker: 'Buyer',
    budget: 'Budget',
    decision_window: 'Decision window',
    special_request: 'Special request',
  },
  factValue: {
    window_one: '"{{asStated}}" ({{count}} day from the sample day)',
    window_other: '"{{asStated}}" ({{count}} days from the sample day)',
    request: '"{{text}}" ($t(support.{{support}}))',
  },
  support: { supported: 'supported', unsupported: 'not supported', unclear: 'support unclear' },
  owner: { manager: 'Manager', rep_1: 'Rep 1', rep_2: 'Rep 2' },
  role: { manager: 'Manager', rep: 'Rep' },
  history: {
    title: 'History',
    help: 'Every saved update and confirmed plan since the last Reset, newest first.',
    none: 'Nothing has been recorded yet.',
    update: 'Update',
    plan: 'Plan confirmed',
    planLabel: "Today's plan",
    change: '{{label}}: {{before}} → {{after}}',
  },
  prospect: {
    back: 'Back to the queue',
    notFound: 'There is no prospect "{{id}}".',
    observed: 'Observed',
    observedHelp: 'Facts as a person recorded them. What is not yet known comes first.',
    factColumn: 'Fact',
    recordedColumn: 'What is recorded',
    sourceColumn: 'Source note',
    none: 'None',
    judgment: 'Judgment',
    judgmentHelp: "Fit is a person's judgment, not a fact. Changing it needs a reason.",
    fit: 'Fit',
    fitReason: 'Reason for this fit',
    noFitReason: 'None recorded yet.',
    ruleOutput: 'Rule output',
    ruleHelp:
      'Computed by fixed rules from the facts and the fit above. It is not a prediction, and it cannot be edited.',
    disqualifier: 'Disqualifier',
    alsoAsk: 'Also ask',
    revise: {
      hold: 'To lift the hold, revise the fit or the special request.',
      qualify: 'To change this result, record the facts named as open, or revise the fit.',
      advance:
        'To change this result, revise the fit, the decision window, the buyer or the budget.',
    },
    action: 'Next action',
    actionText: '{{text}} · Owner: $t(owner.{{owner}}) · Follow-up: {{followUpDate}}',
    noAction: 'No next action has been recorded yet.',
  },
  question: {
    none: 'No open question',
    request_unclear: 'Can we support it?',
    window_missing: 'When will they decide?',
    who_and_when: 'Who signs, by when?',
    buyer_and_budget: 'Who signs, and is there budget?',
    fit_apparent: 'What confirms the fit?',
    fit_mixed: 'What would make this a strong fit?',
  },
  group: {
    advance_pressing: 'Advance, decision within 30 days',
    qualify: 'Qualify',
    advance_later: 'Advance, decision later than 30 days',
    hold: 'Hold',
  },
  confirmed: {
    both: 'buyer and budget are confirmed',
    decision_maker: 'the buyer is confirmed',
    budget: 'the budget is confirmed',
  },
  reason: {
    unknown: 'Reason not described ({{code}}).',
    hold: {
      poor_fit: 'Hold: the fit is judged poor.',
      unsupported_request: 'Hold: the special request "{{request}}" is not supported.',
    },
    advance: {
      ready_one:
        'Advance: strong fit, $t(confirmed.{{confirmed}}), and the stated decision is in {{count}} day.',
      ready_other:
        'Advance: strong fit, $t(confirmed.{{confirmed}}), and the stated decision is in {{count}} days.',
    },
    qualify: {
      request_unclear: 'Open: it is unclear whether we can support "{{request}}".',
      window_unknown:
        'Open: no decision date is known ($t(factStatus.{{status}})), so it cannot be Advance or count as urgent.',
      buyer_and_budget_unconfirmed: 'Open: neither the buyer nor the budget is confirmed.',
      fit_not_strong: 'Open: the fit is $t(fit.{{fit}}), not Strong.',
    },
    position: {
      first: 'First in its group ($t(group.{{group}})).',
      by_window: 'Behind {{behind}} in $t(group.{{group}}): its stated decision is later.',
      by_fit:
        'Behind {{behind}} in $t(group.{{group}}): strong or apparent fit comes before mixed.',
      by_value: 'Behind {{behind}} in $t(group.{{group}}): lower potential annual contract value.',
      by_name: 'Behind {{behind}} in $t(group.{{group}}): equal otherwise, so alphabetical.',
    },
    why_not: {
      hold: 'Not suggested: a prospect on Hold is never suggested. Revise its fit or special request to change this.',
      below_slots:
        'Not suggested: only {{slots}} opportunities can be worked today, and this one is behind {{behind}}.',
    },
  },
};
