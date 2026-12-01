import { describe, expect, it } from 'vitest';
import { isVague } from './vague.js';

describe('isVague', () => {
  it.each([
    'Follow up with them',
    'Touch base next week',
    'Call the customer',
    'Check in again soon!',
  ])('refuses %j', (text) => expect(isVague(text)).toBe(true));
  it.each([
    'Send the order form to the buyer',
    'Ask who signs the order',
    'Call Ana to confirm the signing date',
    'Follow up about pricing',
  ])('accepts %j', (text) => expect(isVague(text)).toBe(false));
});
