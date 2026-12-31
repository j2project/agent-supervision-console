/** Words and drawings that more than one screen uses, so they never drift apart. */
import type { IconName, Tone } from './system';
import type { Agent, Kind, Level, OpenItem, Request } from './domain';

export const LEVEL: Record<Level, { word: string; icon: IconName; tip: string }> = {
  suggests: { word: 'Suggests', icon: 'edit', tip: 'It writes drafts. A person does the rest' },
  asks: { word: 'Asks first', icon: 'consent', tip: 'It prepares the work and waits for a yes' },
  acts: {
    word: 'Acts alone',
    icon: 'running',
    tip: 'It does this job without asking, up to a limit. You can stop it at any time',
  },
};

export const KIND: Record<Kind, { word: string; icon: IconName }> = {
  work: { word: 'Agent work', icon: 'assistant' },
  decision: { word: 'Decisions', icon: 'consent' },
  stop: { word: 'Stops and restarts', icon: 'stop' },
  shift: { word: 'Shift changes', icon: 'handoff' },
};

/** In the order the next person should read them. */
export const OPEN: readonly { kind: OpenItem['kind']; word: string; icon: IconName; tone: Tone }[] =
  [
    { kind: 'stopped', word: 'Stopped agents', icon: 'stop', tone: 'stopped' },
    { kind: 'check', word: 'Check whether it went out', icon: 'search', tone: 'check' },
    { kind: 'byHand', word: 'To do by hand', icon: 'yourTurn', tone: 'check' },
    { kind: 'waiting', word: 'Waiting for an answer', icon: 'inbox', tone: 'person' },
    { kind: 'passed', word: 'With a prescriber', icon: 'clinician', tone: 'plain' },
  ];

export const STOP_REASONS = [
  { key: 'It is doing the wrong thing', label: 'It is doing the wrong thing' },
  { key: 'Its records look wrong', label: 'Its records look wrong' },
  { key: 'Not sure, and it should wait', label: 'I’m not sure, and it should wait' },
] as const;
export const BACK_REASONS = [
  { key: 'It doesn’t match the record', label: 'It doesn’t match the record' },
  { key: 'More information needed', label: 'I need more information' },
  { key: 'A person should do this', label: 'A person should do this one' },
] as const;
/** What a prescriber answers when they're asked which dose is right. */
export const DOSE_REASONS = [
  { key: 'Keep the dose on the medicine list', label: 'Keep the dose on the medicine list' },
  {
    key: 'The dose has changed, and a new order is needed',
    label: 'The dose has changed. I’ll write a new order',
  },
  { key: 'More information needed', label: 'I need more information' },
] as const;

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
export const count = (n: number, one: string, many: string) =>
  `${NUMBERS[n] ?? n} ${n === 1 ? one : many}`;
export const names = (all: readonly string[]) => new Intl.ListFormat('en-US').format(all);

/** What the screens can ask for. App.tsx turns each one into a change of state. */
export interface Moves {
  stop: (a: Agent) => void;
  stopAll: () => void;
  restart: (a: Agent) => void;
  answerRestart: (a: Agent) => void;
  approve: (r: Request) => void;
  back: (r: Request) => void;
  pass: (r: Request) => void;
  unpass: (r: Request) => void;
  answer: (r: Request) => void;
  byHand: (r: Request) => void;
  takeBack: (r: Request) => void;
  checked: (r: Request) => void;
}
