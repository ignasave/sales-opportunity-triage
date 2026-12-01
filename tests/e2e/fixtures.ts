import { test as base, expect, type Page } from '@playwright/test';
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

export const list = (page: Page) => page.getByRole('navigation', { name: 'Prospects' });
/** The list's rows, in the order shown. */
export const rows = (page: Page) => list(page).getByRole('link');
export const row = (page: Page, name: string) =>
  list(page).getByRole('link', { name: new RegExp(`^${name}`) });
/** Opens a prospect from the list and waits until it is the one shown. */
export const openProspect = async (page: Page, name: string) => {
  await row(page, name).click();
  await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible();
};
export const openHistory = (page: Page) => page.getByRole('tab', { name: 'History' }).click();

/** Opens every fact and the fit for editing, as a person would one by one. */
export const openEditors = async (page: Page) => {
  const buttons = page
    .getByRole('form', { name: 'Record update' })
    .getByRole('button', { name: /^(Record|Revise): / });
  await expect(buttons.first()).toBeVisible();
  while ((await buttons.count()) > 0) await buttons.first().click();
};

export { expect };
