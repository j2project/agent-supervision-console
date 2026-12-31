/**
 * The rules for a shift spent supervising AI agents. No React here.
 *
 * 1. Anyone can stop an agent, on shift or not. Starting it again takes a second person, who is told what was fixed.
 * 2. A request stays open until it's approved or someone says it was done by hand. Holding it or sending it back doesn't finish it.
 * 3. Only a prescriber can approve a refill. The supervisor passes it on.
 * 4. A request that doesn't match its record can't be approved by anyone, but a prescriber can be asked which one is right.
 * 5. The shift stays with one person until the next one has read every open item and accepts it.
 */
import type { IconName } from './system';

/** How far an agent may go by itself. */
export type Level = 'suggests' | 'asks' | 'acts';
export type Status =
  | { is: 'running' }
  | { is: 'stopped'; by: Person; why: string; at: number; restart?: { by: Person; fixed: string } };

export const PEOPLE = { You: 'supervisor', Dana: 'supervisor', 'Dr. Osei': 'prescriber' } as const;
export type Person = keyof typeof PEOPLE;

export interface Agent {
  id: string;
  name: string;
  icon: IconName;
  job: string;
  level: Level;
  status: Status;
  /** For agents that work without waiting for an answer. For the others, the requests say what they're doing. */
  doing?: string;
  limits: { may: readonly string[]; asks: readonly string[]; never: readonly string[] };
  /** What a person has to pick up if this agent stops now. */
  leftUndone: string;
}

export interface Request {
  id: string;
  agent: string;
  wants: string;
  effect: string;
  quote: string;
  source: string;
  /** Who it's about, with enough to tell two people apart. */
  about?: string;
  /** The exact words that go out, so nobody approves a message they haven't seen. */
  says?: string;
  /** Minutes since midnight, counted on from today, so a list sorts by when a yes is needed. */
  neededBy: number;
  needed: string;
  approver: 'supervisor' | 'prescriber';
  /** Until this minute a yes can still be taken back here. Without it, a yes is final. */
  undoUntil?: number;
  /** Said after a yes. When it can't be taken back, it says who can still stop it. */
  after: string;
  /** What someone has to do if the agent doesn't. */
  byHand: string;
  /** A detail that plain code can compare with the record, and the limit an agent breaks by getting it wrong. */
  compare?: { what: string; asked: string; record: string; limit: string };
}

export type Decision = { by: Person } & (
  | { how: 'approved' }
  | { how: 'back'; why: string }
  | { how: 'byHand'; note: string; was?: Decision }
);
export type Shift =
  | { is: 'on'; who: Person }
  | { is: 'offered'; who: Person; to: Person; items: readonly OpenItem[]; note: string }
  | { is: 'taken'; who: Person; from: Person; read: number; note: string };

export type Kind = 'work' | 'decision' | 'stop' | 'shift';
export interface Entry {
  id: number;
  minute: number;
  by: 'person' | 'ai';
  who: string;
  agent: string | null;
  kind: Kind;
  text: string;
}

export interface State {
  now: number;
  agents: readonly Agent[];
  requests: readonly Request[];
  decided: Readonly<Record<string, Decision>>;
  passed: Readonly<Record<string, Person>>;
  /** Approvals that a stop left in doubt. Due until a person says they checked: a restart doesn't answer it. */
  check: Readonly<Record<string, 'due' | 'done'>>;
  shift: Shift;
  /** Newest first. Entries are only ever added. */
  log: readonly Entry[];
}

/* ---------- Reading the state ---------- */

export const agentOf = (s: State, id: string) => s.agents.find((a) => a.id === id);
export const onDuty = (s: State) => s.shift.who;

/** Where a request stands. Everything but "closed" still needs a person. */
export type Standing = 'waiting' | 'passed' | 'held' | 'back' | 'closed';
export function standing(s: State, r: Request): Standing {
  const d = s.decided[r.id];
  if (d) return d.how === 'back' ? 'back' : 'closed';
  return agentOf(s, r.agent)?.status.is === 'stopped'
    ? 'held'
    : s.passed[r.id]
      ? 'passed'
      : 'waiting';
}

/** Everything still open, with the soonest first. */
export const queue = (s: State) =>
  s.requests.filter((r) => standing(s, r) !== 'closed').sort((a, b) => a.neededBy - b.neededBy);
export const waiting = (s: State) => queue(s).filter((r) => standing(s, r) === 'waiting');
/** Nobody else is going to do these: the agent is stopped, or the request went back to it. */
export const byHand = (s: State) =>
  queue(s).filter((r) => standing(s, r) === 'held' || standing(s, r) === 'back');
