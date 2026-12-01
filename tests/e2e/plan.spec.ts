import type { APIRequestContext, Page } from '@playwright/test';
import { expect, openProspect, row, test, today } from './fixtures';

const plan = (page: Page) => page.getByRole('region', { name: "Today's plan" });
const slots = (page: Page) => plan(page).getByRole('link');
const heading = (page: Page) => plan(page).getByRole('heading');
const slotDetail = (page: Page) => page.getByRole('region', { name: 'In the confirmed plan' });
const confirm = (page: Page) => page.getByRole('button', { name: 'Confirm plan' }).click();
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
  await page.goto('/prospects/cedar');
  await expect(heading(page)).toHaveText('Today, suggested · 0 of 3 ready');
  await expect(slots(page)).toContainText(['Birch', 'Delta', 'Cedar']);
  await expect(slots(page)).toContainText(Array(3).fill('Needs a next action'));

  await confirm(page);
  await expect(heading(page)).toHaveText('Today, confirmed · 0 of 3 ready');
  await page.reload();
  await expect(heading(page)).toHaveText('Today, confirmed · 0 of 3 ready');
  await expect(slots(page)).toContainText(['Birch', 'Delta', 'Cedar']);
  await expect(slotDetail(page)).toContainText(
    'First in Qualify, ahead of Fern: higher potential annual contract value.',
  );
  await expect(page.getByRole('button', { name: 'Confirm plan' })).toHaveCount(0);
});

test('swaps Cedar for the next in line only with a reason, and keeps the reason', async ({
  page,
}) => {
  await page.goto('/prospects/cedar');
  await page.getByRole('button', { name: 'Swap out of today' }).click();
  const dialog = page.getByRole('dialog', { name: 'Replace Cedar' });
  await expect(dialog.getByLabel('Replace with')).toHaveValue('fern');
  await dialog.getByRole('button', { name: 'Replace and confirm' }).click();
  await expect(dialog.getByText('Give a reason of at least 10 characters')).toBeVisible();

  await dialog.getByLabel('Reason').fill('Their budget call is today');
  await dialog.getByRole('button', { name: 'Replace and confirm' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(slots(page)).toContainText(['Birch', 'Delta', 'Fern']);
  await page.reload();
  await openProspect(page, 'Fern');
  await expect(slotDetail(page)).toContainText("Manager's reason: Their budget call is today");
});

test('puts a prospect in a chosen slot', async ({ page }) => {
  await page.goto('/prospects/elm');
  await page.getByRole('button', { name: 'Put in today' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Replace with')).toHaveValue('elm');
  await dialog.getByLabel('Slot to change').selectOption('Delta');
  await dialog.getByLabel('Reason').fill('Their engineer is free only today');
  await dialog.getByRole('button', { name: 'Replace and confirm' }).click();
  await expect(slots(page)).toContainText(['Birch', 'Cedar', 'Elm']);
});

test('keeps a confirmed plan when a fact changes, and says the suggestion differs', async ({
  page,
  request,
}) => {
  await page.goto('/prospects/cedar');
  await confirm(page);
  await expect(heading(page)).toContainText('confirmed');
  await updateCedar(request, poorFit);
  await page.reload();

  await expect(page.getByText('The suggestion now differs: Birch, Delta, Fern.')).toBeVisible();
  await expect(plan(page)).toContainText('Cedar');
  await expect(slotDetail(page)).toContainText('Lane: Qualify · now Hold');
});

test('refuses to confirm a suggestion that changed, and shows the new one', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await expect(slots(page)).toContainText(['Birch', 'Delta', 'Cedar']);
  await updateCedar(request, poorFit);
  await confirm(page);

  await expect(page.getByText(/Facts changed since this page loaded/)).toBeVisible();
  await expect(slots(page)).toContainText(['Birch', 'Delta', 'Fern']);
  await confirm(page);
  await expect(heading(page)).toContainText('confirmed');
});

test('marks an action written for an earlier question, and Keep makes the slot ready', async ({
  page,
  request,
}) => {
  const action = { text: 'Ask who signs the order', owner: 'rep_1', followUpDate: today() };
  await updateCedar(request, { action });
  await page.goto('/prospects/cedar');
  await expect(heading(page)).toHaveText('Today, suggested · 1 of 3 ready');
  await expect(row(page, 'Cedar')).toContainText('Ready: Noor (Rep 1)');

  // Cedar stays on Qualify, but its question changes from "Who signs, by when?".
  const fact = (value: unknown) => ({ status: 'known', value, sourceNote: 'Call on Monday' });
  const window = fact({ days: 21, asStated: 'in three weeks' });
  await updateCedar(request, {
    facts: { decision_maker: fact('Ana signs'), decision_window: window },
  });
  await page.reload();
  await expect(heading(page)).toHaveText('Today, suggested · 0 of 3 ready');
  await expect(row(page, 'Cedar')).toContainText('Needs a next action');
  const nextAction = page.getByRole('region', { name: 'Next action' });
  await expect(nextAction).toContainText('Written for an earlier question');

  await nextAction.getByRole('button', { name: 'Keep: Cedar' }).click();
  await expect(heading(page)).toHaveText('Today, suggested · 1 of 3 ready');
  await expect(nextAction).not.toContainText('Written for an earlier question');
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
  await expect(slots(page)).toContainText(['Birch', 'Delta', 'Fern']);

  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await dialog.getByRole('button', { name: 'Reset the data' }).click();
  await expect(
    page.locator('[data-sonner-toast]').filter({ hasText: 'new sample day' }),
  ).toBeVisible();
  await expect(slots(page)).toContainText(['Birch', 'Delta', 'Cedar']);
});

test('Reset leaves no old value in the form, also on the first prospect', async ({ page }) => {
  for (const id of ['cedar', 'birch']) {
    await page.goto(`/prospects/${id}`);
    await page.getByLabel('What happens next').fill('Ask who signs the order');
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await page.getByRole('button', { name: 'Reset the data' }).click();
    await expect(page).toHaveURL(/\/$/);
    await openProspect(page, id === 'cedar' ? 'Cedar' : 'Birch');
    await expect(page.getByLabel('What happens next')).toHaveValue('');
  }
});

test('a confirmed slot that is no longer suggested does not block changing another', async ({
  page,
  request,
}) => {
  await page.goto('/prospects/delta');
  await confirm(page);
  await expect(heading(page)).toContainText('confirmed');
  await updateCedar(request, poorFit);
  await page.reload();
  await page.getByRole('button', { name: 'Swap out of today' }).click();
  const dialog = page.getByRole('dialog', { name: 'Replace Delta' });
  await dialog.getByLabel('Replace with').selectOption('Elm');
  await dialog.getByLabel('Reason').fill('Their engineer is free only today');
  await dialog.getByRole('button', { name: 'Replace and confirm' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(slots(page)).toHaveCount(3);
  for (const name of ['Birch', 'Elm', 'Cedar']) await expect(plan(page)).toContainText(name);
  await openProspect(page, 'Cedar');
  await expect(slotDetail(page)).toContainText('Lane: Qualify · now Hold');
});
