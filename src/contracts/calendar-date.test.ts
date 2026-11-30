import { describe, expect, it } from 'vitest';
import { compareCalendarDates, parseCalendarDate } from './calendar-date.js';

describe('parseCalendarDate', () => {
  it('reads a real date as UTC midnight', () => {
    expect(parseCalendarDate('2026-11-30')?.toISOString()).toBe('2026-11-30T00:00:00.000Z');
  });

  it('accepts a leap day only in a leap year', () => {
    expect(parseCalendarDate('2028-02-29')).not.toBeNull();
    expect(parseCalendarDate('2026-02-29')).toBeNull();
  });

  it.each([
    '2026-02-30',
    '2026-13-01',
    '2026-00-10',
    '2026-04-31',
    '2026-1-5',
    '2026-11-30T00:00:00Z',
    ' 2026-11-30',
    '30/11/2026',
    'tomorrow',
    '',
  ])('refuses %j', (text) => {
    expect(parseCalendarDate(text)).toBeNull();
  });

  it.each([null, undefined, 20261130])('refuses the non-text value %j', (value) => {
    expect(parseCalendarDate(value)).toBeNull();
  });
});

describe('compareCalendarDates', () => {
  it('orders earlier, equal and later dates', () => {
    expect(compareCalendarDates('2026-11-29', '2026-11-30')).toBeLessThan(0);
    expect(compareCalendarDates('2026-11-30', '2026-11-30')).toBe(0);
    expect(compareCalendarDates('2027-01-01', '2026-12-31')).toBeGreaterThan(0);
  });
});
