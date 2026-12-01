import type { Page } from '@playwright/test';
import { expect, openProspect, row, test } from './fixtures';

const panel = (page: Page) => page.getByRole('region', { name: 'Draft from a call note' });
const group = (page: Page, name: string) =>
  page.getByRole('form', { name: 'Record update' }).getByRole('group', { name });
const quote = 'Ana signs the order herself.';
const result = {
  accepted: [{ key: 'decision_maker', status: 'known', value: 'Ana Ruiz', quote }],
  rejected: [
    {
      claim: { key: 'budget', status: 'known', value: '$70k', quote: 'budget is set' },
      why: 'not_in_note',
    },
  ],
};
/** Says a model is connected. The answers are stubbed, so no test calls a paid API. */
const connectModel = async (page: Page, status = 200, body: unknown = result) => {
  await page.route('**/api/workspace', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), aiAvailable: true } });
  });
  await page.route('**/note', (route) => route.fulfill({ status, json: body }));
};

test('says the feature is off when no model is connected, and the form still works', async ({
  page,
}) => {
  await page.goto('/prospects/cedar');
  await expect(panel(page)).toContainText('Off: no model is connected');
  await expect(panel(page).getByRole('button', { name: 'Suggest facts' })).toBeDisabled();
});

test('puts an accepted fact in the form with its quote, and saves nothing by itself', async ({
  page,
  request,
}) => {
  await connectModel(page);
  await page.goto('/prospects/cedar');
  await panel(page).getByRole('button', { name: 'Use a sample note' }).click();
  await panel(page).getByRole('button', { name: 'Suggest facts' }).click();
  await expect(panel(page)).toContainText(quote);
  await expect(panel(page)).toContainText('the quote is not in the note word for word');
  await panel(page).getByRole('button', { name: 'Put in the form: Buyer' }).click();
  await expect(group(page, 'Buyer').getByLabel('As stated')).toHaveValue('Ana Ruiz');
  await expect(group(page, 'Buyer').getByLabel('Source note')).toHaveValue(quote);

  const { prospects } = await (await request.get('/api/workspace')).json();
  const cedar = prospects.find((p: { id: string }) => p.id === 'cedar');
  expect(cedar.facts.decision_maker.status).toBe('not_asked');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Observed' })).toContainText('Ana Ruiz');
  await expect(row(page, 'Cedar')).not.toContainText('Unsaved draft');
});

test('keeps the note when the model fails', async ({ page }) => {
  await connectModel(page, 502, { code: 'AI_FAILED', message: '' });
  await page.goto('/prospects/cedar');
  await panel(page).getByLabel('Call note').fill('Ana signs the order herself.');
  await panel(page).getByRole('button', { name: 'Suggest facts' }).click();
  await expect(panel(page)).toContainText('The model did not answer. Your note is kept');
  await expect(panel(page).getByLabel('Call note')).toHaveValue('Ana signs the order herself.');
});

test('keeps the note and its suggestions while another prospect is open', async ({ page }) => {
  await connectModel(page);
  await page.goto('/prospects/cedar');
  await panel(page).getByRole('button', { name: 'Use a sample note' }).click();
  await panel(page).getByRole('button', { name: 'Suggest facts' }).click();
  await expect(panel(page)).toContainText(quote);
  await openProspect(page, 'Fern');
  await expect(panel(page).getByLabel('Call note')).toHaveValue('');
  await expect(panel(page)).not.toContainText(quote);
  await openProspect(page, 'Cedar');
  await expect(panel(page)).toContainText(quote);
  await expect(panel(page).getByLabel('Call note')).not.toHaveValue('');
});
