import type { APIRequestContext, Page } from '@playwright/test';
import { expect, test, today } from './fixtures';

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
  await expect(slots(page).nth(2)).toContainText(
    'First in Qualify, ahead of Fern: higher potential annual contract value.',
  );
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

test('marks an action written for an earlier question, and Keep makes the slot ready', async ({
  page,
  request,
}) => {
  const action = { text: 'Ask who signs the order', owner: 'rep_1', followUpDate: today() };
  await updateCedar(request, { action });
  await page.goto('/');
  await expect(plan(page).getByRole('heading')).toHaveText("Today's plan · 1 of 3 ready");
  await expect(slots(page).nth(2)).toContainText('Suggested · Ready');
  await expect(slots(page).nth(2)).toContainText('Question to answer: Who signs, by when?');
  await expect(slots(page).nth(2)).toContainText(
    `Ask who signs the order · Owner: Rep 1 · Follow-up: ${today()}`,
  );

  // Cedar stays on Qualify, but its question changes from "Who signs, by when?".
  const fact = (value: unknown) => ({ status: 'known', value, sourceNote: 'Call on Monday' });
  const window = fact({ days: 21, asStated: 'in three weeks' });
  await updateCedar(request, {
    facts: { decision_maker: fact('Ana signs'), decision_window: window },
  });
  await page.goto('/prospects/cedar');
  const nextAction = page.getByRole('region', { name: 'Next action' });
  await expect(nextAction).toContainText('Written for an earlier question');
  await page.goto('/');
  await expect(plan(page).getByRole('heading')).toHaveText("Today's plan · 0 of 3 ready");
  await expect(slots(page).nth(2)).toContainText('Lane: Qualify');
  await expect(slots(page).nth(2)).toContainText('Suggested · Needs action');
  await expect(slots(page).nth(2)).toContainText('Written for an earlier question');

  await slots(page).nth(2).getByRole('button', { name: 'Keep: Cedar' }).click();
  await expect(slots(page).nth(2)).toContainText('Suggested · Ready');
  await expect(plan(page).getByRole('heading')).toHaveText("Today's plan · 1 of 3 ready");
  await expect(plan(page).getByText('Written for an earlier question')).toHaveCount(0);
});

test('Reset asks for confirmation, and cancelling changes nothing', async ({ page, request }) => {
  await updateCedar(request, poorFit);
  await page.goto('/');
  const revision = await page.getByTestId('revision').textContent();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Reset the data?' });
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('revision')).toHaveText(String(revision));
  await expect(names(page)).toHaveText(['Birch', 'Delta', 'Fern']);

  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await dialog.getByRole('button', { name: 'Reset the data' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'new sample day' })).toBeVisible();
  await expect(names(page)).toHaveText(['Birch', 'Delta', 'Cedar']);
});

test('Reset from a prospect returns to the queue, so no old value stays in the form', async ({
  page,
}) => {
  await page.goto('/prospects/cedar');
  await page.getByLabel('What happens next').fill('Ask who signs the order');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await page.getByRole('button', { name: 'Reset the data' }).click();
  await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible();
  await page.getByRole('table').getByRole('link', { name: 'Cedar' }).click();
  await expect(page.getByLabel('What happens next')).toHaveValue('');
});
