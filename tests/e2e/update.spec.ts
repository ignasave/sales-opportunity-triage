import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test } from './fixtures';

const group = (page: Page, name: string) =>
  page.getByRole('form', { name: 'Record update' }).getByRole('group', { name });
const save = (page: Page) => page.getByRole('button', { name: 'Save update' }).click();
const cedarOf = async (request: APIRequestContext) => {
  const { prospects } = await (await request.get('/api/workspace')).json();
  return prospects.find((prospect: { id: string }) => prospect.id === 'cedar');
};
const confirmBuyer = async (page: Page) => {
  await group(page, 'Buyer').getByLabel('Status').selectOption('Confirmed');
  await group(page, 'Buyer').getByLabel('As stated').fill('Ana signs');
  await group(page, 'Buyer').getByLabel('Source note').fill('Call on Monday');
};

test('refuses an incomplete action with a message per missing field, and keeps the draft', async ({
  page,
  request,
}) => {
  await page.goto('/prospects/cedar');
  const action = group(page, 'Next action');
  await action.getByLabel('What happens next').fill('Send the pricing summary');
  await save(page);

  await expect(action.getByText('Choose an owner.')).toBeVisible();
  await expect(action.getByText('Choose a follow-up date.')).toBeVisible();
  await expect(action.getByLabel('Owner')).toBeFocused();
  await expect(action.getByLabel('What happens next')).toHaveValue('Send the pricing summary');
  expect((await cedarOf(request)).nextAction).toBeNull();

  await action.getByLabel('What happens next').fill('Too short');
  await action.getByLabel('Owner').selectOption('Rep 1');
  await action.getByLabel('Follow-up date').fill('2099-01-15');
  await save(page);
  await expect(action.getByText('Use at least 10 characters.')).toBeVisible();
  await expect(action.getByLabel('What happens next')).toBeFocused();
});

test('names a missing reason or fact value, and says so when nothing changed', async ({ page }) => {
  await page.goto('/prospects/cedar');
  await save(page);
  await expect(page.getByText('Nothing has changed, so nothing was saved.')).toBeVisible();
  const fit = group(page, 'Fit (a judgment)');
  await fit.getByLabel('Fit', { exact: true }).selectOption('Poor');
  await save(page);
  await expect(fit.getByText('Give a reason of at least 10 characters.')).toBeVisible();
  await expect(fit.getByLabel('Reason for the new fit')).toBeFocused();

  const window = group(page, 'Decision window');
  await window.getByLabel('Status').selectOption('Confirmed');
  await save(page);
  await expect(window.getByText(/A confirmed fact needs every field/)).toBeVisible();
  await expect(window.getByLabel('Days from the sample day')).toBeFocused();
});

test('shows a notice with lane and position before and after, until it is dismissed', async ({
  page,
}) => {
  await page.goto('/prospects/cedar');
  await page.getByRole('radiogroup', { name: 'Acting as' }).getByText('Rep').click();
  const fit = group(page, 'Fit (a judgment)');
  await fit.getByLabel('Fit', { exact: true }).selectOption('Poor');
  await fit.getByLabel('Reason for the new fit').fill('They need an on-site install');
  await save(page);

  const notice = page.getByRole('alert').filter({ hasText: 'Cedar saved' });
  await expect(notice).toContainText('Lane: Qualify → Hold. Queue position: 3 → 6.');
  await expect(page.getByRole('region', { name: 'Judgment' })).toContainText(
    'They need an on-site install',
  );
  await expect(page.getByRole('region', { name: 'History' })).toContainText('Update · Rep');
  await expect(fit.getByLabel('Reason for the new fit')).toHaveCount(0); // a fresh draft
  await page.waitForTimeout(5000); // longer than a notice that closes by itself
  await expect(notice).toBeVisible();
  await notice.getByRole('button', { name: 'Dismiss' }).click();
  await expect(notice).toHaveCount(0);
});

test('keeps the draft on a conflict, and the next save does not undo the other change', async ({
  page,
  request,
}) => {
  await page.goto('/prospects/cedar');
  await confirmBuyer(page);
  const budget = { status: 'known', value: 'Approved elsewhere', sourceNote: 'Other tab' };
  const other = { version: (await cedarOf(request)).version, role: 'manager', facts: { budget } };
  expect((await request.post('/api/prospects/cedar/updates', { data: other })).status()).toBe(200);

  await save(page);
  await expect(page.getByText('This prospect changed. Your draft is kept.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Observed' })).toContainText('Approved elsewhere');
  await expect(group(page, 'Buyer').getByLabel('As stated')).toHaveValue('Ana signs');

  await save(page);
  await expect(page.getByRole('alert').filter({ hasText: 'Cedar saved' })).toBeVisible();
  const { facts } = await cedarOf(request);
  expect(facts.decision_maker.value).toBe('Ana signs');
  expect(facts.budget.value).toBe('Approved elsewhere');
});

test('says Not saved when the server cannot be reached, and Try again saves', async ({ page }) => {
  await page.goto('/prospects/cedar');
  await confirmBuyer(page);
  await page.route('**/api/prospects/cedar/updates', (route) => route.abort());
  await save(page);
  await expect(page.getByText(/^Not saved\./)).toBeVisible();
  await expect(page.getByText('Cedar saved')).toHaveCount(0);
  await expect(group(page, 'Buyer').getByLabel('As stated')).toHaveValue('Ana signs');

  await page.unroute('**/api/prospects/cedar/updates');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Cedar saved' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Observed' })).toContainText('Ana signs');
});