/** Passing a request on doesn't make it someone else's problem for good. */
export const CHASE = 60;
export const chase = (s: State) =>
  queue(s).filter((r) => standing(s, r) === 'passed' && r.neededBy - s.now <= CHASE);
export const needsYou = (s: State) => waiting(s).length + byHand(s).length + chase(s).length;

/** "10 mg once daily" and "10 mg once a day" are the same dose. */
const plain = (t: string) =>
  t
    .toLowerCase()
    .replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/\bdaily\b/g, 'a day')
    .replace(/\s+/g, ' ')
    .trim();
/** Code compares what code can compare. A person still has to read the rest. */
export function problem(r: Request): string | null {
  return r.compare && plain(r.compare.asked) !== plain(r.compare.record)
    ? `The request says ${r.compare.asked}. The ${r.compare.what} says ${r.compare.record}.`
    : null;
}

/* ---------- Changing it ---------- */

const MINUTES_PER_STEP = 2;
function write(
  s: State,
  change: Partial<State>,
  e: Pick<Entry, 'who' | 'agent' | 'kind' | 'text'>,
): State {
  const now = s.now + MINUTES_PER_STEP;
  return {
    ...s,
    ...change,
    now,
    log: [{ ...e, id: s.log.length + 1, minute: now, by: 'person' }, ...s.log],
  };
}
const without = <T>(all: Readonly<Record<string, T>>, id: string) =>
  Object.fromEntries(Object.entries(all).filter(([k]) => k !== id));
const setStatus = (s: State, id: string, status: Status) =>
  s.agents.map((a) => (a.id === id ? { ...a, status } : a));
const requestOf = (s: State, id: string, ...at: Standing[]) =>
  s.requests.find((r) => r.id === id && at.includes(standing(s, r)));
const decide = (s: State, r: Request, d: Decision, text: string) =>
  write(
    s,
    { decided: { ...s.decided, [r.id]: d } },
    { who: d.by, agent: r.agent, kind: 'decision', text },
  );

/** The supervisor hands a refill to someone who may approve it. A mismatch goes as a question, and still can't be approved. */
export function pass(s: State, id: string, who: Person, to: Person): State {
  const r = requestOf(s, id, 'waiting');
  if (r?.approver !== 'prescriber' || PEOPLE[to] !== 'prescriber' || who !== onDuty(s)) return s;
  return write(
    s,
    { passed: { ...s.passed, [id]: to } },
    {
      who,
      agent: r.agent,
      kind: 'decision',
      text: problem(r)
        ? `Asked ${to} which dose is right: ${r.wants}`
        : `Passed to ${to}: ${r.wants}`,
    },
  );
}

export function unpass(s: State, id: string, who: Person): State {
  // The agent may have been stopped since. The question is still with the prescriber, so it can still be taken back.
  const r = requestOf(s, id, 'passed', 'held');
  if (!r || !s.passed[id] || who !== onDuty(s)) return s;
  return write(
    s,
    { passed: without(s.passed, id) },
    { who, agent: r.agent, kind: 'decision', text: `Took back from ${s.passed[id]}: ${r.wants}` },
  );
}

const mayDecide = (s: State, r: Request, who: Person) =>
  r.approver === 'prescriber' ? s.passed[r.id] === who : who === onDuty(s);

export function approve(s: State, id: string, who: Person): State {
  const r = requestOf(s, id, 'waiting', 'passed');
  return !r || problem(r) || !mayDecide(s, r, who)
    ? s
    : decide(s, r, { how: 'approved', by: who }, `Approved: ${r.wants}`);
}

/** Sending back is always safe, so the person on duty can do it for any request. It stays open, because someone still needs the answer. */
export function sendBack(s: State, id: string, who: Person, why: string): State {
  const r = requestOf(s, id, 'waiting', 'passed', 'held');
  if (!r || !why.trim() || !(who === onDuty(s) || mayDecide(s, r, who))) return s;
  return decide(s, r, { how: 'back', by: who, why }, `Sent back: ${r.wants} Reason: ${why}`);
}

/** Closes a request that a person handled, so it can't come back and happen twice. */
export function doneByHand(s: State, id: string, who: Person, note: string): State {
  const r = requestOf(s, id, 'held', 'back'),
    was = s.decided[id];
  if (!r || !note.trim() || who !== onDuty(s)) return s;
  return decide(
    s,
    r,
    { how: 'byHand', by: who, note: note.trim(), ...(was ? { was } : {}) },
    `Done by hand: ${r.wants} What was done: ${note.trim()}`,
  );
}

export const canTakeBack = (s: State, r: Request) =>
  s.decided[r.id]?.how !== 'approved' || (r.undoUntil !== undefined && s.now < r.undoUntil);
