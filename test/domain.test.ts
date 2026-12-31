import { describe, expect, it } from 'vitest';
import {
  agentOf,
  answerRestart,
  approve,
  askRestart,
  byHand,
  canTakeBack,
  chase,
  clock,
  doneByHand,
  find,
  markChecked,
  needsYou,
  offer,
  onDuty,
  openItems,
  outOfDate,
  pass,
  problem,
  queue,
  sendBack,
  standing,
  stop,
  stopAll,
  take,
  takeBack,
  unmarkChecked,
  unpass,
  unsure,
  waiting,
  withdraw,
} from '../src/domain';
import type { Request, State } from '../src/domain';
import { START } from '../src/shift';

const ids = (all: readonly Request[]) => all.map((r) => r.id);
const readAll = (s: State) => openItems(s).map((i) => i.id);
const request = (id: string) => {
  const r = START.requests.find((x) => x.id === id);
  if (!r) throw new Error(`No request ${id}`);
  return r;
};
const status = (s: State, id: string) => agentOf(s, id)?.status;
const stopped = stop(START, 'letters', 'You', 'Wrong address');
const passed = pass(START, 'tomas', 'You', 'Dr. Osei');
const back = sendBack(START, 'ben', 'You', 'He was here');
const at = (s: State, hour: number, minute = 0): State => ({ ...s, now: hour * 60 + minute });

describe('stopping', () => {
  it('takes one person and a reason', () => {
    expect(status(stopped, 'letters')).toMatchObject({
      is: 'stopped',
      by: 'You',
      why: 'Wrong address',
    });
    expect(stop(START, 'letters', 'You', ' ')).toBe(START);
    expect(stop(stopped, 'letters', 'Dana', 'Again')).toBe(stopped);
  });
  it('holds that agent’s requests, and leaves the others alone', () => {
    expect(ids(waiting(stopped))).toEqual(['closing', 'tomas', 'priya']);
    expect(ids(byHand(stopped))).toEqual(['ben', 'address']);
    expect(approve(stopped, 'address', 'You')).toBe(stopped);
    expect(approve(stopped, 'closing', 'You')).not.toBe(stopped);
  });
  it('can stop everything at once', () => {
    const s = stopAll(START, 'You', 'Testing');
    expect(s.agents.every((a) => a.status.is === 'stopped')).toBe(true);
    expect(waiting(s)).toEqual([]);
    expect(needsYou(s)).toBe(5);
  });
  it('still works for someone who isn’t on shift', () => {
    const later = take(offer(START, 'You', 'Dana', ''), 'Dana', readAll(START));
    expect(status(stop(later, 'visits', 'You', 'Wrong day'), 'visits')?.is).toBe('stopped');
  });
  it('says what a person has to pick up, for every agent', () => {
    const all = openItems(stopAll(START, 'You', 'Testing'));
    expect(all.filter((i) => i.kind === 'stopped')).toHaveLength(4);
    for (const a of START.agents)
      expect(all.some((i) => i.detail.includes(a.leftUndone))).toBe(true);
  });
  it('asks someone to check what was approved just before', () => {
    const s = stop(approve(START, 'closing', 'You'), 'visits', 'You', 'Wrong day');
    expect(ids(unsure(s, 'visits'))).toEqual(['closing']);
    expect(openItems(s).find((i) => i.kind === 'check')?.title).toBe(request('closing').wants);
    expect(unsure(approve(START, 'closing', 'You'), 'visits')).toEqual([]);
  });
});

describe('starting again', () => {
  const asked = askRestart(stopped, 'letters', 'You', ' The address in the template ');
  it('needs a line about what was fixed', () => {
    expect(askRestart(stopped, 'letters', 'You', ' ')).toBe(stopped);
    expect(status(asked, 'letters')).toMatchObject({
      restart: { by: 'You', fixed: 'The address in the template' },
    });
  });
  it('is refused until someone has asked', () =>
    expect(answerRestart(stopped, 'letters', 'Dana', true)).toBe(stopped));
  it('is refused when the same person says yes', () =>
    expect(answerRestart(asked, 'letters', 'You', true)).toBe(asked));
  it('is refused for someone who doesn’t supervise agents', () => {
    expect(answerRestart(asked, 'letters', 'Dr. Osei', true)).toBe(asked);
    expect(askRestart(stopped, 'letters', 'Dr. Osei', 'Fixed')).toBe(stopped);
  });
  it('works when a second supervisor agrees', () =>
    expect(status(answerRestart(asked, 'letters', 'Dana', true), 'letters')).toEqual({
      is: 'running',
    }));
  it('leaves the agent stopped after a no, and someone can ask again', () => {
    const no = answerRestart(asked, 'letters', 'Dana', false);
    expect(status(no, 'letters')).toEqual({
      is: 'stopped',
      by: 'You',
      why: 'Wrong address',
      at: START.now,
    });
    expect(no.log[0]?.text).toBe('Said no to restart Letter drafts');
    expect(askRestart(no, 'letters', 'You', 'Checked all 12')).not.toBe(no);
  });
});

