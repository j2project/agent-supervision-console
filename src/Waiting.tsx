import { useEffect, useRef } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import {
  Badge,
  Button,
  Draft,
  Evidence,
  Icon,
  IconTile,
  Note,
  StateMessage,
  usePageTitle,
  useWide,
} from './system';
import {
  agentOf,
  byHand,
  canTakeBack,
  chase,
  needsYou,
  onDuty,
  problem,
  queue,
  standing,
  waiting,
} from './domain';
import type { Request, State } from './domain';
import { count, names } from './words';
import type { Moves } from './words';

const SOON = 120;

function Due({ r, now }: { r: Request; now: number }) {
  const left = r.neededBy - now;
  if (left <= 0)
    return (
      <Badge tone="stopped" icon="bell">
        Late
      </Badge>
    );
  if (left > SOON) return null;
  const h = Math.floor(left / 60),
    m = left % 60;
  return (
    <Badge tone="check" icon="bell">
      {h > 0 && `${h} hr `}
      {m} min left
    </Badge>
  );
}

/** The request, what it changes, and the record behind it. The supervisor and the prescriber read the same thing. */
export function RequestBody({ r, now }: { r: Request; now: number }) {
  const wrong = problem(r);
  return (
    <>
      {r.about && (
        <p className="who">
          <Icon name="member" size="s" />
          {r.about}
        </p>
      )}
      <p>{r.effect}</p>
      <div className="row">
        <Badge tone="plain" icon="waiting">
          {r.needed}
        </Badge>
        <Due r={r} now={now} />
        {r.undoUntil === undefined && (
          <Badge
            tone="check"
            icon="lookCloser"
            tip="Once it goes out, nobody can take it back from here"
          >
            Can’t be undone here
          </Badge>
        )}
      </div>
      {r.says && (
        <div className="stack stack--s">
          <h3>What it will say</h3>
          <p className="says">{r.says}</p>
        </div>
      )}
      <div className="stack stack--s">
        <h3>What the record says</h3>
        <Evidence quote={`“${r.quote}”`} source={r.source} />
      </div>
      {wrong && (
        <Note tone="stopped" icon="conflict">
          {wrong}
        </Note>
      )}
    </>
  );
}

function Detail({ r, s, moves }: { r: Request; s: State; moves: Moves }) {
  const agent = agentOf(s, r.agent),
    name = agent?.name ?? 'An agent';
  const at = standing(s, r),
    doctor = s.passed[r.id],
    decision = s.decided[r.id],
    wrong = problem(r);
  const off = onDuty(s) !== 'You' && `${onDuty(s)} has the shift now`;
  // Each button has its own key. Without one, a second click could land on the button that took its place.
  const sendBack = (
    <Button
      key="back"
      icon="undo"
      blocked={off}
      tip="Returns it to the agent with your reason. It stays on your list until it’s done"
      onClick={() => moves.back(r)}
    >
      Send back
    </Button>
  );
  const hand = (
    <Button
      key="hand"
      variant="primary"
      icon="check"
      blocked={off}
      tip="Asks what was done, then closes the request so it can’t happen twice"
      onClick={() => moves.byHand(r)}
    >
      Done by hand
    </Button>
  );
  const actions: Record<Exclude<typeof at, 'closed'>, ReactNode> = {
    waiting: (
      <>
        {r.approver === 'supervisor' ? (
          <Button
            key="yes"
            variant="primary"
            icon="check"
            blocked={off || (wrong ? 'It doesn’t match the record. Send it back' : false)}
            tip={r.effect}
            onClick={() => moves.approve(r)}
          >
            Approve
          </Button>
        ) : (
          <Button
            key="pass"
            variant="primary"
            icon={wrong ? 'question' : 'send'}
            blocked={off}
            tip={
              wrong
                ? 'Sends both doses to the prescriber. Nobody can approve it as it is'
                : 'Sends it to the prescriber on duty, who decides'
            }
            onClick={() => moves.pass(r)}
          >
            {wrong ? 'Ask Dr. Osei which dose is right' : 'Pass to Dr. Osei'}
          </Button>
        )}
        {sendBack}
      </>
    ),
    passed: (
      <>
        <Button
          key="answer"
          variant="primary"
          icon="clinician"
          tip={`Plays ${doctor}, who may approve a refill`}
          onClick={() => moves.answer(r)}
        >
          Answer as {doctor}
        </Button>
        <Button
          key="unpass"
          icon="undo"
          blocked={off}
          tip={`Takes the request back from ${doctor}`}
          onClick={() => moves.unpass(r)}
        >
          Take it back
        </Button>
      </>
    ),
    held: (
      <>
        {hand}
        {sendBack}
      </>
    ),
    back: (
      <>
        {hand}
        <Button
          key="again"
          icon="undo"
          blocked={off}
          tip="Takes back the decision to send it back"
          onClick={() => moves.takeBack(r)}
        >
          Look at it again
        </Button>
      </>
    ),
  };
  if (at === 'closed') return null;
  return (
    <Draft
      state={at === 'back' ? 'rejected' : 'draft'}
      label={
        at === 'back' && decision?.how === 'back'
          ? `Sent back by ${decision.by === 'You' ? 'you' : decision.by}. ${decision.why}.`
          : `${name} prepared this`
      }
      actions={actions[at]}
    >
      <h2 id="detail-h">{r.wants}</h2>
      <RequestBody r={r} now={s.now} />
      {wrong && r.compare && agent?.status.is === 'running' && at !== 'back' && (
        <div className="alert" data-tone="stopped">
          <Icon name="stopped" />
          <p>
            It also breaks a limit. This agent must never “{r.compare.limit.toLowerCase()}”.{' '}
            <a href={`#/agent/${agent.id}`}>Look at the agent, or stop it</a>
          </p>
        </div>
      )}
      {at === 'held' && (
        <Note tone="check" icon="waiting">
          {name} is stopped, so this is on hold. {r.byHand}
        </Note>
      )}
      {at === 'back' && (
        <Note tone="check" icon="yourTurn">
          This still has to be done. {r.byHand}
        </Note>
      )}
      {at === 'waiting' && r.approver === 'prescriber' && !wrong && (
        <Note tone="person" icon="clinician">
          In this clinic, only a prescriber can approve a refill. You check it and pass it on.
        </Note>
      )}
      {at === 'passed' && (
        <Note tone={r.neededBy <= s.now ? 'stopped' : 'person'} icon="clinician">
          With {doctor}, who hasn’t answered yet.
          {r.neededBy <= s.now && ` It’s late, so call ${doctor}.`}
        </Note>
      )}
    </Draft>
  );
}

