import { Badge, Button, Heading, Icon, Note, StateMessage, Trail, usePageTitle } from './system';
import type { IconName, Tone } from './system';
import { clock, find, onDuty, queue, standing, unsure } from './domain';
import type { Agent, Entry, State } from './domain';
import { StopAll } from './Waiting';
import { KIND, LEVEL, count } from './words';
import type { Moves } from './words';

export const asTrail = (log: readonly Entry[]) =>
  log.map((e) => ({
    id: String(e.id),
    time: clock(e.minute),
    by: e.by,
    who: e.who,
    text: e.text,
    icon: KIND[e.kind].icon,
  }));

function doing(s: State, a: Agent) {
  if (a.doing) return a.doing;
  const open = queue(s).filter((r) => r.agent === a.id),
    who = onDuty(s) === 'You' ? 'you' : onDuty(s);
  const n = open.filter((r) => standing(s, r) === 'waiting').length;
  return n > 0
    ? `${count(n, 'request', 'requests')} waiting for ${who}`
    : open.some((r) => standing(s, r) === 'passed')
      ? 'Waiting for Dr. Osei'
      : 'Nothing waiting';
}

function Status({ s, a }: { s: State; a: Agent }) {
  if (a.status.is === 'running') return <p className="muted">{doing(s, a)}</p>;
  return (
    <p className="muted">
      Stopped by {a.status.by === 'You' ? 'you' : a.status.by}. {a.status.why}.
      {a.status.restart && ' Waiting for Dana to agree to a restart.'}
    </p>
  );
}

/** Each button has its own key. Without one, a double-click on “Ask to restart” would land on the second person’s yes. */
function Control({ a, moves }: { a: Agent; moves: Moves }) {
  if (a.status.is === 'running')
    return (
      <Button
        key="stop"
        icon="stop"
        aria-label={`Stop ${a.name}`}
        tip="Asks for a reason, then stops this agent"
        onClick={() => moves.stop(a)}
      >
        Stop
      </Button>
    );
  if (a.status.restart)
    return (
      <Button
        key="answer"
        icon="coordinator"
        aria-label={`Answer as Dana about ${a.name}`}
        tip="Plays the second supervisor, who says yes or no"
        onClick={() => moves.answerRestart(a)}
      >
        Answer as Dana
      </Button>
    );
  return (
    <Button
      key="ask"
      icon="play"
      aria-label={`Ask to restart ${a.name}`}
      tip="Asks what was fixed. A second supervisor has to agree before it runs again"
      onClick={() => moves.restart(a)}
    >
      Ask to restart
    </Button>
  );
}

const StateBadge = ({ a }: { a: Agent }) =>
  a.status.is === 'running' ? (
    <Badge tone="supported" icon="running">
      Running
    </Badge>
  ) : (
    <Badge tone="stopped" icon="stop">
      Stopped
    </Badge>
  );
const LevelBadge = ({ a }: { a: Agent }) => (
  <Badge tone="plain" icon={LEVEL[a.level].icon} tip={LEVEL[a.level].tip}>
    {LEVEL[a.level].word}
  </Badge>
);

