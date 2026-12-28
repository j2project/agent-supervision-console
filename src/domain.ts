/**
 * The rules for supervising AI agents. No React here.
 *
 * 1. Anyone can stop an agent. Starting it again takes a second person.
 * 2. A stopped agent's requests are held. They can't be approved until it runs again.
 * 3. Sending a request back always carries a reason.
 */
import type { IconName } from './system';

/** How far an agent may go by itself. */
export type Level = 'suggests' | 'asks' | 'acts';
export type Status = { is: 'running' } | { is: 'stopped'; by: string; why: string; restartAskedBy?: string };

export interface Agent { id: string; name: string; icon: IconName; job: string; level: Level; doing: string; status: Status }
export interface Request { id: string; agent: string; wants: string; effect: string; undoable: boolean; quote: string; source: string; ifHeld: string }
export interface Entry { id: number; who: string; text: string; by: 'person' | 'ai' }
export interface State { agents: readonly Agent[]; requests: readonly Request[]; log: readonly Entry[] }

export const agentOf = (s: State, id: string) => s.agents.find((a) => a.id === id);
const note = (s: State, who: string, text: string): State['log'] => [{ id: s.log.length + 1, who, text, by: 'person' }, ...s.log];
const setStatus = (s: State, id: string, status: Status) => s.agents.map((a) => (a.id === id ? { ...a, status } : a));

export const held = (s: State, r: Request) => agentOf(s, r.agent)?.status.is === 'stopped';
export const waiting = (s: State) => s.requests.filter((r) => !held(s, r));

export function approve(s: State, id: string, who: string): State {
  const r = s.requests.find((x) => x.id === id);
  if (!r || held(s, r)) return s;
  return { ...s, requests: s.requests.filter((x) => x.id !== id), log: note(s, who, `Approved: ${r.wants}`) };
}

export function sendBack(s: State, id: string, who: string, why: string): State {
  const r = s.requests.find((x) => x.id === id);
  if (!r || !why.trim()) return s;
  return { ...s, requests: s.requests.filter((x) => x.id !== id), log: note(s, who, `Sent back: ${r.wants} Reason: ${why}`) };
}

/** Puts one request back in the list. It touches nothing else, so an old Undo can't restart an agent. */
export function takeBack(s: State, r: Request, who: string): State {
  return s.requests.some((x) => x.id === r.id) ? s : { ...s, requests: [...s.requests, r], log: note(s, who, `Took back a decision: ${r.wants}`) };
}

export function stop(s: State, id: string, who: string, why: string): State {
  const a = agentOf(s, id);
  if (!a || a.status.is === 'stopped' || !why.trim()) return s;
  return { ...s, agents: setStatus(s, id, { is: 'stopped', by: who, why }), log: note(s, who, `Stopped ${a.name}. Reason: ${why}`) };
}

export function stopAll(s: State, who: string, why: string): State {
  return s.agents.reduce((acc, a) => stop(acc, a.id, who, why), s);
}

export function askRestart(s: State, id: string, who: string): State {
  const a = agentOf(s, id);
  if (!a || a.status.is !== 'stopped' || a.status.restartAskedBy) return s;
  return { ...s, agents: setStatus(s, id, { ...a.status, restartAskedBy: who }), log: note(s, who, `Asked to restart ${a.name}`) };
}

/** Only someone other than the person who asked can say yes. */
export function confirmRestart(s: State, id: string, who: string): State {
  const a = agentOf(s, id);
  if (!a || a.status.is !== 'stopped' || !a.status.restartAskedBy || a.status.restartAskedBy === who) return s;
  return { ...s, agents: setStatus(s, id, { is: 'running' }), log: note(s, who, `Restarted ${a.name}`) };
}

/** Made-up agents and requests. */
export const START: State = {
  log: [],
  agents: [
    { id: 'calls', name: 'Call notes', icon: 'phone', job: 'Writes a note after each call', level: 'suggests', doing: 'Writing the note for a 9:10 call', status: { is: 'running' } },
    { id: 'refills', name: 'Refill requests', icon: 'pill', job: 'Prepares routine refills', level: 'asks', doing: 'Waiting for you', status: { is: 'running' } },
    { id: 'visits', name: 'Visit reminders', icon: 'calendar', job: 'Sends reminders the day before', level: 'acts', doing: 'Sending 14 reminders for tomorrow', status: { is: 'running' } },
    { id: 'letters', name: 'Letter drafts', icon: 'letter', job: 'Drafts letters to members', level: 'asks', doing: 'Waiting for you', status: { is: 'running' } },
  ],
  requests: [
    { id: 'r1', agent: 'refills', wants: 'Send a 90-day refill of lisinopril 10 mg for Tomas R.', effect: 'The pharmacy fills it today. Only someone licensed to prescribe should approve it.', undoable: false, quote: 'Lisinopril 10 mg, once a day. Refill due December 28. November 3 visit: blood pressure 128 over 78, kidney and potassium tests normal.', source: 'Medicine list and visit note', ifHeld: 'This refill is due December 28. While this is on hold, someone has to handle it by hand.' },
    { id: 'r2', agent: 'letters', wants: 'Mail a letter about a new clinic address.', effect: '212 members get a letter this week.', undoable: true, quote: 'Clinic moves January 12. New address approved by the site manager.', source: 'Clinic notice, December 20', ifHeld: 'The clinic moves January 12. While this is on hold, someone has to tell members another way.' },
  ],
};
