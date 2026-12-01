import type { Lane, Reason } from '../contracts/types/evaluation.js';
import type { FactKey } from '../contracts/types/fact.js';
import type { Prospect } from '../contracts/types/prospect.js';

/**
 * First match wins: Hold, then Advance, then Qualify (D14, D33).
 * An unknown fact never causes Hold, and an unknown decision window always prevents Advance (D29).
 * Reasons are codes with parameters (D37). `alsoAsk` is the buyer or budget still unconfirmed.
 */
export function decideLane({ fit, facts }: Pick<Prospect, 'fit' | 'facts'>): {
  lane: Lane;
  reasons: Reason[];
  alsoAsk: FactKey[];
} {
  const request = facts.special_request.value;

  const disqualifiers: Reason[] = [];
  if (fit === 'poor') disqualifiers.push({ code: 'hold.poor_fit', params: {} });
  if (request?.support === 'unsupported') {
    disqualifiers.push({ code: 'hold.unsupported_request', params: { request: request.text } });
  }
  // Stated by the prospect or the rep. An unknown buyer never gets here (D59).
  if (facts.decision_maker.status === 'no_access') {
    disqualifiers.push({ code: 'hold.no_buyer_access', params: {} });
  }
  if (disqualifiers.length > 0) return { lane: 'hold', reasons: disqualifiers, alsoAsk: [] };

  // `known` means confirmed. "Asked, not confirmed" is known_missing and cannot promote a deal.
  const buyer = facts.decision_maker.status === 'known';
  const budget = facts.budget.status === 'known';
  const window = facts.decision_window.value;

  const open: Reason[] = [];
  if (request?.support === 'unclear') {
    open.push({ code: 'qualify.request_unclear', params: { request: request.text } });
  }
  if (!window) {
    open.push({ code: 'qualify.window_unknown', params: { status: facts.decision_window.status } });
  }
  if (!buyer && !budget) open.push({ code: 'qualify.buyer_and_budget_unconfirmed', params: {} });
  if (fit !== 'strong') open.push({ code: 'qualify.fit_not_strong', params: { fit } });

  if (open.length > 0 || !window) return { lane: 'qualify', reasons: open, alsoAsk: [] };

  const confirmed = buyer && budget ? 'both' : buyer ? 'decision_maker' : 'budget';
  return {
    lane: 'advance',
    reasons: [{ code: 'advance.ready', params: { confirmed, days: window.days } }],
    alsoAsk: buyer && budget ? [] : [buyer ? 'budget' : 'decision_maker'],
  };
}
