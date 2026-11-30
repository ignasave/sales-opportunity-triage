import { describe, expect, it } from 'vitest';
import type { Prospect } from '../contracts/types/prospect.js';
import { seedProspects } from '../server/seed-data.js';
import { orderQueue } from './order.js';

const seed = (name: string) => seedProspects.find((p) => p.name === name) as Prospect;
const names = (prospects: Prospect[]) => orderQueue(prospects).map((entry) => entry.prospect.name);
const copy = (of: string, name: string, change: Partial<Prospect> = {}): Prospect => ({
  ...seed(of),
  id: name.toLowerCase(),
  name,
  ...change,
});
const withWindow = (prospect: Prospect, days: number): Prospect => ({
  ...prospect,
  facts: {
    ...prospect.facts,
    decision_window: { ...seed('Birch').facts.decision_window, value: { days, asStated: 's' } },
  } as Prospect['facts'],
});

describe('orderQueue', () => {
  it('orders the seeds Birch, Delta, Cedar, Fern, Elm, Alder', () => {
    expect(names(seedProspects)).toEqual(['Birch', 'Delta', 'Cedar', 'Fern', 'Elm', 'Alder']);
    expect(names([...seedProspects].reverse())).toEqual(names(seedProspects));
  });

  it('names the group and what decided each place', () => {
    const summary = orderQueue(seedProspects).map((e) => [e.prospect.name, e.group, e.decidedBy]);
    expect(summary).toEqual([
      ['Birch', 'advance_pressing', 'first'],
      ['Delta', 'advance_pressing', 'window'],
      ['Cedar', 'qualify', 'first'],
      ['Fern', 'qualify', 'value'],
      ['Elm', 'qualify', 'fit'],
      ['Alder', 'hold', 'first'],
    ]);
  });

  it('puts a sooner window first among pressing Advance, then the higher value', () => {
    const soon = withWindow(copy('Birch', 'Soon', { potentialAcvUsd: 1 }), 0);
    const rich = copy('Birch', 'Rich', { potentialAcvUsd: 99000 });
    expect(names([seed('Birch'), rich, soon])).toEqual(['Soon', 'Rich', 'Birch']);
  });

  it('places Advance at 30 days before Qualify and at 31 days after it', () => {
    const day30 = withWindow(copy('Birch', 'Day30'), 30);
    const day31 = withWindow(copy('Birch', 'Day31'), 31);
    const day60 = withWindow(copy('Birch', 'Day60', { potentialAcvUsd: 999999 }), 60);
    expect(names([day60, day31, seed('Cedar'), seed('Elm'), day30])).toEqual([
      'Day30',
      'Cedar',
      'Elm',
      'Day31',
      'Day60',
    ]);
  });

  it('orders Qualify by strong or apparent before mixed, then value', () => {
    const big = copy('Elm', 'Big', { potentialAcvUsd: 5000000 });
    expect(names([big, seed('Fern'), seed('Cedar')])).toEqual(['Cedar', 'Fern', 'Big']);
  });

  it('orders Hold last, by value', () => {
    const small = copy('Alder', 'Small', { potentialAcvUsd: 5 });
    expect(names([small, seed('Alder'), seed('Elm')])).toEqual(['Elm', 'Alder', 'Small']);
  });

  it('breaks an equal window and value by name and reports it', () => {
    const queue = orderQueue([copy('Birch', 'Zed'), copy('Birch', 'Ash'), seed('Birch')]);
    expect(queue.map((e) => [e.prospect.name, e.decidedBy])).toEqual([
      ['Ash', 'first'],
      ['Birch', 'name'],
      ['Zed', 'name'],
    ]);
  });

  it('returns an empty list for an empty list and does not change its input', () => {
    expect(orderQueue([])).toEqual([]);
    const input = [...seedProspects].reverse();
    orderQueue(input);
    expect(input.map((p) => p.name)).toEqual(['Fern', 'Elm', 'Delta', 'Cedar', 'Birch', 'Alder']);
  });

  it.each([1, 7, 100])('orders %d prospects', (count) => {
    const many = Array.from({ length: count }, (_, i) =>
      copy(seedProspects[i % 6]?.name ?? 'Cedar', `P${String(i).padStart(3, '0')}`),
    );
    const queue = orderQueue(many);
    expect(queue).toHaveLength(count);
    const groups = queue.map((entry) => entry.group);
    const rank = ['advance_pressing', 'qualify', 'advance_later', 'hold'];
    expect(groups).toEqual([...groups].sort((a, b) => rank.indexOf(a) - rank.indexOf(b)));
  });
});
