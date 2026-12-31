import {
  Button,
  Facts,
  Finish,
  Heading,
  Note,
  Progress,
  StateMessage,
  TextField,
  usePageTitle,
} from './system';
import { openItems, outOfDate } from './domain';
import type { OpenItem, State } from './domain';
import { OPEN, count } from './words';

export interface HandoverMoves {
  offer: () => void;
  again: () => void;
  withdraw: () => void;
  take: () => void;
  restart: () => void;
}

function Item({
  i,
  read,
  onRead,
}: {
  i: OpenItem;
  read: boolean;
  onRead: ((id: string) => void) | undefined;
}) {
  const text = (
    <span>
      <strong>{i.title}</strong>
      <br />
      <span className="muted">{i.detail}</span>
    </span>
  );
  if (!onRead) return <li className="item">{text}</li>;
  return (
    <li>
      <label className="j-choice">
        <input type="checkbox" checked={read} onChange={() => onRead(i.id)} />
        {text}
      </label>
    </li>
  );
}

function OpenList({
  items,
  read = [],
  onRead,
}: {
  items: readonly OpenItem[];
  read?: readonly string[];
  onRead?: (id: string) => void;
}) {
  const groups = OPEN.map((g) => ({ ...g, items: items.filter((i) => i.kind === g.kind) })).filter(
    (g) => g.items.length > 0,
  );
  if (groups.length === 0)
    return (
      <div className="j-card">
        <StateMessage level={2} icon="supported" tone="supported" title="Nothing is open">
          Every request is finished and every agent is running.
        </StateMessage>
      </div>
    );
  return groups.map((g) => (
    <section key={g.kind} className="stack stack--s" aria-labelledby={`g-${g.kind}`}>
      <Heading
        level={2}
        tile
        icon={g.icon}
        tone={g.tone}
        id={`g-${g.kind}`}
        sub={count(g.items.length, 'item', 'items')}
      >
        {g.word}
      </Heading>
      <ul className="stack stack--s">
        {g.items.map((i) => (
          <Item key={i.id} i={i} read={read.includes(i.id)} onRead={onRead} />
        ))}
      </ul>
    </section>
  ));
}

/** Code writes the list, the person leaving adds what only they know, and the person arriving ticks each item. */
export function Handover({
  s,
  note,
  onNote,
  read,
  onRead,
  moves,
}: {
  s: State;
  note: string;
  onNote: (t: string) => void;
  read: readonly string[];
  onRead: (id: string) => void;
  moves: HandoverMoves;
}) {
  const items = openItems(s),
    { shift } = s;
  const running = s.agents.filter((a) => a.status.is === 'running').length;
  const changed = outOfDate(s);
  const done = items.filter((i) => read.includes(i.id)).length;
  const n = (kind: OpenItem['kind']) => items.filter((i) => i.kind === kind).length;
  usePageTitle(
    'Agent Supervision',
    shift.is === 'offered'
      ? 'Dana is reading the handover'
      : shift.is === 'taken'
        ? 'Shift handed over'
        : 'Handover',
  );

  if (shift.is === 'taken') {
    return (
      <div className="stack stack--l">
        <h1 className="vh">Shift handed over</h1>
        <div className="j-card">
          <Finish
            title="Dana has the shift"
            recap={[
              [
                'Read by Dana',
                shift.read === 0
                  ? 'Nothing was open'
                  : count(shift.read, 'open item', 'open items'),
              ],
              ['Agents running', `${running} of ${s.agents.length}`],
              ['Your note', shift.note || 'None'],
            ]}
            actions={
              <>
                <Button
                  variant="primary"
                  icon="refresh"
                  tip="Puts the whole morning back to 9:12 AM"
                  onClick={moves.restart}
                >
                  Start the morning again
                </Button>
                <a className="go" href="#/history">
                  Read the history
                </a>
              </>
            }
          >
            You can go home. Anyone can still stop an agent, and that includes you.
          </Finish>
        </div>
        {items.length > 0 && (
          <div className="stack stack--l">
            <p className="muted">What Dana still has to finish:</p>
            <OpenList items={items} />
          </div>
        )}
      </div>
    );
  }

  const offered = shift.is === 'offered';
  return (
    <div className="stack stack--l">
      <header className="intro">
        <h1>{offered ? 'What Dana reads before taking the shift' : 'Hand the shift to Dana'}</h1>
        <p>
          {offered
            ? 'You’re playing Dana now. Tick each item once you’ve read it.'
            : 'This list comes from what is open right now, so nothing depends on anyone’s memory. Add what only you know.'}
        </p>
      </header>
      <div className="j-card tally">
        <Facts
          items={[
            ['Agents running', `${running} of ${s.agents.length}`],
            ['To do by hand', n('byHand')],
            ['Waiting for an answer', n('waiting')],
            ['With a prescriber', n('passed')],
          ]}
        />
      </div>
      <div className="desk desk--even">
        <div className="stack stack--l">
          {offered && (
            <section className="j-card stack stack--s" aria-labelledby="note-h">
              <h2 id="note-h">Note from the last shift</h2>
              <p>{shift.note || 'No note was added.'}</p>
            </section>
          )}
          {offered ? (
            <OpenList items={items} read={read} onRead={onRead} />
          ) : (
            <OpenList items={items} />
          )}
        </div>
        <aside className="side stack" aria-label="Handover">
          {offered ? (
            <>
              <div className="j-card stack">
                {items.length > 0 && <Progress done={done} total={items.length} noun="read" />}
                {changed && (
                  <Note tone="check" icon="refresh">
                    Something changed after this was offered. It has to be offered again, so nobody
                    takes over an old list.
                  </Note>
                )}
                <Button
                  key="take"
                  variant="primary"
                  wide
                  icon="handoff"
                  blocked={
                    changed
                      ? 'Something changed after this was offered'
                      : done < items.length && 'Read and tick every item first'
                  }
                  tip="Makes Dana the supervisor on shift"
                  onClick={moves.take}
                >
                  Take the shift as Dana
                </Button>
              </div>
              <div className="stack stack--s leaving">
                <p className="small muted">If you’re the person leaving:</p>
                <div className="row">
                  {changed && (
                    <Button
                      key="again"
                      icon="refresh"
                      tip="Offers Dana the list as it is now, with the same note"
                      onClick={moves.again}
                    >
                      Offer it again
                    </Button>
                  )}
                  <Button
                    key="withdraw"
                    icon="undo"
                    tip="You keep the shift, and can offer it later"
                    onClick={moves.withdraw}
                  >
                    Take the handover back
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="j-card stack">
              <TextField
                label="Your note for Dana (optional)"
                hint="What can’t be seen on this screen? Who did you talk to?"
                value={note}
                onChange={onNote}
                multiline
              />
              <Button
                key="offer"
                variant="primary"
                wide
                icon="handoff"
                tip="Dana reads it first. You keep the shift until they take it"
                onClick={moves.offer}
              >
                Offer the shift to Dana
              </Button>
              <p className="small muted">
                You keep the shift until Dana has read every item and takes it.
              </p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