/** Undoes one decision and touches nothing else, so an old Undo can't restart an agent. */
export function takeBack(s: State, id: string, who: Person): State {
  const r = s.requests.find((x) => x.id === id),
    d = s.decided[id];
  if (
    !r ||
    !d ||
    !canTakeBack(s, r) ||
    !(who === onDuty(s) || (who === d.by && PEOPLE[who] === 'prescriber'))
  )
    return s;
  const before = d.how === 'byHand' ? d.was : undefined;
  return write(
    s,
    {
      decided: before ? { ...s.decided, [id]: before } : without(s.decided, id),
      // A yes that was taken back never went out, so there is nothing left to check.
      check: without(s.check, id),
    },
    { who, agent: r.agent, kind: 'decision', text: `Took back a decision: ${r.wants}` },
  );
}

export function stop(s: State, id: string, who: Person, why: string): State {
  const a = agentOf(s, id);
  if (!a || a.status.is === 'stopped' || !why.trim()) return s;
  const doubt = s.requests.filter(
    (r) => r.agent === id && s.decided[r.id]?.how === 'approved' && !s.check[r.id],
  );
  return write(
    s,
    {
      agents: setStatus(s, id, { is: 'stopped', by: who, why, at: s.now }),
      check: { ...s.check, ...Object.fromEntries(doubt.map((r) => [r.id, 'due' as const])) },
    },
    { who, agent: id, kind: 'stop', text: `Stopped ${a.name}. Reason: ${why}` },
  );
}
export const stopAll = (s: State, who: Person, why: string) =>
  s.agents.reduce((acc, a) => stop(acc, a.id, who, why), s);

/** Says what was fixed, so the second person has something to judge. */
export function askRestart(s: State, id: string, who: Person, fixed: string): State {
  const a = agentOf(s, id);
  if (
    a?.status.is !== 'stopped' ||
    a.status.restart ||
    PEOPLE[who] !== 'supervisor' ||
    !fixed.trim()
  )
    return s;
  return write(
    s,
    { agents: setStatus(s, id, { ...a.status, restart: { by: who, fixed: fixed.trim() } }) },
    {
      who,
      agent: id,
      kind: 'stop',
      text: `Asked to restart ${a.name}. What was fixed: ${fixed.trim()}`,
    },
  );
}

/** Only another supervisor can answer. A no leaves the agent stopped, and someone can ask again. */
export function answerRestart(s: State, id: string, who: Person, yes: boolean): State {
  const a = agentOf(s, id);
  if (
    a?.status.is !== 'stopped' ||
    !a.status.restart ||
    a.status.restart.by === who ||
    PEOPLE[who] !== 'supervisor'
  )
    return s;
  const { by, why, at } = a.status;
  return write(
    s,
    { agents: setStatus(s, id, yes ? { is: 'running' } : { is: 'stopped', by, why, at }) },
    { who, agent: id, kind: 'stop', text: `${yes ? 'Agreed' : 'Said no'} to restart ${a.name}` },
  );
}

/* ---------- Handing over ---------- */

/** Approved before the agent stopped. Whether it went out is exactly what a stop makes uncertain. */
export const unsure = (s: State, agent: string) =>
  s.requests.filter((r) => r.agent === agent && s.check[r.id] === 'due');

function setCheck(
  s: State,
  id: string,
  who: Person,
  from: 'due' | 'done',
  to: 'due' | 'done',
  words: string,
): State {
  const r = s.requests.find((x) => x.id === id);
  if (!r || s.check[id] !== from || who !== onDuty(s)) return s;
  return write(
    s,
    { check: { ...s.check, [id]: to } },
    { who, agent: r.agent, kind: 'decision', text: `${words}: ${r.wants}` },
  );
}
export const markChecked = (s: State, id: string, who: Person) =>
  setCheck(s, id, who, 'due', 'done', 'Checked whether it went out');
export const unmarkChecked = (s: State, id: string, who: Person) =>
  setCheck(s, id, who, 'done', 'due', 'Still to check');

export interface OpenItem {
  id: string;
  kind: 'stopped' | 'check' | 'byHand' | 'waiting' | 'passed';
  title: string;
  detail: string;
}

