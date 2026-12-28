import { describe, expect, it } from 'vitest';
import { START, agentOf, approve, askRestart, confirmRestart, sendBack, stop, stopAll, takeBack, waiting } from '../src/domain';

const stopped = stop(START, 'letters', 'You', 'Wrong address');

describe('stopping', () => {
  it('takes one person and a reason', () => {
    expect(agentOf(stopped, 'letters')?.status).toMatchObject({ is: 'stopped', by: 'You', why: 'Wrong address' });
    expect(stop(START, 'letters', 'You', ' ')).toBe(START);
  });
  it('holds that agent’s requests', () => {
    expect(waiting(stopped).map((r) => r.id)).toEqual(['r1']);
    expect(approve(stopped, 'r2', 'You')).toBe(stopped);
  });
  it('can stop everything at once', () => expect(stopAll(START, 'You', 'Testing').agents.every((a) => a.status.is === 'stopped')).toBe(true));
});

describe('starting again', () => {
  const asked = askRestart(stopped, 'letters', 'You');
  it('is refused until someone has asked', () => expect(confirmRestart(stopped, 'letters', 'Dana')).toBe(stopped));
  it('is refused when the same person says yes', () => expect(confirmRestart(asked, 'letters', 'You')).toBe(asked));
  it('works when a second person agrees', () => expect(agentOf(confirmRestart(asked, 'letters', 'Dana'), 'letters')?.status.is).toBe('running'));
});

describe('requests', () => {
  it('leave the list once approved, and are written down', () => {
    const s = approve(START, 'r1', 'You');
    expect(s.requests).toHaveLength(1);
    expect(s.log[0]).toMatchObject({ who: 'You', by: 'person' });
  });
  it('can be taken back without restarting an agent stopped since then', () => {
    const letter = START.requests[1];
    if (!letter) throw new Error('No letter request');
    const later = stop(approve(START, 'r2', 'You'), 'letters', 'You', 'Wrong address');
    const s = takeBack(later, letter, 'You');
    expect(s.requests.map((r) => r.id)).toContain('r2');
    expect(agentOf(s, 'letters')?.status.is).toBe('stopped');
  });
  it('need a reason to be sent back', () => {
    expect(sendBack(START, 'r1', 'You', '')).toBe(START);
    expect(sendBack(START, 'r1', 'You', 'Dose changed').log[0]?.text).toContain('Dose changed');
  });
});
