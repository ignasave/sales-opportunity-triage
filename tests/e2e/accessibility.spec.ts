import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, openEditors, test } from './fixtures';

const form = (page: Page) => page.getByRole('form', { name: 'Record update' });
/** Presses Tab until the element has focus, as a keyboard user would. */
const tabTo = async (page: Page, target: ReturnType<Page['locator']>) => {
  for (let presses = 0; presses < 60; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Tab never reached the element.');
};
/** The violations a person would be blocked by. Lesser ones are listed in the README. */
const blocking = async (page: Page) => {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.target.join(' ')).join(', ')}`);
};

test('an update can be recorded with the keyboard alone', async ({ page }) => {
  await page.goto('/prospects/cedar');
  const buyer = form(page).getByRole('group', { name: 'Buyer' });
  await tabTo(page, buyer.getByRole('button', { name: 'Record: Buyer' }));
  await page.keyboard.press('Enter');
  await tabTo(page, buyer.getByLabel('Status'));
  await page.keyboard.type('Confirmed');
  await expect(buyer.getByLabel('Status')).toHaveValue('known');
  await page.keyboard.press('Tab');
  await expect(buyer.getByLabel('As stated')).toBeFocused();
  await page.keyboard.type('Ana signs the order');
  await page.keyboard.press('Tab');
  await page.keyboard.type('Call on Monday');

  const saveButton = page.getByRole('button', { name: 'Save', exact: true });
  await tabTo(page, saveButton);
  // Focus must be visible: the browser treats it as keyboard focus and a ring is drawn.
  expect(await saveButton.evaluate((button) => button.matches(':focus-visible'))).toBe(true);
  expect(await saveButton.evaluate((button) => getComputedStyle(button).boxShadow)).not.toBe(
    'none',
  );
  await page.keyboard.press('Enter');

  await expect(
    page.locator('[data-sonner-toast]').filter({ hasText: 'Cedar saved' }),
  ).toBeVisible();
  await expect(page.getByRole('region', { name: 'Observed' })).toContainText(
    'Confirmed: Ana signs the order',
  );
});

test('the workspace has no serious or critical axe violation', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Prospects' })).toBeVisible();
  expect(await blocking(page)).toEqual([]);
  await page.getByRole('button', { name: 'How this works' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  // Text is faint while the dialog fades in, so the scan waits until it has.
  await dialog.evaluate((element) =>
    Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished)),
  );
  expect(await blocking(page)).toEqual([]);
});

test('a prospect page has no serious or critical axe violation', async ({ page }) => {
  await page.goto('/prospects/cedar');
  await openEditors(page);
  await form(page).getByRole('group', { name: 'Buyer' }).getByLabel('Status').selectOption('known');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText(/A confirmed fact needs every field/)).toBeVisible();
  expect(await blocking(page)).toEqual([]);
});
