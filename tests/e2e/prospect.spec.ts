import { expect, openEditors, openHistory, row, rows, test } from './fixtures';

const facts = (page: import('@playwright/test').Page) =>
  page.getByRole('region', { name: 'Observed' }).getByRole('group');

test('opens Cedar by its address with facts, judgment and rule output apart', async ({ page }) => {
  await page.goto('/prospects/cedar');
  await expect(page.getByRole('heading', { name: 'Cedar', level: 2 })).toBeVisible();

  const observed = page.getByRole('region', { name: 'Observed' });
  await expect(facts(page)).toHaveCount(4);
  expect(
    await facts(page).evaluateAll((all) => all.map((one) => one.getAttribute('aria-label'))),
  ).toEqual(['Buyer', 'Budget', 'Decision window', 'Special request']);
  await expect(observed.getByText('Not asked', { exact: true })).toHaveCount(4);

  const judgment = page.getByRole('region', { name: 'Judgment' });
  await expect(judgment).toContainText('Fit: Apparent');

  const output = page.getByRole('region', { name: 'Rule output' });
  await expect(output).toContainText('not a prediction');
  await expect(output).toContainText('Lane: Qualify');
  await expect(output).toContainText('Who signs, by when?');
  await expect(output).toContainText('Open: neither the buyer nor the budget is confirmed.');
  await expect(output).toContainText('record the facts named as open, or revise the fit');

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Cedar', level: 2 })).toBeVisible();
  await expect(output).toContainText('Lane: Qualify');
});

test('lists unknown facts first, with source notes and "also ask" on Birch', async ({ page }) => {
  await page.goto('/');
  await row(page, 'Birch').click();
  await expect(page).toHaveURL(/\/prospects\/birch$/);
  await expect(facts(page)).toHaveCount(4);
  expect(
    await facts(page).evaluateAll((all) => all.map((one) => one.getAttribute('aria-label'))),
  ).toEqual(['Budget', 'Special request', 'Buyer', 'Decision window']);
  const window = page.getByRole('form').getByRole('group', { name: 'Decision window' });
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
  await expect(output).toContainText(
    'To lift the hold, revise the fit, the special request or the buyer.',
  );
});

test('says so when the prospect does not exist, with a way back', async ({ page }) => {
  await page.goto('/prospects/nobody');
  await expect(page.getByText('There is no prospect "nobody".')).toBeVisible();
  await page.getByRole('link', { name: 'Back to the queue' }).click();
  await expect(rows(page)).toHaveCount(6);
});

test('lists the updates and plans with role, time and before and after', async ({
  page,
  request,
}) => {
  await page.goto('/prospects/cedar');
  const history = page.getByRole('region', { name: 'History' });
  await openHistory(page);
  await expect(history).toContainText('Nothing has been recorded yet.');

  const { revision, prospects } = await (await request.get('/api/workspace')).json();
  const version = prospects.find((p: { id: string }) => p.id === 'cedar').version;
  const fact = { status: 'known', value: 'Ana signs', sourceNote: 'Call on Monday' };
  const update = { version, role: 'rep', facts: { decision_maker: fact } };
  expect((await request.post('/api/prospects/cedar/updates', { data: update })).status()).toBe(200);
  const slots = ['birch', 'delta', 'cedar'].map((prospectId) => ({ prospectId }));
  const plan = { revision: revision + 1, role: 'manager', slots };
  expect((await request.put('/api/plan', { data: plan })).status()).toBe(200);

  await page.reload();
  await openHistory(page);
  const entries = history.getByRole('listitem');
  await expect(entries.nth(0)).toContainText(
    /Plan confirmed · Manager · \w{3} \d+, \d{4} \d\d:\d\d/,
  );
  await expect(entries.nth(0)).toContainText("Today's plan: None → Birch, Delta, Cedar");
  await expect(entries.nth(1)).toContainText('Update · Rep');
  await expect(entries.nth(1)).toContainText('Buyer: Not asked → Confirmed: Ana signs');
  await expect(entries.nth(1)).toContainText(
    'Question to answer: Who signs, by when? → When will they decide?',
  );
  await page.goto('/prospects/birch');
  await openHistory(page);
  await expect(history.getByRole('listitem')).toHaveCount(1); // the plan only
});

test('offers one form with a visible label on every input', async ({ page }) => {
  await page.goto('/prospects/cedar');
  const form = page.getByRole('form', { name: 'Record update' });
  const group = (name: string) => form.getByRole('group', { name });
  await openEditors(page);
  for (const fact of ['Buyer', 'Budget', 'Decision window', 'Special request']) {
    await expect(group(fact).getByLabel('Status')).toHaveValue('not_asked');
    // A fact has no value field until it is confirmed.
    await expect(group(fact).getByRole('textbox')).toHaveCount(0);
    await group(fact).getByLabel('Status').selectOption('Confirmed');
    await expect(group(fact).getByLabel('Source note')).toBeVisible();
  }
  await expect(group('Buyer').getByLabel('As stated')).toBeVisible();
  await expect(group('Decision window').getByLabel('Days from the sample day')).toBeVisible();
  await expect(group('Decision window').getByLabel('Words as stated')).toBeVisible();
  await expect(group('Special request').getByLabel('What they asked for')).toBeVisible();
  await expect(group('Special request').getByLabel('Can we support it?')).toBeVisible();

  const fit = group('Fit (a judgment)');
  await expect(fit.getByLabel('Fit', { exact: true })).toHaveValue('apparent');
  await expect(fit.getByLabel('Reason for the new fit')).toHaveCount(0);
  await fit.getByLabel('Fit', { exact: true }).selectOption('Strong');
  await expect(fit.getByLabel('Reason for the new fit')).toBeVisible();

  const action = group('Next action');
  await expect(action.getByLabel('What happens next')).toHaveValue('');
  await expect(action.getByLabel('Owner')).toHaveValue('');
  await expect(action.getByLabel('Follow-up date')).toHaveValue('');
});

test('labels the Manager and Rep switch as a simulation', async ({ page }) => {
  await page.goto('/');
  const role = page.getByLabel('Acting as');
  await expect(role.locator('option')).toHaveText(['Manager (simulated)', 'Rep (simulated)']);
  await role.selectOption('Rep (simulated)');
  await expect(role).toHaveValue('rep');
});