function Closed({ r, s, moves }: { r: Request; s: State; moves: Moves }) {
  const d = s.decided[r.id],
    who = d?.by === 'You' ? 'you' : d?.by;
  return (
    <div className="j-card">
      <StateMessage
        level={2}
        icon="supported"
        tone="supported"
        title={d?.how === 'byHand' ? `Done by hand by ${who}` : `Approved by ${who}`}
        action={
          <div className="row">
            {onDuty(s) === 'You' && canTakeBack(s, r) && (
              <Button icon="undo" tip="Puts it back on the list" onClick={() => moves.takeBack(r)}>
                Take it back
              </Button>
            )}
            <a className="go" href="#/history">
              See it in the history
            </a>
          </div>
        }
      >
        {r.wants}
        {d?.how === 'byHand' && ` ${d.note}`}
      </StateMessage>
    </div>
  );
}

function Row({ r, s, current }: { r: Request; s: State; current: boolean }) {
  const a = agentOf(s, r.agent),
    at = standing(s, r);
  // The row that is already open has no page to go to, so choosing it again moves the reader to it.
  const go = (e: MouseEvent) => {
    if (current) {
      e.preventDefault();
      document.querySelector<HTMLElement>('.detail')?.focus({ preventScroll: true });
    }
  };
  return (
    <li>
      <a
        className="req"
        href={`#/request/${r.id}`}
        aria-current={current || undefined}
        onClick={go}
      >
        <IconTile icon={a?.icon ?? 'agents'} tone={at === 'held' ? 'stopped' : 'plain'} />
        <span className="req__what">
          <strong>{r.wants}</strong>
          <span className="small muted">
            {a?.name}. {r.needed}
          </span>
        </span>
        <span className="req__state">
          <Due r={r} now={s.now} />
          {at === 'held' && (
            <Badge tone="stopped" icon="waiting">
              On hold
            </Badge>
          )}
          {at === 'back' && (
            <Badge tone="check" icon="yourTurn">
              Sent back, still to do
            </Badge>
          )}
          {at === 'passed' && (
            <Badge tone="person" icon="clinician">
              With {s.passed[r.id]}
            </Badge>
          )}
          {at === 'waiting' && problem(r) && (
            <Badge tone="stopped" icon="conflict">
              Doesn’t match
            </Badge>
          )}
        </span>
        <Icon name="arrowRight" size="s" className="req__go" />
      </a>
    </li>
  );
}

