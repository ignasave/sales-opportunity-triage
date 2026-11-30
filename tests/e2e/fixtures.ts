import { test as base, expect } from '@playwright/test';
import { format } from 'date-fns';

/** Today's calendar date as the browser would send it. */
export const today = () => format(new Date(), 'yyyy-MM-dd');

/** Every browser test starts from the seed, because they share one database (D43). */
export const test = base.extend<{ freshWorkspace: void }>({
  freshWorkspace: [
    async ({ request }, use) => {
      const response = await request.post('/api/reset', { data: { sampleDay: today() } });
      expect(response.status()).toBe(200);
      await use();
    },
    { auto: true },
  ],
});

export { expect };
