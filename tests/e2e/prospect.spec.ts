import { expect, test } from './fixtures';

const facts = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Observed' }).getByRole('rowheader');

test('opens Cedar by its address with facts, judgment and rule output apart', async ({ page }) => {
  await page.goto('/prospects/cedar');
  await expect(page.getByRole('heading', { name: 'Cedar' })).toBeVisible();

  const observed = page.getByRole('region', { name: 'Observed' });
  await expect(facts(page)).toHaveText(['Buyer', 'Budget', 'Decision window', 'Special request']);
  await expect(observed.getByRole('cell', { name: 'Not asked' })).toHaveCount(4);

  const judgment = page.getByRole('region', { name: 'Judgment' });
  await expect(judgment).toContainText('Fit: Apparent');
  await expect(judgment).toContainText("a person's judgment");

  const output = page.getByRole('region', { name: 'Rule output' });
  await expect(output).toContainText('not a prediction');
  await expect(output).toContainText('Lane: Qualify');
  await expect(output).toContainText('Who signs, by when?');
  await expect(output).toContainText('Open: neither the buyer nor the budget is confirmed.');
  await expect(output).toContainText('record the facts named as open, or revise the fit');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Cedar' })).toBeVisible();
  await expect(output).toContainText('Lane: Qualify');
});

test('lists unknown facts first, with source notes and "also ask" on Birch', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Birch' }).click();
  await expect(page).toHaveURL(/\/prospects\/birch$/);
  await expect(facts(page)).toHaveText(['Budget', 'Special request', 'Buyer', 'Decision window']);
  const window = page.getByRole('row').filter({ hasText: 'Decision window' });
  await expect(window).toContainText(
    '"wants to decide within 14 days" (14 days from the sample day)',
  );
  await expect(window).toContainText('Challenge brief');
  await expect(page.getByRole('region', { name: 'Rule output' })).toContainText('Also ask: Budget');
});

test('shows the disqualifiers and why not on Alder', async ({ page }) => {
  await page.goto('/prospects/alder');
  const output = page.getByRole('region', { name: 'Rule output' });
  await expect(output).toContainText('Disqualifier');
  await expect(output).toContainText('Hold: the fit is judged poor.');
  await expect(output).toContainText('"regulated workflow" is not supported');
  await expect(output).toContainText('a prospect on Hold is never suggested');
  await expect(output).toContainText('To lift the hold, revise the fit or the special request.');
});

test('says so when the prospect does not exist, with a way back', async ({ page }) => {
  await page.goto('/prospects/nobody');
  await expect(page.getByText('There is no prospect "nobody".')).toBeVisible();
  await page.getByRole('link', { name: 'Back to the queue' }).click();
  await expect(page.getByRole('table').getByRole('link')).toHaveCount(6);
});
