import { useRef, useState } from 'react';
import { Badge, Button, Evidence, Heading, More, Note, ReasonDialog, Shell, StateMessage, Trail, useKeepFocus, useNotify, usePageTitle } from './system';
import type { IconName } from './system';
import { START, agentOf, approve, askRestart, confirmRestart, held, sendBack, stop, stopAll, takeBack, waiting } from './domain';
import type { Agent, Level, Request, State } from './domain';

const LEVEL: Record<Level, { word: string; icon: IconName; tip: string }> = {
  suggests: { word: 'Suggests', icon: 'edit', tip: 'It writes drafts. A person does the rest' },
  asks: { word: 'Asks first', icon: 'consent', tip: 'It prepares the work and waits for a yes' },
  acts: { word: 'Acts alone', icon: 'running', tip: 'It does this job without asking. You can stop it at any time' },
};
const STOP_REASONS = [{ key: 'It is doing the wrong thing', label: 'It is doing the wrong thing' }, { key: 'Its records look wrong', label: 'Its records look wrong' }, { key: 'Not sure, and it should wait', label: 'I’m not sure, and it should wait' }] as const;
const BACK_REASONS = [{ key: 'Something is wrong', label: 'Something in it is wrong' }, { key: 'More information needed', label: 'I need more information' }, { key: 'A person should do this', label: 'A person should do this one' }] as const;

type Ask = { kind: 'stop'; agent: Agent } | { kind: 'all' } | { kind: 'back'; request: Request };

