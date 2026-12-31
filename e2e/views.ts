import type { Page } from '@playwright/test';

export interface View {
  name: string;
  path: string;
  go?: (page: Page) => Promise<void>;
}

export async function stopLetters(page: Page) {
  await page.getByRole('button', { name: 'Stop Letter drafts' }).click();
  await page.getByRole('radio', { name: 'It is doing the wrong thing' }).check();
  await page.getByRole('button', { name: 'Stop it' }).click();
}
export async function askRestart(page: Page) {
  await page.getByRole('button', { name: 'Ask to restart Letter drafts' }).click();
  await page.getByLabel('What was fixed?').fill('The address in the letter template');
  await page.getByRole('button', { name: 'Ask Dana' }).click();
}
export async function sendBack(page: Page) {
  await page.getByRole('button', { name: 'Send back' }).click();
  await page.getByRole('radio', { name: 'It doesn’t match the record' }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Send back' }).click();
}
/** Approves the text to 62 people, then stops the agent that sends it. */
export async function stopAfterApproving(page: Page) {
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.goto('/#/agent/visits');
  await page.getByRole('button', { name: 'Stop Visit reminders' }).click();
  await page.getByRole('radio', { name: 'It is doing the wrong thing' }).check();
  await page.getByRole('button', { name: 'Stop it' }).click();
}
export const offerShift = (page: Page) =>
  page.getByRole('button', { name: 'Offer the shift to Dana' }).click();
export async function takeShift(page: Page) {
  await offerShift(page);
  for (const box of await page.getByRole('checkbox').all()) await box.check();
  await page.getByRole('button', { name: 'Take the shift as Dana' }).click();
}

export const VIEWS: readonly View[] = [
  { name: 'Waiting', path: '/' },
  { name: 'A request that doesn’t match', path: '/#/request/priya' },
  {
    name: 'The prescriber decides',
    path: '/#/request/tomas',
    go: async (page) => {
      await page.getByRole('button', { name: 'Pass to Dr. Osei' }).click();
      await page.getByRole('button', { name: 'Answer as Dr. Osei' }).click();
    },
  },
  { name: 'Agents, one stopped', path: '/#/agents', go: stopLetters },
  { name: 'One agent, stopped', path: '/#/agent/letters', go: stopLetters },
  {
    name: 'Dana decides',
    path: '/#/agent/letters',
    go: async (page) => {
      await stopLetters(page);
      await askRestart(page);
      await page.getByRole('button', { name: /Answer as Dana/ }).click();
    },
  },
  {
    name: 'One agent, something to check',
    path: '/#/request/closing',
    go: stopAfterApproving,
  },
  { name: 'History', path: '/#/history' },
  {
    name: 'History, nothing found',
    path: '/#/history',
    go: (page) => page.getByLabel('Search').fill('zebra'),
  },
  { name: 'Handover', path: '/#/handover' },
  { name: 'Handover, being read', path: '/#/handover', go: offerShift },
  { name: 'Handed over', path: '/#/handover', go: takeShift },
];
