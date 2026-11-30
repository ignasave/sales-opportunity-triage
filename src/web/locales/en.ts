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
  },
  queue: {
    filterBy: {
      search: 'name contains "{{search}}"',
      lane: 'lane is $t(lane.{{lane}})',
      fit: 'fit is $t(fit.{{fit}})',
    },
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
