import { expect, openEditors, openProspect, row, test } from './fixtures';

const what = (page: import('@playwright/test').Page) => page.getByLabel('What happens next');

test('keeps a draft when another prospect is opened, and marks it in the list', async ({
  page,
}) => {
  await page.goto('/prospects/cedar');
  await what(page).fill('Ask Ana who signs the order');
  await openEditors(page);
  const buyer = page.getByRole('form').getByRole('group', { name: 'Buyer' });
  await buyer.getByLabel('Status').selectOption('Confirmed');
  await buyer.getByLabel('As stated').fill('Ana Ruiz');

  await openProspect(page, 'Fern');
  await expect(what(page)).toHaveValue('');
  await expect(row(page, 'Cedar')).toContainText('Unsaved draft');
  await openProspect(page, 'Cedar');
  await expect(what(page)).toHaveValue('Ask Ana who signs the order');
  await expect(buyer.getByLabel('As stated')).toHaveValue('Ana Ruiz');
});

test('drops the mark once the draft is saved, or undone by hand', async ({ page }) => {
  await page.goto('/prospects/cedar');
  await what(page).fill('Ask Ana');
  await expect(row(page, 'Cedar')).toContainText('Unsaved draft');
  await what(page).fill('');
  await expect(row(page, 'Cedar')).not.toContainText('Unsaved draft');

  await what(page).fill('Ask Ana who signs the order');
  await openProspect(page, 'Fern');
  await openProspect(page, 'Cedar');
  await page.getByLabel('Owner').selectOption('Noor (Rep 1)');
  await page.getByLabel('Follow-up date').fill('2099-01-15');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('[data-sonner-toast]')).toContainText('Cedar saved');
  await expect(row(page, 'Cedar')).not.toContainText('Unsaved draft');
});

test('says so when the prospect changed while its draft was put aside', async ({
  page,
  request,
}) => {
  await page.goto('/prospects/cedar');
  await what(page).fill('Ask Ana who signs the order');
  await openProspect(page, 'Fern');
  const { prospects } = await (await request.get('/api/workspace')).json();
  const { version } = prospects.find((p: { id: string }) => p.id === 'cedar');
  const budget = { status: 'known', value: 'Approved', sourceNote: 'Other tab' };
  const data = { version, role: 'manager', facts: { budget } };
  expect((await request.post('/api/prospects/cedar/updates', { data })).status()).toBe(200);
  // Saving Fern reads the workspace again, so the other change is known.
  await what(page).fill('Ask Fern about the budget');
  await page.getByLabel('Owner').selectOption('Noor (Rep 1)');
  await page.getByLabel('Follow-up date').fill('2099-01-15');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('[data-sonner-toast]')).toContainText('Fern saved');

  await openProspect(page, 'Cedar');
  await expect(page.getByText('This prospect changed. Your draft is kept.')).toBeVisible();
  await expect(what(page)).toHaveValue('Ask Ana who signs the order');
});

test('Reset clears every draft', async ({ page }) => {
  await page.goto('/prospects/cedar');
  await what(page).fill('Ask Ana who signs the order');
  await openProspect(page, 'Fern');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Reset the data' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Unsaved draft')).toHaveCount(0);
  await openProspect(page, 'Cedar');
  await expect(what(page)).toHaveValue('');
});

test('a ready prospect says what to confirm next', async ({ page }) => {
  await page.goto('/prospects/birch');
  await expect(page.getByText('Ready to advance. Confirm the budget next.')).toBeVisible();
  await page.goto('/prospects/delta');
  await expect(page.getByText('Ready to advance. Confirm the buyer next.')).toBeVisible();
});