describe('refills', () => {
  it('can’t be approved by the supervisor, before or after passing one on', () => {
    expect(approve(START, 'tomas', 'You')).toBe(START);
    expect(approve(passed, 'tomas', 'You')).toBe(passed);
  });
  it('can’t be approved by a prescriber nobody passed it to', () =>
    expect(approve(START, 'tomas', 'Dr. Osei')).toBe(START));
  it('go out once the prescriber says yes', () =>
    expect(approve(passed, 'tomas', 'Dr. Osei').decided.tomas).toEqual({
      how: 'approved',
      by: 'Dr. Osei',
    }));
  it('can’t be passed to someone who doesn’t prescribe, or passed on twice', () => {
    expect(pass(START, 'tomas', 'You', 'Dana')).toBe(START);
    expect(pass(passed, 'tomas', 'You', 'Dr. Osei')).toBe(passed);
  });
  it('can be taken back from the prescriber before a decision', () =>
    expect(unpass(passed, 'tomas', 'You').passed).toEqual({}));
  it('can be sent back by the prescriber, and then they’re the supervisor’s to finish', () => {
    const s = sendBack(passed, 'tomas', 'Dr. Osei', 'More information needed');
    expect(ids(byHand(s))).toEqual(['tomas']);
    expect(openItems(s).find((i) => i.id === 'back-tomas')?.detail).toContain(
      'Dr. Osei sent it back: More information needed.',
    );
  });
  it('need a phone call when the time is close and nobody has answered', () => {
    expect(chase(passed)).toEqual([]);
    expect(ids(chase(at(passed, 16)))).toEqual(['tomas']);
    expect(needsYou(at(passed, 16))).toBe(needsYou(passed) + 1);
    expect(openItems(at(passed, 17)).find((i) => i.kind === 'passed')?.detail).toContain(
      'It’s late, so call Dr. Osei.',
    );
  });
});

describe('a request that doesn’t match its record', () => {
  const asked = pass(START, 'priya', 'You', 'Dr. Osei');
  it('says what differs', () =>
    expect(problem(request('priya'))).toBe(
      'The request says 1,000 mg twice a day. The medicine list says 500 mg twice a day.',
    ));
  it('can go to the prescriber as a question', () =>
    expect(asked.log[0]?.text).toContain('Asked Dr. Osei which dose is right'));
  it('can’t be approved by anyone', () => {
    expect(approve(asked, 'priya', 'Dr. Osei')).toBe(asked);
    expect(approve(asked, 'priya', 'You')).toBe(asked);
  });
  it('isn’t reported when the same dose is written another way', () => {
    const say = (asks: string, record: string) =>
      problem({
        ...request('tomas'),
        compare: { what: 'medicine list', asked: asks, record, limit: '' },
      });
    expect(say('10 mg once daily', '10 mg once a day')).toBeNull();
    expect(say('1000 mg  twice a day', '1,000 MG twice a day')).toBeNull();
    expect(say('10 mg twice a day', '10 mg once a day')).not.toBeNull();
    expect(say('1.0 mg once a day', '10 mg once a day')).not.toBeNull();
  });
  it('isn’t always caught by code, so a person still reads the record', () => {
    expect(problem(request('ben'))).toBeNull();
    expect(request('ben').quote).toContain('waited until 2:45');
  });
});

describe('requests', () => {
  it('are listed by when an answer is needed', () =>
    expect(ids(queue(START))).toEqual(['closing', 'tomas', 'priya', 'ben', 'address']));
  it('leave the list once approved, and are written down', () => {
    const s = approve(START, 'closing', 'You');
    expect(standing(s, request('closing'))).toBe('closed');
    expect(s.log[0]).toMatchObject({ who: 'You', by: 'person', kind: 'decision', agent: 'visits' });
  });
  it('need a reason to be sent back, and stay open afterwards', () => {
    expect(sendBack(START, 'ben', 'You', '')).toBe(START);
    expect(back.log[0]?.text).toContain('He was here');
    expect(ids(queue(back))).toContain('ben');
    expect(openItems(back).find((i) => i.id === 'back-ben')).toMatchObject({ kind: 'byHand' });
  });
  it('can’t be approved after they were sent back', () =>
    expect(approve(back, 'ben', 'You')).toBe(back));
  it('close when someone says what was done by hand', () => {
    expect(doneByHand(back, 'ben', 'You', ' ')).toBe(back);
    expect(doneByHand(START, 'ben', 'You', 'Called him')).toBe(START);
    const s = doneByHand(back, 'ben', 'You', 'Lee called him and booked January 5');
    expect(ids(queue(s))).not.toContain('ben');
    expect(s.log[0]?.text).toContain('Lee called him and booked January 5');
  });
  it('stay closed when the agent starts again, so nothing happens twice', () => {
    const s = doneByHand(stopped, 'address', 'You', 'Lee mailed them');
    const again = answerRestart(
      askRestart(s, 'letters', 'You', 'The address'),
      'letters',
      'Dana',
      true,
    );
    expect(standing(again, request('address'))).toBe('closed');
    expect(approve(again, 'address', 'You')).toBe(again);
  });
});