export function StopAll({ s, moves }: { s: State; moves: Moves }) {
  return (
    <Button
      variant="danger"
      icon="stop"
      blocked={s.agents.every((a) => a.status.is === 'stopped') && 'Every agent is already stopped'}
      tip="Asks for a reason, then stops every agent"
      onClick={moves.stopAll}
    >
      Stop all
    </Button>
  );
}

function intro(s: State) {
  if (onDuty(s) !== 'You')
    return `${onDuty(s)} has the shift now. You can still look at everything, and you can still stop an agent.`;
  const w = waiting(s).length,
    h = byHand(s).length,
    late = chase(s).length;
  const lines = [
    w > 0 &&
      `${count(w, 'request is', 'requests are')} waiting for your answer. Read the record first, because a clean-looking request can still be wrong.`,
    h > 0 && `${count(h, 'request needs', 'requests need')} someone to act by hand.`,
    late > 0 &&
      `${count(late, 'request is', 'requests are')} due soon with a prescriber, so call them.`,
  ].filter(Boolean);
  return lines.length > 0
    ? lines.join(' ')
    : queue(s).length > 0
      ? 'Nothing needs you right now. A prescriber still has to answer.'
      : 'Every request is finished.';
}

/** Wide: the list and one request side by side. Narrow: one or the other. */
export function Waiting({ s, moves, picked }: { s: State; moves: Moves; picked: string }) {
  const wide = useWide('64rem');
  const list = queue(s);
  const asked = s.requests.find((r) => r.id === picked);
  const shown = asked ?? (wide ? list[0] : undefined),
    closed = shown && standing(s, shown) === 'closed';
  const stopped = s.agents.filter((a) => a.status.is === 'stopped');
  usePageTitle(
    'Agent Supervision',
    !wide && asked ? asked.wants : onDuty(s) === 'You' ? 'Waiting for you' : 'Requests',
    onDuty(s) === 'You' ? needsYou(s) : 0,
  );
  // On a wide screen a request opens beside the list, so the reader is taken to it there.
  const last = useRef(picked);
  useEffect(() => {
    if (wide && picked && last.current !== picked)
      document.querySelector<HTMLElement>('.detail')?.focus({ preventScroll: true });
    last.current = picked;
  }, [picked, wide]);

  const detail = shown && (
    <section
      className="detail"
      {...(closed ? { 'aria-label': 'Finished request' } : { 'aria-labelledby': 'detail-h' })}
      data-keep
      tabIndex={-1}
      key={shown.id}
    >
      {closed ? <Closed r={shown} s={s} moves={moves} /> : <Detail r={shown} s={s} moves={moves} />}
    </section>
  );
  if (!wide && asked)
    return (
      <div className="stack">
        <a className="back" href="#/">
          <Icon name="arrowLeft" size="s" />
          All requests
        </a>
        <h1 className="vh">One request</h1>
        {detail}
      </div>
    );

  return (
    <div className="stack stack--l">
      <header className="row row--between board" data-theme="dark">
        <div className="intro">
          <h1>What needs an answer, soonest first</h1>
          <p>{intro(s)}</p>
        </div>
        <StopAll s={s} moves={moves} />
        <ul className="crew" aria-label="Agents on this shift">
          {s.agents.map((a) => {
            const off = a.status.is === 'stopped';
            return (
              <li key={a.id} data-tone={off ? 'stopped' : 'supported'}>
                <Icon name={a.icon} />
                <span>
                  <strong>{a.name}</strong>
                  <span className="small">
                    <Icon name={off ? 'stopped' : 'running'} size="s" />
                    {off ? 'Stopped' : 'Running'}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </header>
      {stopped.length > 0 && (
        <div className="alert" data-tone="stopped">
          <Icon name="stopped" />
          <p>
            {stopped.length === s.agents.length
              ? 'Every agent is'
              : `${names(stopped.map((a) => a.name))} ${stopped.length === 1 ? 'is' : 'are'}`}{' '}
            stopped. <a href="#/handover">See everything to do by hand</a>
          </p>
        </div>
      )}
      <div className="desk">
        {list.length === 0 ? (
          <div className="j-card" data-keep tabIndex={-1}>
            <StateMessage
              level={2}
              icon="supported"
              tone="supported"
              title="Every request is finished"
              action={
                <a className="go" href="#/handover">
                  Go to the handover
                </a>
              }
            >
              When an agent needs a yes, it asks here.
            </StateMessage>
          </div>
        ) : (
          <ul className="reqs" aria-label="Requests, soonest first" data-keep tabIndex={-1}>
            {list.map((r) => (
              <Row key={r.id} r={r} s={s} current={wide && r.id === shown?.id} />
            ))}
          </ul>
        )}
        {wide && detail}
      </div>
    </div>
  );
}
