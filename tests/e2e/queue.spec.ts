import { expect, list, openEditors, row, rows, test } from './fixtures';

const seedOrder = ['Birch', 'Delta', 'Cedar', 'Fern', 'Elm', 'Alder'];

test('shows the six seeds in queue order, and Cedar without a date', async ({ page }) => {
  await page.goto('/');
  await expect(rows(page)).toContainText(seedOrder);
  const groups = list(page).getByRole('region');
  await expect(groups.getByRole('heading')).toHaveText([
    'Today, suggested · 0 of 3 ready',
    'Next in line',
    'On hold',
  ]);
  const cedar = row(page, 'Cedar');
  await expect(cedar).toContainText('$70,000 · Apparent · Date: Not asked');
  await expect(cedar).toContainText('Qualify');
  await expect(cedar).toContainText('Who signs, by when?');
  // The date reads as a status: no number of days.
  await expect(cedar).not.toContainText(/\d+ days?/);
});

test('opens the first prospect in the queue, and another from the list', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Birch', level: 2 })).toBeVisible();
  await row(page, 'Fern').click();
  await expect(page).toHaveURL(/\/prospects\/fern$/);
  await expect(page.getByRole('heading', { name: 'Fern', level: 2 })).toBeVisible();
  await expect(row(page, 'Fern')).toHaveAttribute('aria-current', 'page');
  const main = page.getByRole('main');
  await expect(main.getByText(/Not suggested: only 3 opportunities/).first()).toBeVisible();
});

test('says what decided a place', async ({ page }) => {
  await page.goto('/prospects/cedar');
  await expect(
    page
      .getByText('First in Qualify, ahead of Fern: higher potential annual contract value.')
      .first(),
  ).toBeVisible();
});

test('names the active filters when nothing matches, and Clear filters restores the list', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Lane', exact: true }).selectOption('Advance');
  await expect(rows(page)).toContainText(['Birch', 'Delta']);
  await expect(rows(page)).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Fit', exact: true }).selectOption('Mixed');
  await page.getByLabel('Search by name').fill('zz');
  await expect(rows(page)).toHaveCount(0);
  await expect(
    page.getByText('No prospects match: name contains "zz", lane is Advance, fit is Mixed.'),
  ).toBeVisible();
  await page.getByRole('navigation').getByRole('button', { name: 'Clear filters' }).click();
  await expect(rows(page)).toContainText(seedOrder);
  await expect(page.getByLabel('Search by name')).toHaveValue('');
});

test('filters by buyer, timeline and slot', async ({ page }) => {
  await page.goto('/');
  await expect(rows(page)).toHaveCount(6);
  await page.getByRole('combobox', { name: 'Buyer', exact: true }).selectOption('Confirmed');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText(['Birch']);
  await page.getByRole('combobox', { name: 'Buyer', exact: true }).selectOption('Buyer');
  await page.getByLabel('Timeline').selectOption('Not known');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText(['Cedar']);
  await page.getByLabel('Slot').selectOption('Not today');
  await expect(
    page.getByText('No prospects match: timeline is Not known, slot is Not today.'),
  ).toBeVisible();
});

test('compares prospects and names the rule that decides', async ({ page }) => {
  await page.goto('/prospects/cedar');
  await page.getByRole('button', { name: 'Compare' }).click();
  const dialog = page.getByRole('dialog', { name: 'Compare prospects' });
  await expect(dialog).toContainText('Cedar before Fern: higher potential annual contract value.');
  await dialog.getByRole('button', { name: 'Alder' }).click();
  await expect(dialog).toContainText(
    'Fern before Alder: Qualify comes before Hold, whatever the value.',
  );
  await expect(dialog.getByRole('row', { name: /^Decision window/ })).toContainText('Not asked');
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

test('a failed load offers Try again, which loads the list', async ({ page }) => {
  await page.route('**/api/workspace', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByText('The prospects could not be loaded.')).toBeVisible();
  await page.unroute('**/api/workspace');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(rows(page)).toHaveCount(seedOrder.length);
});

test('on a phone shows the list, then the prospect with a way back', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  await page.goto('/');
  await expect(rows(page)).toHaveCount(6);
  await expect(page.getByRole('main')).toBeHidden();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await row(page, 'Cedar').click();
  await expect(page.getByRole('heading', { name: 'Cedar', level: 2 })).toBeVisible();
  await expect(list(page)).toBeHidden();
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.getByRole('link', { name: 'Back to the queue' }).click();
  await expect(rows(page)).toHaveCount(6);
});

const opened = (page: import('@playwright/test').Page) =>
  page.getByRole('main').getByRole('heading', { level: 2 });

test('the open prospect follows the filtered list, and no match leaves nothing to edit', async ({
  page,
}) => {
  await page.goto('/');
  await expect(opened(page)).toHaveText('Birch');
  await page.getByLabel('Search by name').fill('Cedar');
  await expect(rows(page)).toHaveCount(1);
  await expect(opened(page)).toHaveText('Cedar');
  await expect(row(page, 'Cedar')).toHaveAttribute('aria-current', 'page');

  await page.getByLabel('Search by name').fill('zz');
  await expect(page.getByRole('main')).toContainText('Nothing is open');
  await expect(opened(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toHaveCount(0);
  await page.getByRole('main').getByRole('button', { name: 'Clear filters' }).click();
  await expect(opened(page)).toHaveText('Cedar');
});

test('a filter also moves on from a prospect opened by its address', async ({ page }) => {
  await page.goto('/prospects/birch');
  await page.getByRole('combobox', { name: 'Lane', exact: true }).selectOption('Hold');
  await expect(opened(page)).toHaveText('Alder');
  await expect(page).toHaveURL(/\/prospects\/alder$/);
  await row(page, 'Alder').click();
  await expect(rows(page)).toHaveCount(1); // the filter is kept when a prospect is opened
});

test('a save that takes the open prospect out of the filter keeps it open and listed', async ({
  page,
}) => {
  await page.goto('/prospects/cedar');
  await page.getByRole('combobox', { name: 'Lane', exact: true }).selectOption('Qualify');
  await openEditors(page);
  const fit = page.getByRole('group', { name: 'Fit (a judgment)' });
  await fit.getByLabel('Fit', { exact: true }).selectOption('Poor');
  await fit.getByLabel('Reason for the new fit').fill('They need an on-site install');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('[data-sonner-toast]')).toContainText('Cedar saved');
  await expect(opened(page)).toHaveText('Cedar');
  await expect(
    page.getByRole('region', { name: 'Open, outside the filters' }).getByRole('link'),
  ).toContainText('Cedar');
});