describe('taking a decision back', () => {
  it('isn’t possible after something has gone out', () => {
    const s = approve(START, 'closing', 'You');
    expect(canTakeBack(s, request('closing'))).toBe(false);
    expect(takeBack(s, 'closing', 'You')).toBe(s);
  });
  it('works for a letter until the mail goes', () => {
    const s = approve(START, 'address', 'You');
    expect(ids(waiting(takeBack(s, 'address', 'You')))).toContain('address');
    const late = at(s, 16);
    expect(takeBack(late, 'address', 'You')).toBe(late);
  });
  it('doesn’t restart an agent stopped since then', () => {
    const s = takeBack(
      stop(approve(START, 'address', 'You'), 'letters', 'You', 'Wrong address'),
      'address',
      'You',
    );
    expect(standing(s, request('address'))).toBe('held');
    expect(status(s, 'letters')?.is).toBe('stopped');
  });
  it('goes back one step, so a request that was sent back is still sent back', () => {
    const s = takeBack(doneByHand(back, 'ben', 'You', 'Called him'), 'ben', 'You');
    expect(standing(s, request('ben'))).toBe('back');
    expect(standing(takeBack(s, 'ben', 'You'), request('ben'))).toBe('waiting');
  });
});

describe('handing over', () => {
  const offered = offer(START, 'You', 'Dana', ' Watch the texts ');
  it('waits until the next person has read every open item', () => {
    expect(take(offered, 'Dana', readAll(START).slice(1))).toBe(offered);
    expect(offered.shift).toMatchObject({ is: 'offered', to: 'Dana', note: 'Watch the texts' });
    expect(take(offered, 'Dana', readAll(START)).shift).toMatchObject({
      is: 'taken',
      who: 'Dana',
      from: 'You',
      read: 5,
    });
  });
  it('leaves the shift with you until the next person accepts', () => {
    expect(onDuty(offered)).toBe('You');
    expect(approve(offered, 'address', 'You')).not.toBe(offered);
    expect(onDuty(take(offered, 'Dana', readAll(offered)))).toBe('Dana');
  });
  it('can’t be accepted by the wrong person, or offered to someone who doesn’t supervise', () => {
    expect(take(offered, 'You', readAll(offered))).toBe(offered);
    expect(offer(START, 'You', 'Dr. Osei', '')).toBe(START);
    expect(offer(START, 'You', 'You', '')).toBe(START);
  });
  it('can’t be accepted once something has changed', () => {
    const changed = stop(offered, 'visits', 'You', 'Wrong day');
    expect(outOfDate(changed)).toBe(true);
    expect(take(changed, 'Dana', [...readAll(START), ...readAll(changed)])).toBe(changed);
    expect(withdraw(changed, 'You').shift).toEqual({ is: 'on', who: 'You' });
  });
  it('notices an agent that was restarted and stopped again for another reason', () => {
    const first = offer(stopped, 'You', 'Dana', '');
    const second = stop(
      answerRestart(askRestart(first, 'letters', 'You', 'The address'), 'letters', 'Dana', true),
      'letters',
      'You',
      'Wrong name',
    );
    expect(ids(byHand(second))).toEqual(ids(byHand(first)));
    expect(outOfDate(second)).toBe(true);
  });
  it('includes everything that is still open, whatever happened to it', () => {
    const busy = sendBack(
      pass(stop(START, 'visits', 'You', 'Wrong day'), 'tomas', 'You', 'Dr. Osei'),
      'ben',
      'You',
      'He was here',
    );
    expect(openItems(busy).map((i) => i.kind)).toEqual([
      'stopped',
      'byHand',
      'passed',
      'waiting',
      'byHand',
      'waiting',
    ]);
  });
  it('ends your say over requests, including an old Undo', () => {
    const before = approve(START, 'address', 'You');
    const s = take(offer(before, 'You', 'Dana', ''), 'Dana', readAll(before));
    for (const next of [
      sendBack(s, 'ben', 'You', 'He was here'),
      takeBack(s, 'address', 'You'),
      pass(s, 'tomas', 'You', 'Dr. Osei'),
    ])
      expect(next).toBe(s);
    expect(sendBack(s, 'ben', 'Dana', 'He was here')).not.toBe(s);
  });
});

