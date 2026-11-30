import { expect, test } from './fixtures';

const names = ['Alder', 'Birch', 'Cedar', 'Delta', 'Elm', 'Fern'];

test('lists the seeded prospects after login', async ({ page }) => {
  await page.goto('/');
  for (const name of names) {
    await expect(page.getByRole('table').getByRole('link', { name })).toBeVisible();
  }
  await expect(page.getByRole('table').getByRole('link')).toHaveCount(names.length);
  await expect(page.getByText(/Sample day/)).toBeVisible();
});

test('Reset raises the revision, and it is still shown after a reload', async ({ page }) => {
  await page.goto('/');
  const revision = page.getByTestId('revision');
  const before = Number(await revision.textContent());
  expect(before).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Reset the data' }).click();
  await expect(revision).toHaveText(String(before + 1));

  await page.reload();
  await expect(revision).toHaveText(String(before + 1));
});

test('shows no prospect name without a login', async ({ browser }) => {
  const context = await browser.newContext({ httpCredentials: undefined });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByText('Log in to see the prospects.')).toBeVisible();
  for (const name of names) {
    await expect(page.getByText(name)).toHaveCount(0);
  }
  await context.close();
});
