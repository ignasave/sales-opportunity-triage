import { expect, test } from '@playwright/test';
import { row, rows, today } from '../e2e/fixtures';

// Runs against the deployed app. It changes Cedar and always ends with a Reset.
test.afterAll(async ({ request }) => {
  const reset = await request.post('/api/reset', { data: { sampleDay: today() } });
  expect(reset.status()).toBe(200);
});

test('refuses a missing or wrong login', async ({ playwright, baseURL }) => {
  const wrong = { username: 'nobody', password: 'not-the-password' };
  for (const httpCredentials of [undefined, wrong]) {
    const visitor = await playwright.request.newContext({ baseURL, httpCredentials });
    const response = await visitor.get('/api/workspace');
    expect(response.status()).toBe(401);
    expect(await response.text()).not.toContain('Cedar');
    await visitor.dispose();
  }
});

test('shows the queue, saves a fact on Cedar and keeps it after a reload', async ({ page }) => {
  await page.goto('/');
  await expect(rows(page)).toHaveCount(6);

  // A note that differs on every run, so the save is never refused as "nothing changed".
  const note = `Smoke check ${new Date().toISOString()}`;
  await row(page, 'Cedar').click();
  const buyer = page
    .getByRole('form', { name: 'Record update' })
    .getByRole('group', { name: 'Buyer' });
  await buyer.getByRole('button', { name: /^(Record|Revise): Buyer/ }).click();
  await buyer.getByLabel('Status').selectOption('Confirmed');
  await buyer.getByLabel('As stated').fill('Buyer confirmed');
  await buyer.getByLabel('Source note').fill(note);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(
    page.locator('[data-sonner-toast]').filter({ hasText: 'Cedar saved' }),
  ).toBeVisible();

  await page.reload();
  const observed = page.getByRole('region', { name: 'Observed' });
  await expect(observed).toContainText('Confirmed: Buyer confirmed');
  await expect(observed).toContainText(note);
});

test('Reset restores the sample data', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Reset the data' }).click();
  await expect(
    page.locator('[data-sonner-toast]').filter({ hasText: 'new sample day' }),
  ).toBeVisible();
  await page.goto('/prospects/cedar');
  const buyer = page
    .getByRole('region', { name: 'Observed' })
    .getByRole('group', { name: 'Buyer' });
  await expect(buyer).toContainText('Not asked');
});
