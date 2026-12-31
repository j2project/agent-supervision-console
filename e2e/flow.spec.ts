import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  askRestart,
  offerShift,
  sendBack,
  stopAfterApproving,
  stopLetters,
  takeShift,
} from './views';

const news = (page: Page) => page.getByRole('region', { name: 'Notifications' });
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });

test('one person stops an agent, and it takes two to start it again', async ({ page }) => {
  await page.goto('/#/agents');
  await stopLetters(page);
  await expect(news(page)).toContainText('Letter drafts is stopped');
  // Undo here would let one person restart the agent.
  await expect(news(page).getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await button(page, 'Ask to restart Letter drafts').click();
  await button(page, 'Ask Dana').click();
  await expect(page.getByText('Dana can’t judge a restart without this.')).toBeVisible();
  await page.getByLabel('What was fixed?').fill('The address in the letter template');
  await button(page, 'Ask Dana').click();
  await button(page, /Answer as Dana/).click();
  await expect(page.getByRole('dialog')).toContainText('The address in the letter template');
  await button(page, 'Not yet').click();
  await expect(news(page)).toContainText('Letter drafts stays stopped');
  await askRestart(page);
  await button(page, /Answer as Dana/).click();
  await button(page, 'Agree to restart').click();
  await expect(button(page, 'Stop Letter drafts')).toBeVisible();
});

test('a double-click never answers for the second person', async ({ page }) => {
  await page.goto('/#/agents');
  await stopLetters(page);
  await button(page, 'Ask to restart Letter drafts').dblclick();
  await page.getByLabel('What was fixed?').fill('The address');
  await button(page, 'Ask Dana').dblclick();
  await expect(button(page, 'Stop Letter drafts')).toHaveCount(0);
  await page.goto('/#/request/tomas');
  await button(page, 'Pass to Dr. Osei').dblclick();
  await expect(news(page)).toContainText('Passed to Dr. Osei.');
  await expect(news(page)).not.toContainText('pharmacy');
});

test('a stopped agent leaves its requests to a person, who closes them once', async ({ page }) => {
  await page.goto('/#/agent/letters');
  await stopLetters(page);
  await expect(page.getByText('anything urgent has to be written by hand')).toBeVisible();
  await page.getByRole('link', { name: /new address/ }).click();
  await expect(button(page, 'Approve')).toHaveCount(0);
  await button(page, 'Done by hand').click();
  await button(page, 'Close the request').click();
  await expect(page.getByText('Say what was done first.')).toBeVisible();
  await page.getByLabel('What was done, and by whom?').fill('Lee mailed all 212');
  await button(page, 'Close the request').click();
  await expect(page.getByRole('link', { name: /Westside/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.getByText('What was done: Lee mailed all 212')).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  test(`the opening band stands out from the page, ${theme}`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('j2pro-theme', t), theme);
    await page.goto('/');
    await page.getByRole('heading', { level: 1 }).waitFor();
    const ratio = await page.evaluate(() => {
      const light = (el: Element) => {
        const [r = 0, g = 0, b = 0] = (
          getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? []
        ).map((v) => {
          const c = Number(v) / 255;
          return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const band = document.querySelector('.board');
      if (!band) return 0;
      const [low = 0, high = 0] = [light(band), light(document.body)].sort((a, b) => a - b);
      return (high + 0.05) / (low + 0.05);
    });
    expect(ratio).toBeGreaterThan(1.15);
  });
}

for (const width of [768, 1280, 1440]) {
  test(`the board says which agent is stopped, beside its own name, at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/#/agents');
    await stopLetters(page);
    await page.getByRole('link', { name: /^Waiting/ }).click();
    const crew = page.getByRole('list', { name: 'Agents on this shift' });
    await expect(crew.getByText('Running')).toHaveCount(3);
    await expect(crew.getByRole('listitem').filter({ hasText: 'Letter drafts' })).toContainText(
      'Stopped',
    );
    // Sideways, a status has to be nearer to its own name than to the next agent.
    const wrong = await crew.evaluate((ul) =>
      [...ul.children].flatMap((li) => {
        const [name, status, next] = [
          li.querySelector('strong'),
          li.querySelector('.small'),
          li.nextElementSibling,
        ].map((e) => e?.getBoundingClientRect());
        if (!name || !status) return ['no name or status'];
        return next?.top === li.getBoundingClientRect().top &&
          status.left - name.right >= next.left - status.right
          ? [li.textContent]
          : [];
      }),
    );
    expect(wrong).toEqual([]);
  });
}

test('stopping everything says what is left to do', async ({ page }) => {
  await page.goto('/');
  const crew = page.getByRole('list', { name: 'Agents on this shift' });
  await expect(crew.getByText('Running')).toHaveCount(4);
  await button(page, 'Stop all').click();
  await page.getByRole('radio', { name: 'I’m not sure, and it should wait' }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Stop all' }).click();
  await expect(page.getByText('Five requests need someone to act by hand.')).toBeVisible();
  await expect(crew.getByText('Stopped')).toHaveCount(4);
  await expect(button(page, 'Stop all')).toHaveAttribute('aria-disabled', 'true');
  await page.getByRole('link', { name: 'See everything to do by hand' }).click();
  await expect(page.getByRole('heading', { name: 'Stopped agents' })).toBeVisible();
});

test('a refill goes to the prescriber, and a yes can’t be taken back', async ({ page }) => {
  await page.goto('/#/request/tomas');
  await expect(button(page, 'Approve')).toHaveCount(0);
  await button(page, 'Pass to Dr. Osei').click();
  await expect(news(page).getByRole('button', { name: 'Undo' })).toBeVisible();
  await button(page, 'Answer as Dr. Osei').click();
  await button(page, 'Approve the refill').click();
  await expect(news(page)).toContainText('it went to the pharmacy');
  await expect(page.getByRole('link', { name: /Tomas R/ })).toHaveCount(0);
  // The Undo for passing it on must not outlive the approval.
  await expect(news(page).getByRole('button', { name: 'Undo' })).toHaveCount(0);
  await page.getByRole('link', { name: 'History' }).click();
  await expect(page.getByText('Approved: Refill lisinopril for Tomas R.')).toBeVisible();
});

test('a dose that doesn’t match can be asked about, and never approved', async ({ page }) => {
  await page.goto('/#/request/priya');
  await expect(page.getByText('The medicine list says 500 mg twice a day.')).toBeVisible();
  await button(page, 'Ask Dr. Osei which dose is right').click();
  await button(page, 'Answer as Dr. Osei').click();
  await expect(button(page, 'Approve the refill')).toHaveCount(0);
  await button(page, 'Answer and send back').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Send back' }).click();
  await expect(page.getByText('Choose a reason first.')).toBeVisible();
  await page.getByRole('radio', { name: 'Keep the dose on the medicine list' }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Send back' }).click();
  // It comes back to the supervisor, because Priya still needs tablets.
  await expect(page.getByRole('link', { name: /Priya N/ })).toContainText('Sent back, still to do');
});

test('the list is in order, and the tab counts what needs you', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('(5) Waiting for you | Agent Supervision');
  await expect(
    page.getByRole('list', { name: 'Requests, soonest first' }).getByRole('listitem').first(),
  ).toContainText('62 people');
  await button(page, 'Approve').click();
  await expect(page).toHaveTitle('(4) Waiting for you | Agent Supervision');
  await expect(news(page).getByRole('button', { name: 'Undo' })).toHaveCount(0);
  // Focus lands on the next request, not on its Approve button.
  await expect(page.locator('.detail')).toBeFocused();
  await expect(page.locator('.detail')).toContainText('Tomas R.');
});

test('sending a letter back can be undone, and focus goes back to it', async ({ page }) => {
  await page.goto('/#/request/ben');
  await sendBack(page);
  await expect(page.getByRole('link', { name: /Ben K/ })).toContainText('Sent back, still to do');
  await news(page).getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('link', { name: /Ben K/ })).not.toContainText('Sent back');
  await expect(page.locator('.detail')).toBeFocused();
});

test('going back in the browser closes a question', async ({ page }) => {
  await page.goto('/#/agents');
  await page.getByRole('link', { name: 'Limits and recent work: Letter drafts' }).click();
  await button(page, 'Stop Letter drafts').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Your agents, and how far each one may go',
  );
});

test('a question that was left behind doesn’t come back', async ({ page }) => {
  await page.goto('/#/agents');
  await page.getByRole('link', { name: 'Limits and recent work: Letter drafts' }).click();
  await button(page, 'Stop Letter drafts').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goForward();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Letter drafts');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('an item that changed has to be read again', async ({ page }) => {
  await page.goto('/#/request/ben');
  await sendBack(page);
  await page.getByRole('link', { name: 'Handover' }).click();
  await offerShift(page);
  const ben = page.getByRole('checkbox', { name: /Ben K/ });
  for (const box of await page.getByRole('checkbox').all()) await box.check();
  // The same request goes back a second time, for another reason.
  await page.getByRole('link', { name: /^Waiting/ }).click();
  await page.getByRole('link', { name: /Ben K/ }).click();
  await button(page, 'Look at it again').click();
  await expect(news(page)).toContainText('It’s back on your list.');
  await button(page, 'Send back').click();
  await page.getByRole('radio', { name: 'A person should do this one' }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Send back' }).click();
  await page.getByRole('link', { name: 'Handover' }).click();
  await expect(button(page, 'Take the shift as Dana')).toHaveAttribute('aria-disabled', 'true');
  await button(page, 'Offer it again').click();
  await expect(ben).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Tomas R/ })).toBeChecked();
});

test('taking a decision back says where the request went', async ({ page }) => {
  await page.goto('/#/request/tomas');
  await button(page, 'Pass to Dr. Osei').click();
  await button(page, 'Answer as Dr. Osei').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Send back' }).click();
  await page.getByRole('radio', { name: 'I need more information' }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Send back' }).click();
  await expect(news(page)).toContainText('It’s on your list to finish.');
  await page.getByRole('link', { name: /Tomas R/ }).click();
  await button(page, 'Look at it again').click();
  await expect(news(page)).toContainText('It’s with Dr. Osei again.');
});

test('the history can be searched and filtered', async ({ page }) => {
  await page.goto('/#/history/refills');
  await expect(page.getByLabel('Agent', { exact: true })).toHaveValue('refills');
  await page.getByLabel('Search').fill('owen approved');
  await expect(page.getByRole('status').filter({ hasText: 'entry' })).toHaveText('1 entry of 16');
  await button(page, 'Clear filters').click();
  await expect(page.getByRole('status').filter({ hasText: 'entries' })).toHaveText('16 entries');
  await expect(page.getByRole('region', { name: 'Entries' })).toBeFocused();
});

test('the next person reads every item before taking the shift', async ({ page }) => {
  await page.goto('/#/handover');
  await page.getByLabel(/Your note for Dana/).fill('Front desk is calling Ben K.');
  await offerShift(page);
  await expect(page.getByText('Front desk is calling Ben K.')).toBeVisible();
  const take = button(page, 'Take the shift as Dana');
  await expect(take).toHaveAttribute('aria-disabled', 'true');
  for (const box of await page.getByRole('checkbox').all()) await box.check();
  await take.click();
  await expect(page.getByRole('region', { name: 'Dana has the shift' })).toBeFocused();
  await expect(page.getByText('What Dana still has to finish:')).toBeVisible();
  await page.getByRole('link', { name: 'Waiting' }).click();
  await expect(button(page, 'Approve')).toHaveAttribute('aria-disabled', 'true');
  // Being off shift never takes away the stop button.
  await expect(button(page, 'Stop all')).not.toHaveAttribute('aria-disabled', 'true');
});

test('a change after the offer means it has to be offered again', async ({ page }) => {
  await page.goto('/#/handover');
  await offerShift(page);
  await page.getByRole('link', { name: 'Agents', exact: true }).click();
  await stopLetters(page);
  await page.getByRole('link', { name: 'Handover' }).click();
  await expect(page.getByText(/It has to be offered again/)).toBeVisible();
  await expect(button(page, 'Take the shift as Dana')).toHaveAttribute('aria-disabled', 'true');
  await button(page, 'Offer it again').click();
  await expect(page.getByText(/It has to be offered again/)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Stopped agents' })).toBeVisible();
});

test('the morning can start again', async ({ page }) => {
  await page.goto('/#/handover');
  await takeShift(page);
  await button(page, 'Start the morning again').click();
  await expect(page).toHaveTitle('(5) Waiting for you | Agent Supervision');
});

test('on a phone, a request opens as its own page and returns to the list', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('link', { name: /Ben K/ }).click();
  await expect(page.getByText('waited until 2:45, then left')).toBeVisible();
  await sendBack(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'What needs an answer, soonest first',
  );
  await expect(page.getByRole('link', { name: /Ben K/ })).toContainText('still to do');
});

test('an old link says so', async ({ page }) => {
  await page.goto('/#/request/nothing');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('That page isn’t here');
});

test('what a stop left in doubt stays after the restart, until it’s marked checked', async ({
  page,
}) => {
  await page.goto('/#/request/closing');
  await stopAfterApproving(page);
  const doubt = page.getByRole('heading', { name: 'Check whether it went out' });
  await expect(doubt).toBeVisible();
  await button(page, 'Ask to restart Visit reminders').click();
  await page.getByLabel('What was fixed?').fill('The day in the text');
  await button(page, 'Ask Dana').click();
  await button(page, /Answer as Dana/).click();
  await button(page, 'Agree to restart').click();
  await expect(button(page, 'Stop Visit reminders')).toBeVisible();
  await expect(doubt).toBeVisible();
  await button(page, /^Mark as checked/).click();
  await expect(doubt).toHaveCount(0);
  await news(page).getByRole('button', { name: 'Undo' }).click();
  await expect(doubt).toBeVisible();
});
