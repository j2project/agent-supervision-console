import type { Page } from '@playwright/test';

export interface View { name: string; path: string; go?: (page: Page) => Promise<void> }

export async function stopLetters(page: Page) {
  await page.getByRole('button', { name: 'Stop Letter drafts' }).click();
  await page.getByRole('radio', { name: 'It is doing the wrong thing' }).check();
  await page.getByRole('button', { name: 'Stop it' }).click();
}

export const VIEWS: readonly View[] = [
  { name: 'Console', path: '/' },
  { name: 'One stopped', path: '/', go: stopLetters },
];
