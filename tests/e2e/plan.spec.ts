import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from './fixtures';

const plan = (page: Page) => page.getByRole('region', { name: "Today's plan" });
const slots = (page: Page) => plan(page).getByRole('listitem');
const names = (page: Page) => plan(page).getByRole('listitem').getByRole('link');
/** Saves an update to Cedar through the API, as another tab would. */
const updateCedar = async (request: APIRequestContext, change: object) => {
  const { prospects } = await (await request.get('/api/workspace')).json();
  const { version } = prospects.find((prospect: { id: string }) => prospect.id === 'cedar');
  const data = { version, role: 'rep', ...change };
  expect((await request.post('/api/prospects/cedar/updates', { data })).status()).toBe(200);
};
const poorFit = { fit: { value: 'poor', reason: 'They need an on-site install' } };

test('suggests Birch, Delta and Cedar, and keeps the confirmed plan after a reload', async ({
  page,
}) => {
  await page.goto('/');
  await expect(plan(page).getByRole('heading')).toHaveText("Today's plan · 0 of 3 ready");
  await expect(names(page)).toHaveText(['Birch', 'Delta', 'Cedar']);
  await expect(slots(page)).toContainText(Array(3).fill('Suggested · Needs action'));

  await plan(page).getByRole('button', { name: 'Confirm choices' }).click();
  await expect(slots(page).nth(2)).toContainText('Confirmed · Needs action');
  await page.reload();
  await expect(names(page)).toHaveText(['Birch', 'Delta', 'Cedar']);
  await expect(slots(page).nth(0)).toContainText('Confirmed');
  await expect(slots(page).nth(2)).toContainText('First in its group (Qualify).');
  await expect(plan(page).getByRole('button', { name: 'Confirm choices' })).toHaveCount(0);
});

test('replaces Cedar with Fern only with a reason, and keeps the reason', async ({ page }) => {
  await page.goto('/');
  await plan(page).getByRole('button', { name: 'Replace: Cedar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Replace Cedar' });
  await dialog.getByLabel('Replace with').selectOption('Fern');
  await dialog.getByRole('button', { name: 'Replace and confirm' }).click();
  await expect(dialog.getByText('Give a reason of at least 10 characters')).toBeVisible();
  await expect(names(page)).toHaveText(['Birch', 'Delta', 'Cedar']);

  await dialog.getByLabel('Reason').fill('Their budget call is today');
  await dialog.getByRole('button', { name: 'Replace and confirm' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(names(page)).toHaveText(['Birch', 'Delta', 'Fern']);
  await page.reload();
  await expect(slots(page).nth(2)).toContainText('Confirmed');
  await expect(slots(page).nth(2)).toContainText("Manager's reason: Their budget call is today");
});

test('keeps a confirmed plan when a fact changes, and says the suggestion differs', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await plan(page).getByRole('button', { name: 'Confirm choices' }).click();
  await expect(slots(page).nth(2)).toContainText('Confirmed');
  await updateCedar(request, poorFit);
  await page.reload();

  await expect(plan(page)).toContainText('The suggestion now differs: Birch, Delta, Fern.');
  await expect(names(page)).toHaveText(['Birch', 'Delta', 'Cedar']);
  await expect(slots(page).nth(2)).toContainText('Lane: Qualify · now Hold');
});

test('refuses to confirm a suggestion that changed, and shows the new one', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await expect(names(page)).toHaveText(['Birch', 'Delta', 'Cedar']);
  await updateCedar(request, poorFit);
  await plan(page).getByRole('button', { name: 'Confirm choices' }).click();

  await expect(plan(page).getByText(/Facts changed since this page loaded/)).toBeVisible();
  await expect(names(page)).toHaveText(['Birch', 'Delta', 'Fern']);
  await expect(slots(page).nth(2)).toContainText('Suggested');
  await plan(page).getByRole('button', { name: 'Confirm choices' }).click();
  await expect(slots(page).nth(2)).toContainText('Confirmed');
});
