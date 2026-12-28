import { expect, test } from '@playwright/test';
import { stopLetters } from './views';

test('one person stops an agent, and it takes two to start it again', async ({ page }) => {
  await page.goto('/');
  await stopLetters(page);
  // Undo here would let one person restart the agent.
  await expect(page.getByRole('region', { name: 'Notifications' }).getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Approve' }).nth(1)).toHaveAttribute('aria-disabled', 'true');
  await expect(page.getByText(/someone has to tell members another way/)).toBeVisible();
  await page.getByRole('button', { name: 'Ask to restart Letter drafts' }).click();
  await page.getByRole('button', { name: /Answer as Dana/ }).click();
  await expect(page.getByRole('button', { name: 'Stop Letter drafts' })).toBeVisible();
});

test('an approval that can’t be taken back doesn’t offer Undo', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('(2) Needs you | Agent Supervision');
  await page.getByRole('button', { name: 'Approve' }).first().click();
  await expect(page.getByRole('region', { name: 'Needs you' })).toBeFocused();
  await expect(page.getByText('Nothing waiting')).toBeVisible();
  const news = page.getByRole('region', { name: 'Notifications' });
  await expect(news).toContainText('call the pharmacy');
  await expect(news.getByRole('button', { name: 'Undo' })).toHaveCount(0);
});
