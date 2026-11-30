import type { Page } from '@playwright/test';
import { expect, test, today } from './fixtures';

// The README's Cedar walkthrough, step for step (D27). Change the two together.
const group = (page: Page, name: string) =>
  page.getByRole('form', { name: 'Record update' }).getByRole('group', { name });
const region = (page: Page, name: string) => page.getByRole('region', { name });
const save = (page: Page) => page.getByRole('button', { name: 'Save update' }).click();
const notice = (page: Page, text: string) => page.getByRole('alert').filter({ hasText: text });

test('Cedar goes from an unknown buyer to Advance with a saved next action', async ({ page }) => {
  // 1. Open Cedar from the queue: Qualify, third, "Who signs, by when?".
  await page.goto('/');
  const row = page.getByRole('table').getByRole('row').filter({ hasText: 'Cedar' });
  await expect(row).toContainText('Qualify');
  await expect(row).toContainText('Who signs, by when?');
  await expect(row.getByRole('cell').nth(7)).toHaveText('3');
  await row.getByRole('link', { name: 'Cedar' }).click();
  await expect(region(page, 'Rule output')).toContainText('Lane: Qualify');

  // 2. Record the buyer as confirmed and the decision window as 21 days, each with a source note.
  const buyer = group(page, 'Buyer');
  await buyer.getByLabel('Status').selectOption('Confirmed');
  await buyer.getByLabel('As stated').fill('Buyer confirmed');
  await buyer.getByLabel('Source note').fill('Call with their operations lead');
  const window = group(page, 'Decision window');
  await window.getByLabel('Status').selectOption('Confirmed');
  await window.getByLabel('Days from the sample day').fill('21');
  await window.getByLabel('Words as stated').fill('within three weeks');
  await window.getByLabel('Source note').fill('Call with their operations lead');
  await save(page);

  // 3. Cedar is still on Qualify, third, now with "What confirms the fit?".
  await expect(notice(page, 'Cedar saved')).toContainText(
    'Lane: Qualify → Qualify. Queue position: 3 → 3.',
  );
  await expect(region(page, 'Rule output')).toContainText('Lane: Qualify');
  await expect(region(page, 'Rule output')).toContainText('What confirms the fit?');
  await notice(page, 'Cedar saved').getByRole('button', { name: 'Dismiss' }).click();
  await expect(notice(page, 'Cedar saved')).toHaveCount(0);

  // 4. Revise the fit to Strong with a reason. Cedar moves to Advance, queue 3 → 2.
  const fit = group(page, 'Fit (a judgment)');
  await fit.getByLabel('Fit', { exact: true }).selectOption('Strong');
  await fit.getByLabel('Reason for the new fit').fill('Their workflow matches our standard setup');
  await save(page);
  await expect(notice(page, 'Cedar saved')).toContainText(
    'Lane: Qualify → Advance. Queue position: 3 → 2.',
  );

  // 5. An action without an owner and a date is refused, and what was typed stays.
  const action = group(page, 'Next action');
  await action.getByLabel('What happens next').fill('Send the order form to the buyer');
  await save(page);
  await expect(action.getByText('Choose an owner.')).toBeVisible();
  await expect(action.getByText('Choose a follow-up date.')).toBeVisible();
  await expect(action.getByLabel('What happens next')).toHaveValue(
    'Send the order form to the buyer',
  );

  // 6. Record the next action with Rep 1 as owner and a follow-up date, and save.
  await action.getByLabel('Owner').selectOption('Rep 1');
  await action.getByLabel('Follow-up date').fill(today());
  await save(page);
  await expect(region(page, 'Next action')).toContainText('Send the order form to the buyer');

  // 7. Reload: the facts, the fit reason, the lane, the reasons and the action are still there.
  await page.reload();
  const observed = region(page, 'Observed');
  await expect(observed).toContainText('Confirmed: Buyer confirmed');
  await expect(observed).toContainText('"within three weeks" (21 days from the sample day)');
  await expect(observed).toContainText('Call with their operations lead');
  await expect(region(page, 'Judgment')).toContainText('Fit: Strong');
  await expect(region(page, 'Judgment')).toContainText('Their workflow matches our standard setup');
  const output = region(page, 'Rule output');
  await expect(output).toContainText('Lane: Advance');
  await expect(output).toContainText('Queue position: 2');
  await expect(output).toContainText(
    'the buyer is confirmed, and the stated decision is in 21 days',
  );
  await expect(output).toContainText('Also ask: Budget');
  await expect(region(page, 'Next action')).toContainText(
    `Send the order form to the buyer · Owner: Rep 1 · Follow-up: ${today()}`,
  );
  await expect(action.getByLabel('What happens next')).toHaveValue(
    'Send the order form to the buyer',
  );

  // 8. Back in the queue, Cedar is second, and its slot in today's plan is ready.
  await page.getByRole('link', { name: 'Back to the queue' }).click();
  await expect(page.getByRole('table').getByRole('link')).toHaveText([
    'Birch',
    'Cedar',
    'Delta',
    'Fern',
    'Elm',
    'Alder',
  ]);
  const slot = region(page, "Today's plan").getByRole('listitem').filter({ hasText: 'Cedar' });
  await expect(slot).toContainText('Suggested · Ready');
});

test('a filter with no matches names the filters and can be cleared', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Lane').selectOption('Hold');
  await page.getByLabel('Fit').selectOption('Strong');
  await expect(page.getByText('No prospects match: lane is Hold, fit is Strong.')).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).click();
  await expect(page.getByRole('table').getByRole('link')).toHaveCount(6);
});
