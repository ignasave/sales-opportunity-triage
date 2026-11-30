import { expect, test } from './fixtures';

const seedOrder = ['Birch', 'Delta', 'Cedar', 'Fern', 'Elm', 'Alder'];

test('shows the six seeds in queue order, and Cedar without a date', async ({ page }) => {
  await page.goto('/');
  const table = page.getByRole('table');
  await expect(table.getByRole('link')).toHaveText(seedOrder);
  await expect(
    table.getByRole('columnheader', { name: 'Potential annual contract value (USD)' }),
  ).toBeVisible();

  const cedar = table.getByRole('row').filter({ hasText: 'Cedar' });
  await expect(cedar).toContainText('$70,000');
  await expect(cedar).toContainText('Apparent');
  await expect(cedar).toContainText('Buyer: Not asked');
  await expect(cedar).toContainText('Budget: Not asked');
  await expect(cedar).toContainText('Qualify');
  await expect(cedar).toContainText('Who signs, by when?');
  // The window cell reads as a status: no date and no number of days.
  await expect(cedar.getByRole('cell').nth(3)).toHaveText('Not asked');
  await expect(table.getByRole('row').filter({ hasText: 'Fern' })).toContainText(
    'Budget: Asked, not confirmed',
  );
});

test('opens Why and Why not with the reasons', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Why: Cedar' }).click();
  await expect(
    page.getByText('First in Qualify, ahead of Fern: higher potential annual contract value.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Why not: Fern' }).click();
  await expect(page.getByText(/Not suggested: only 3 opportunities/)).toBeVisible();
});

test('names the active filters when nothing matches, and Clear filters restores the queue', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByLabel('Lane').selectOption('Advance');
  await expect(page.getByRole('table').getByRole('link')).toHaveText(['Birch', 'Delta']);
  await page.getByLabel('Fit').selectOption('Mixed');
  await page.getByLabel('Search by name').fill('zz');

  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(
    page.getByText('No prospects match: name contains "zz", lane is Advance, fit is Mixed.'),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('table').getByRole('link')).toHaveText(seedOrder);
  await expect(page.getByLabel('Search by name')).toHaveValue('');
});

test('How this works states the rules, with the 30-day boundary', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'How this works' }).click();
  const dialog = page.getByRole('dialog', { name: 'How this works' });
  await expect(dialog.getByRole('listitem')).toHaveCount(4);
  await expect(dialog).toContainText('day 30 is still pressing, and day 31 is later');
  await expect(dialog).toContainText('never causes Hold');
  await expect(dialog).toContainText('A larger value never moves a prospect');
});

test('a failed load offers Try again, which loads the queue', async ({ page }) => {
  await page.route('**/api/workspace', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByText('The prospects could not be loaded.')).toBeVisible();
  await page.unroute('**/api/workspace');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('table').getByRole('link')).toHaveCount(seedOrder.length);
});

test('has no horizontal page scroll at 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('table')).toBeVisible();
  const [scrollWidth, clientWidth] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
});