/** What the next person has to know. Code builds it from the state, so nothing depends on memory. */
export function openItems(s: State): readonly OpenItem[] {
  return [
    // The time of the stop is in the id, so stopping an agent a second time is something new to read.
    ...s.agents.flatMap((a): OpenItem[] =>
      a.status.is === 'stopped'
        ? [
            {
              id: `stopped-${a.id}-${a.status.at}${a.status.restart ? '-asked' : ''}`,
              kind: 'stopped',
              title: `${a.name} is stopped`,
              detail: `Reason: ${a.status.why}. ${a.leftUndone}${a.status.restart ? ' A restart is waiting for a second yes.' : ''}`,
            },
          ]
        : [],
    ),
    ...s.agents
      .flatMap((a) => unsure(s, a.id))
      .map((r): OpenItem => ({
        id: `check-${r.id}`,
        kind: 'check',
        title: r.wants,
        detail:
          'Approved before the agent stopped. Find out whether it went out, then mark it on the agent’s page.',
      })),
    ...queue(s).map((r): OpenItem => {
      const at = standing(s, r),
        d = s.decided[r.id],
        about = r.about ? ` ${r.about}` : '';
      if (at === 'held')
        return {
          id: `held-${r.id}`,
          kind: 'byHand',
          title: r.wants,
          detail: `${r.byHand} ${r.needed}.`,
        };
      if (at === 'back')
        return {
          id: `back-${r.id}`,
          kind: 'byHand',
          title: r.wants,
          detail: `${d?.by === 'Dr. Osei' ? 'Dr. Osei sent it back' : 'Sent back'}${d?.how === 'back' ? `: ${d.why}` : ''}. ${r.byHand} ${r.needed}.`,
        };
      if (at === 'passed')
        return {
          id: `passed-${r.id}`,
          kind: 'passed',
          title: r.wants,
          detail: `With ${s.passed[r.id]}, who hasn’t answered.${about} ${r.needed}.${r.neededBy <= s.now ? ` It’s late, so call ${s.passed[r.id]}.` : ''}`,
        };
      return {
        id: `waiting-${r.id}`,
        kind: 'waiting',
        title: r.wants,
        detail: `${problem(r) ? `${problem(r)} ` : ''}${r.needed}.${about}`,
      };
    }),
  ];
}

const alike = (a: OpenItem, b: OpenItem) =>
  a.id === b.id && a.title === b.title && a.detail === b.detail;
const same = (a: readonly OpenItem[], b: readonly OpenItem[]) =>
  a.length === b.length && a.every((x) => b.some((y) => alike(x, y)));

export function offer(s: State, who: Person, to: Person, note: string): State {
  const items = openItems(s);
  if (s.shift.is !== 'on' || who !== onDuty(s) || to === who || PEOPLE[to] !== 'supervisor')
    return s;
  return write(
    s,
    { shift: { is: 'offered', who, to, items, note: note.trim() } },
    {
      who,
      agent: null,
      kind: 'shift',
      text: `Offered the shift to ${to}, with ${items.length} open ${items.length === 1 ? 'item' : 'items'}`,
    },
  );
}

/** True when something changed after the handover was written. */
export const outOfDate = (s: State) =>
  s.shift.is === 'offered' && !same(s.shift.items, openItems(s));
/** Items that say something else now than when they were offered. Whoever ticked one has to read it again. */
export const rewritten = (s: State): readonly string[] =>
  s.shift.is === 'offered'
    ? s.shift.items
        .filter((old) => openItems(s).some((now) => now.id === old.id && !alike(old, now)))
        .map((i) => i.id)
    : [];

export function withdraw(s: State, who: Person): State {
  if (s.shift.is !== 'offered' || who !== onDuty(s)) return s;
  return write(
    s,
    { shift: { is: 'on', who } },
    { who, agent: null, kind: 'shift', text: 'Took the handover back' },
  );
}

/** The person taking over ticks each item, because what gets lost in a handover is what they never took in. */
export function take(s: State, who: Person, read: readonly string[]): State {
  if (
    s.shift.is !== 'offered' ||
    s.shift.to !== who ||
    outOfDate(s) ||
    !s.shift.items.every((i) => read.includes(i.id))
  )
    return s;
  return write(
    s,
    {
      shift: {
        is: 'taken',
        who,
        from: s.shift.who,
        read: s.shift.items.length,
        note: s.shift.note,
      },
    },
    {
      who,
      agent: null,
      kind: 'shift',
      text: `Took the shift from ${s.shift.who === 'You' ? 'you' : s.shift.who}`,
    },
  );
}

/* ---------- Finding things again ---------- */

export interface Search {
  text: string;
  agent: string;
  kind: Kind | 'all';
}
export function find(s: State, q: Search): readonly Entry[] {
  const words = q.text.toLowerCase().split(/\s+/).filter(Boolean);
  return s.log.filter((e) => {
    if ((q.agent && e.agent !== q.agent) || (q.kind !== 'all' && e.kind !== q.kind)) return false;
    const all = `${e.who} ${e.text} ${agentOf(s, e.agent ?? '')?.name ?? ''}`.toLowerCase();
    return words.every((w) => all.includes(w));
  });
}

export const clock = (minute: number) =>
  `${((Math.floor(minute / 60) + 11) % 12) + 1}:${String(minute % 60).padStart(2, '0')} ${minute % 1440 < 720 ? 'AM' : 'PM'}`;