export function Agents({ s, moves }: { s: State; moves: Moves }) {
  const running = s.agents.filter((a) => a.status.is === 'running').length;
  usePageTitle('Agent Supervision', 'Agents');
  return (
    <div className="stack stack--l">
      <header className="row row--between">
        <div className="intro">
          <h1>Your agents, and how far each one may go</h1>
          <p>
            {running === s.agents.length
              ? 'All four are running.'
              : running === 0
                ? 'Every agent is stopped.'
                : `${count(running, 'is', 'are')} running.`}{' '}
            One person can stop an agent. Starting it again takes two.
          </p>
        </div>
        <StopAll s={s} moves={moves} />
      </header>
      <ul className="agents">
        {s.agents.map((a) => (
          <li key={a.id} className="j-card agent" data-keep tabIndex={-1}>
            <Heading
              level={2}
              tile
              icon={a.icon}
              tone={a.status.is === 'stopped' ? 'stopped' : 'plain'}
              sub={a.job}
            >
              {a.name}
            </Heading>
            <div className="row">
              <StateBadge a={a} />
              <LevelBadge a={a} />
            </div>
            <Status s={s} a={a} />
            {a.status.is === 'stopped' && (
              <Note tone="check" icon="yourTurn">
                {a.leftUndone}
              </Note>
            )}
            <div className="row agent__foot">
              <a
                className="go"
                href={`#/agent/${a.id}`}
                aria-label={`Limits and recent work: ${a.name}`}
              >
                Limits and recent work
                <Icon name="arrowRight" size="s" />
              </a>
              <Control a={a} moves={moves} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const LIMITS: readonly { key: keyof Agent['limits']; word: string; icon: IconName; tone: Tone }[] =
  [
    { key: 'may', word: 'Does alone', icon: 'running', tone: 'supported' },
    { key: 'asks', word: 'Asks first', icon: 'consent', tone: 'person' },
    { key: 'never', word: 'Must never do', icon: 'stopped', tone: 'stopped' },
  ];
const WORD = {
  waiting: '',
  passed: 'With Dr. Osei. ',
  held: 'On hold. ',
  back: 'Sent back, still to do. ',
  closed: '',
} as const;

export function AgentPage({ s, a, moves }: { s: State; a: Agent; moves: Moves }) {
  usePageTitle('Agent Supervision', a.name);
  const open = queue(s).filter((r) => r.agent === a.id),
    check = unsure(s, a.id);
  const log = find(s, { text: '', agent: a.id, kind: 'all' });
  return (
    <div className="stack stack--l">
      <a className="back" href="#/agents">
        <Icon name="arrowLeft" size="s" />
        All agents
      </a>
      <header className="stack" data-keep tabIndex={-1}>
        <div className="row row--between">
          <Heading
            level={1}
            tile
            icon={a.icon}
            tone={a.status.is === 'stopped' ? 'stopped' : 'plain'}
            sub={a.job}
          >
            {a.name}
          </Heading>
          <Control a={a} moves={moves} />
        </div>
        <div className="row">
          <StateBadge a={a} />
          <LevelBadge a={a} />
        </div>
        <Status s={s} a={a} />
        {a.status.is === 'stopped' && (
          <Note tone="check" icon="yourTurn">
            {a.leftUndone}
          </Note>
        )}
        {check.length > 0 && (
          <div className="j-card stack stack--s">
            <Heading level={2} icon="search" tone="check" sub="Approved before the stop">
              Check whether it went out
            </Heading>
            <ul className="stack stack--s">
              {check.map((r) => (
                <li key={r.id} className="row row--between">
                  <span>{r.wants}</span>
                  <Button
                    icon="check"
                    aria-label={`Mark as checked: ${r.wants}`}
                    tip="Use this once you know. If it didn’t go out, make sure someone sends it"
                    blocked={onDuty(s) !== 'You' && `${onDuty(s)} has the shift`}
                    onClick={() => moves.checked(r)}
                  >
                    Mark as checked
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </header>
      <section className="stack" aria-labelledby="limits-h">
        <h2 id="limits-h">Its limits</h2>
        <div className="limits">
          {LIMITS.map((l) => (
            <div key={l.key} className="j-card stack" data-tone={l.tone}>
              <Heading level={3} icon={l.icon} tone={l.tone}>
                {l.word}
              </Heading>
              <ul className="plain-list">
                {a.limits[l.key].map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <div className="halves">
        <section className="stack" aria-labelledby="open-h">
          <h2 id="open-h">Open requests</h2>
          {open.length === 0 ? (
            <div className="j-card">
              <StateMessage icon="inbox" title="None right now">
                Its requests appear here, and on the Waiting screen.
              </StateMessage>
            </div>
          ) : (
            <ul className="stack stack--s">
              {open.map((r) => (
                <li key={r.id}>
                  <a className="req" href={`#/request/${r.id}`}>
                    <span className="req__what">
                      <strong>{r.wants}</strong>
                      <span className="small muted">
                        {WORD[standing(s, r)]}
                        {r.needed}
                      </span>
                    </span>
                    <Icon name="arrowRight" size="s" className="req__go" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="stack" aria-labelledby="recent-h">
          <h2 id="recent-h">Recent work</h2>
          <Trail entries={asTrail(log.slice(0, 6))} />
          <a className="go" href={`#/history/${a.id}`}>
            {log.length > 6 ? `All ${log.length} entries` : 'Search them'} in the history
            <Icon name="arrowRight" size="s" />
          </a>
        </section>
      </div>
    </div>
  );
}
