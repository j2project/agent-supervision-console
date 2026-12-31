import { describe, expect, it } from 'vitest';
import {
  offer,
  openItems,
  outOfDate,
  pass,
  rewritten,
  sendBack,
  standing,
  stop,
  take,
  takeBack,
  unpass,
} from '../src/domain';
import type { State } from '../src/domain';
import { START } from '../src/shift';

const readAll = (s: State) => openItems(s).map((i) => i.id);

describe('a handover', () => {
  const offered = offer(sendBack(START, 'ben', 'You', 'He was here'), 'You', 'Dana', '');
  const other = sendBack(takeBack(offered, 'ben', 'You'), 'ben', 'You', 'Call him first');
  it('goes out of date when an item says something else, even with the same items on it', () => {
    expect(readAll(other)).toEqual(readAll(offered));
    expect(outOfDate(other)).toBe(true);
    expect(take(other, 'Dana', readAll(other))).toBe(other);
  });
  it('names the items that have to be read again, and no others', () => {
    expect(rewritten(offered)).toEqual([]);
    expect(rewritten(other)).toEqual(['back-ben']);
    expect(rewritten(START)).toEqual([]);
  });
  it('stays good when nothing changed', () => {
    expect(outOfDate(offered)).toBe(false);
    expect(take(offered, 'Dana', readAll(offered)).shift.is).toBe('taken');
  });
});

describe('a refill that was passed on', () => {
  const passed = pass(START, 'tomas', 'You', 'Dr. Osei');
  const tomas = START.requests.find((r) => r.id === 'tomas');
  if (!tomas) throw new Error('No request tomas');
  it('can be taken back after its agent was stopped', () => {
    const s = unpass(stop(passed, 'refills', 'You', 'Wrong dose'), 'tomas', 'You');
    expect(s.passed).toEqual({});
    expect(standing(s, tomas)).toBe('held');
  });
  it('can’t be taken back if nobody passed it on', () => {
    const s = stop(START, 'refills', 'You', 'Wrong dose');
    expect(unpass(s, 'tomas', 'You')).toBe(s);
  });
});