function Console() {
  const [s, set] = useState<State>(START);
  const [ask, setAsk] = useState<Ask | null>(null);
  const notify = useNotify();
  const open = waiting(s);
  const area = useRef<HTMLDivElement>(null);
  useKeepFocus(area);
  const running = s.agents.filter((a) => a.status.is === 'running').length;
  usePageTitle('Agent Supervision', running === 0 ? 'All stopped' : 'Needs you', open.length);

  // Stops and restarts never offer Undo, because that would let one person restart an agent.
  const change = (next: State, text: string, tone: 'person' | 'stopped' | 'supported' = 'person') => { set(next); notify({ tone, text }); };
  const settle = (next: State, r: Request, text: string) => { set(next); notify({ tone: 'person', text, undo: () => set((now) => takeBack(now, r, 'You')) }); };
  const ok = (r: Request) => {
    const next = approve(s, r.id, 'You');
    // An approval that can't be taken back must not offer Undo.
    if (r.undoable) settle(next, r, 'Approved.'); else { set(next); notify({ tone: 'supported', text: 'Approved and sent. To stop it now, call the pharmacy.' }); }
  };

  return (
    <div className="stack stack--l" ref={area}>
      <header className="row row--between">
        <div className="intro"><h1>Know what your AI agents are doing, and stop them when you need to</h1><p>They ask here before anything that matters. You decide.</p></div>
        <Button variant="danger" icon="stop" blocked={running === 0 && 'Every agent is already stopped'} tip="Asks for a reason, then stops every agent" onClick={() => setAsk({ kind: 'all' })}>Stop all</Button>
      </header>

      <section className="stack" aria-labelledby="needs-h" data-keep tabIndex={-1}>
        <Heading level={2} tile icon="yourTurn" tone="person" id="needs-h" sub={`${open.length} waiting`}>Needs you</Heading>
        {s.requests.length === 0 && <div className="j-card"><StateMessage icon="supported" tone="supported" title="Nothing is waiting">When an agent needs a yes, it asks here.</StateMessage></div>}
        <ul className="grid">
          {s.requests.map((r) => {
            const a = agentOf(s, r.agent);
            const stopped = held(s, r);
            return (
              <li key={r.id} className="j-draft j-enter">
                <div className="row row--between"><Badge tone="plain" icon={a?.icon ?? 'agents'}>{a?.name}</Badge>{!r.undoable && <Badge tone="check" tip="Once it is sent, only the pharmacy can stop it">Can’t be undone here</Badge>}</div>
                <h3>{r.wants}</h3>
                <p>{r.effect}</p>
                <Evidence quote={`“${r.quote}”`} source={r.source} />
                {stopped && <Note tone="check" icon="waiting">{r.ifHeld}</Note>}
                <div className="row">
                  <Button variant="primary" icon="check" blocked={stopped && 'This agent is stopped, so its request is on hold'} tip={r.effect} onClick={() => ok(r)}>Approve</Button>
                  <Button icon="undo" tip="Returns it to the agent with your reason" onClick={() => setAsk({ kind: 'back', request: r })}>Send back</Button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="stack" aria-labelledby="agents-h">
        <Heading level={2} tile icon="agents" id="agents-h" sub={`${running} running`}>Agents</Heading>
        <ul className="stack stack--s">
          {s.agents.map((a) => (
            <li key={a.id} className="j-card agent" data-keep tabIndex={-1}>
              <Heading level={3} tile icon={a.icon} tone={a.status.is === 'stopped' ? 'stopped' : 'plain'} sub={a.job}>{a.name}</Heading>
              <div className="row"><Badge tone="plain" icon={LEVEL[a.level].icon} tip={LEVEL[a.level].tip}>{LEVEL[a.level].word}</Badge>{a.status.is === 'stopped' && <Badge tone="stopped">Stopped</Badge>}</div>
              {a.status.is === 'running'
                ? <><p className="agent__doing small">{a.level !== 'asks' ? a.doing : s.requests.some((r) => r.agent === a.id) ? 'Waiting for you' : 'Nothing waiting'}</p><Button icon="stop" aria-label={`Stop ${a.name}`} tip="Asks for a reason, then stops this agent" onClick={() => setAsk({ kind: 'stop', agent: a })}>Stop</Button></>
                : <><p className="agent__doing small">Stopped by {a.status.by.toLowerCase()}. {a.status.why}.{a.status.restartAskedBy && ' Waiting for Dana to agree.'}</p>
                  {a.status.restartAskedBy
                    ? <Button icon="coordinator" aria-label={`Answer as Dana: start ${a.name}`} tip="Plays the second person, who agrees to the restart" onClick={() => change(confirmRestart(s, a.id, 'Dana'), `Dana agreed. ${a.name} is running.`, 'supported')}>Answer as Dana</Button>
                    : <Button icon="play" aria-label={`Ask to restart ${a.name}`} tip="A second person has to agree before it runs again" onClick={() => change(askRestart(s, a.id, 'You'), 'Dana has been asked to agree.')}>Ask to restart</Button>}</>}
            </li>
          ))}
        </ul>
        <Note tone="person" icon="team">One person can stop an agent. Starting it again takes two.</Note>
      </section>

      {s.log.length > 0 && <More icon="history" title={`What happened (${s.log.length})`} open><Trail entries={s.log.map((l, i) => ({ id: String(l.id), time: i === 0 ? 'Latest' : 'Earlier', by: l.by, who: l.who, text: l.text }))} /></More>}

      {ask?.kind === 'back' && <ReasonDialog open title="Send this back?" legend="Why?" options={BACK_REASONS} submit="Send back" onClose={() => setAsk(null)} onSubmit={(why, note) => { settle(sendBack(s, ask.request.id, 'You', [why, note].filter(Boolean).join('. ')), ask.request, 'Sent back with your reason.'); setAsk(null); }} />}
      {(ask?.kind === 'stop' || ask?.kind === 'all') && <ReasonDialog open danger title={ask.kind === 'all' ? 'Stop every agent?' : `Stop ${ask.agent.name}?`} icon="stop" tone="stopped" intro={<p>Work in progress is kept. Starting again takes a second person.</p>} legend="Why?" options={STOP_REASONS} submit={ask.kind === 'all' ? 'Stop all' : 'Stop it'} onClose={() => setAsk(null)} onSubmit={(why, note) => { const text = [why, note].filter(Boolean).join('. '); if (ask.kind === 'all') change(stopAll(s, 'You', text), 'Every agent is stopped.', 'stopped'); else change(stop(s, ask.agent.id, 'You', text), `${ask.agent.name} is stopped.`, 'stopped'); setAsk(null); }} />}
    </div>
  );
}

export function App() {
  return (
    <Shell
      name="Agent Supervision" slug="agent-supervision-console"
      purpose="A proof of concept: one screen where a person can see what several AI agents are doing, approve what matters and stop them. It is built almost entirely from the shared component library."
      tryThis={['Approve the refill, and notice that it doesn’t offer Undo.', 'Stop Letter drafts, then try to approve its letter.', 'Restart it. You can’t do that alone.']}
      limits={['This is a proof of concept with one screen.', 'The agents are written in advance. Nothing is running or being sent.', 'It has no sign-in, so it can’t tell who is allowed to approve a refill. “You” and “Dana” are only names.']}
    >
      <Console />
    </Shell>
  );
}
