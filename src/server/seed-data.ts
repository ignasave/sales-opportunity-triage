import type { DecisionWindow, Fact, Facts, SpecialRequest } from '../contracts/types/fact.js';
import type { Fit, Prospect } from '../contracts/types/prospect.js';

/** When the brief was read. Seeded facts carry it, since nobody recorded them in the app. */
const BRIEF_READ_AT = '2026-11-30T00:00:00.000Z';
const SOURCE = 'Challenge brief';

const notAsked = {
  status: 'not_asked',
  value: null,
  sourceNote: null,
  recordedBy: null,
  recordedAt: null,
} as const;

const stated = <V>(value: V): Fact<V> => ({
  status: 'known',
  value,
  sourceNote: SOURCE,
  recordedBy: 'seed',
  recordedAt: BRIEF_READ_AT,
});

const inDays = (days: number, asStated: string): Fact<DecisionWindow> => stated({ days, asStated });

const request = (text: string, support: SpecialRequest['support']): Fact<SpecialRequest> =>
  stated({ text, support });

/** A fact the brief does not state stays `not_asked` (D6). */
function seed(name: string, potentialAcvUsd: number, fit: Fit, facts: Partial<Facts>): Prospect {
  return {
    id: name.toLowerCase(),
    name,
    potentialAcvUsd,
    fit,
    fitReason: null,
    facts: {
      decision_maker: notAsked,
      budget: notAsked,
      decision_window: notAsked,
      special_request: notAsked,
      ...facts,
    },
    nextAction: null,
    version: 1,
  };
}

/** The whole seed. One more prospect is one more entry here and nothing else (D35). */
export const seedProspects: Prospect[] = [
  seed('Alder', 120000, 'poor', {
    decision_window: inDays(180, 'six months'),
    special_request: request('regulated workflow', 'unsupported'),
  }),
  seed('Birch', 24000, 'strong', {
    decision_maker: stated('Buyer confirmed'),
    decision_window: inDays(14, 'wants to decide within 14 days'),
  }),
  seed('Cedar', 70000, 'apparent', {}),
  seed('Delta', 45000, 'strong', {
    budget: stated('Budget confirmed'),
    decision_window: inDays(30, 'decision in 30 days'),
  }),
  seed('Elm', 90000, 'mixed', {
    decision_window: inDays(60, 'decision in 60 days'),
    special_request: request('custom integration', 'unclear'),
  }),
  seed('Fern', 18000, 'strong', {
    budget: {
      status: 'known_missing',
      value: null,
      sourceNote: `${SOURCE}: budget not confirmed`,
      recordedBy: 'seed',
      recordedAt: BRIEF_READ_AT,
    },
    decision_window: inDays(14, 'decision in 14 days'),
  }),
];