describe('history', () => {
  it('finds entries by word, person and agent together', () => {
    expect(find(START, { text: 'owen', agent: '', kind: 'all' })).toHaveLength(3);
    expect(find(START, { text: 'osei approved', agent: 'refills', kind: 'decision' })).toHaveLength(
      1,
    );
    expect(find(START, { text: '', agent: 'letters', kind: 'stop' })).toHaveLength(3);
    expect(find(START, { text: 'nothing like this', agent: '', kind: 'all' })).toEqual([]);
  });
  it('only grows, and never changes an older entry', () => {
    const busy = stopAll(back, 'You', 'Testing');
    const s = take(offer(busy, 'You', 'Dana', ''), 'Dana', readAll(busy));
    expect(s.shift.is).toBe('taken');
    expect(s.log.slice(-START.log.length)).toEqual(START.log);
    expect(new Set(s.log.map((e) => e.id)).size).toBe(s.log.length);
  });
  it('is in time order', () => {
    for (const [i, e] of START.log.entries())
      expect(e.minute).toBeGreaterThanOrEqual(START.log[i + 1]?.minute ?? 0);
  });
  it('writes times the way people do', () =>
    expect([0, 552, 720, 905].map(clock)).toEqual(['12:00 AM', '9:12 AM', '12:00 PM', '3:05 PM']));
});

describe('the made-up shift', () => {
  it('ties every request and entry to a real agent', () => {
    for (const r of START.requests) expect(agentOf(START, r.agent)).toBeDefined();
    for (const e of START.log) if (e.agent) expect(agentOf(START, e.agent)).toBeDefined();
  });
  it('sends every refill to a prescriber, and says who it’s for', () => {
    for (const r of START.requests)
      if (r.agent === 'refills') {
        expect(r.approver).toBe('prescriber');
        expect(r.about).toMatch(/born/);
      }
  });
  it('shows the words of every message that would go out', () => {
    for (const r of START.requests) if (r.agent !== 'refills') expect(r.says).toBeTruthy();
  });
  it('says what to do by hand if any request is held', () => {
    for (const r of START.requests) expect(r.byHand).toMatch(/someone/i);
  });
  it('compares a detail only with a limit the agent really has', () => {
    for (const r of START.requests)
      if (r.compare) expect(agentOf(START, r.agent)?.limits.never).toContain(r.compare.limit);
  });
});

describe('checking what a stop left in doubt', () => {
  const stopVisits = (s: State) => stop(s, 'visits', 'You', 'Wrong day');
  const doubt = stopVisits(approve(START, 'closing', 'You'));
  const again = (s: State) =>
    answerRestart(askRestart(s, 'visits', 'You', 'Right day now'), 'visits', 'Dana', true);
  const listed = (s: State) => openItems(s).filter((i) => i.kind === 'check').length;

  it('stays listed after a restart, until someone says they checked', () => {
    const s = again(doubt);
    expect(status(s, 'visits')?.is).toBe('running');
    expect(ids(unsure(s, 'visits'))).toEqual(['closing']);
    expect(listed(s)).toBe(1);
  });
  it('is closed by the person on shift, and the history says so', () => {
    const s = markChecked(doubt, 'closing', 'You');
    expect(unsure(s, 'visits')).toEqual([]);
    expect(listed(s)).toBe(0);
    expect(s.log[0]?.text).toBe(`Checked whether it went out: ${request('closing').wants}`);
    expect(markChecked(doubt, 'closing', 'Dana')).toBe(doubt);
    expect(markChecked(s, 'closing', 'You')).toBe(s);
  });
  it('comes back with Undo, and stays closed through a second stop', () => {
    const done = markChecked(doubt, 'closing', 'You');
    expect(ids(unsure(unmarkChecked(done, 'closing', 'You'), 'visits'))).toEqual(['closing']);
    expect(unmarkChecked(done, 'closing', 'Dana')).toBe(done);
    expect(unsure(stopVisits(again(done)), 'visits')).toEqual([]);
  });
  it('drops the question when the approval itself is taken back', () => {
    // A letter approval can be taken back until the post goes. A sent text can't.
    const letters = stop(approve(START, 'address', 'You'), 'letters', 'You', 'Wrong address');
    expect(ids(unsure(letters, 'letters'))).toEqual(['address']);
    const s = takeBack(letters, 'address', 'You');
    expect(s).not.toBe(letters);
    expect(unsure(s, 'letters')).toEqual([]);
  });
});
