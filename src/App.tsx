import { useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import {
  Shell,
  useClearNotifications,
  useFreshPage,
  useKeepFocus,
  useNotify,
  usePageTitle,
  useRoute,
  useWide,
} from './system';
import {
  agentOf,
  answerRestart,
  approve,
  askRestart,
  doneByHand,
  markChecked,
  needsYou,
  offer,
  onDuty,
  pass,
  problem,
  rewritten,
  sendBack,
  standing,
  stop,
  stopAll,
  take,
  takeBack,
  unmarkChecked,
  unpass,
  withdraw,
} from './domain';
import type { Person, Request, State } from './domain';
import { START } from './shift';
import { Waiting } from './Waiting';
import { AgentPage, Agents } from './Agents';
import { History } from './History';
import { Handover } from './Handover';
import { Dialogs } from './Dialogs';
import type { Answers, Ask } from './Dialogs';
import type { Moves } from './words';

/** The second half of a double-click can land beside a question that has only just opened. It mustn’t close it. */
const sameClick = (e: MouseEvent) => {
  if (e.detail > 1 && e.target instanceof HTMLDialogElement) e.stopPropagation();
};
const main = () => document.getElementById('main');
/** Undo removes the button that was just pressed. The reader goes back to the request, or to the top of the page. */
const afterUndo = () =>
  requestAnimationFrame(() =>
    (document.querySelector<HTMLElement>('.detail') ?? main())?.focus({ preventScroll: true }),
  );

function Console({
  s,
  set,
  route,
}: {
  s: State;
  set: (change: (s: State) => State) => void;
  route: string;
}) {
  // A question belongs to the page it was asked on. Going back in the browser closes it.
  const [asked, setAsked] = useState<{ ask: Ask; on: string } | null>(null);
  const ask = asked?.on === route ? asked.ask : null;
  if (asked && !ask) setAsked(null);
  const [note, setNote] = useState('');
  const [read, setRead] = useState<readonly string[]>([]);
  const notify = useNotify(),
    clear = useClearNotifications();
  const area = useRef<HTMLDivElement>(null);
  useKeepFocus(area, ['.detail', '[data-keep]']);
  const [screen = '', id = ''] = route.split('/');
  // On a wide screen a request opens beside the list, so moving between requests is not a new page.
  const wide = useWide('64rem');
  useFreshPage(wide && screen === 'request' ? '' : route);
  const open = (a: Ask) => setAsked({ ask: a, on: route });
  const close = () => setAsked(null);
  /** The rules can refuse. Then nothing changes, and no message may say that it did. */
  const did = (change: (s: State) => State) => {
    if (change(s) === s) return false;
    set(change);
    return true;
  };
  const undo = (change: (s: State) => State) => () => {
    set(change);
    afterUndo();
  };
  const top = () => {
    window.scrollTo({ top: 0 });
    main()?.focus({ preventScroll: true });
  };

  /** Old messages go first. An Undo for passing a refill on is no use once there is an answer. */
  const settle = (
    r: Request,
    who: Person,
    next: (s: State) => State,
    text: string,
    undoable: boolean,
  ) => {
    if (!did(next)) return;
    clear();
    notify({
      tone: undoable ? 'person' : 'supported',
      text,
      ...(undoable ? { undo: undo((x) => takeBack(x, r.id, who)) } : {}),
    });
    if (screen === 'request') window.location.hash = '#/';
  };
  const moves: Moves = {
    stop: (agent) => open({ kind: 'stop', agent }),
    stopAll: () => open({ kind: 'all' }),
    restart: (agent) => open({ kind: 'restart', agent }),
    answerRestart: (agent) => open({ kind: 'agree', agent }),
    approve: (r) =>
      settle(
        r,
        'You',
        (x) => approve(x, r.id, 'You'),
        r.after,
        r.undoUntil !== undefined && s.now < r.undoUntil,
      ),
    back: (request) => open({ kind: 'back', request, who: 'You' }),
    pass: (r) => {
      if (!did((x) => pass(x, r.id, 'You', 'Dr. Osei'))) return;
      clear();
      notify({
        tone: 'person',
        icon: 'send',
        text: problem(r) ? 'Dr. Osei has been asked which dose is right.' : 'Passed to Dr. Osei.',
        undo: undo((x) => unpass(x, r.id, 'You')),
      });
    },
    unpass: (r) => {
      if (!did((x) => unpass(x, r.id, 'You'))) return;
      clear();
      notify({ tone: 'person', icon: 'undo', text: 'Taken back from Dr. Osei.' });
    },
    answer: (request) => open({ kind: 'answer', request }),
    byHand: (request) => open({ kind: 'byHand', request }),
    checked: (r) => {
      if (!did((x) => markChecked(x, r.id, 'You'))) return;
      clear();
      notify({
        tone: 'supported',
        text: 'Marked as checked.',
        undo: undo((x) => unmarkChecked(x, r.id, 'You')),
      });
    },
    takeBack: (r) => {
      const after = takeBack(s, r.id, 'You');
      if (!did((x) => takeBack(x, r.id, 'You'))) return;
      clear();
      notify({
        tone: 'person',
        icon: 'undo',
        text:
          standing(after, r) === 'passed'
            ? `It’s with ${after.passed[r.id]} again.`
            : 'It’s back on your list.',
      });
    },
  };
  // Stops and restarts never offer Undo, because that would let one person restart an agent.
  const answers: Answers = {
    close,
    stop: (a, why) => {
      if (did((x) => (a ? stop(x, a.id, 'You', why) : stopAll(x, 'You', why))))
        notify({ tone: 'stopped', text: a ? `${a.name} is stopped.` : 'Every agent is stopped.' });
      close();
    },
    restart: (a, fixed) => {
      if (did((x) => askRestart(x, a.id, 'You', fixed)))
        notify({ tone: 'person', text: 'Dana has been asked to agree.' });
      close();
    },
    agree: (a, yes) => {
      if (did((x) => answerRestart(x, a.id, 'Dana', yes)))
        notify(
          yes
            ? { tone: 'supported', text: `Dana agreed. ${a.name} is running.` }
            : { tone: 'stopped', text: `Dana said not yet. ${a.name} stays stopped.` },
        );
      close();
    },
    back: (r, who, why) => {
      settle(
        r,
        who,
        (x) => sendBack(x, r.id, who, why),
        who === 'You'
          ? 'Sent back. It stays on your list until it’s done.'
          : `${who} sent it back. It’s on ${onDuty(s) === 'You' ? 'your' : `${onDuty(s)}’s`} list to finish.`,
        true,
      );
      close();
    },
    approve: (r) => {
      settle(r, 'Dr. Osei', (x) => approve(x, r.id, 'Dr. Osei'), r.after, false);
      close();
    },
    toBack: (request) => open({ kind: 'back', request, who: 'Dr. Osei' }),
    byHand: (r, text) => {
      settle(
        r,
        'You',
        (x) => doneByHand(x, r.id, 'You', text),
        'Closed, with what was done.',
        true,
      );
      close();
    },
  };

  const agent = agentOf(s, id);
  let page = <Lost />;
  if (screen === '' || (screen === 'request' && s.requests.some((r) => r.id === id)))
    page = <Waiting s={s} moves={moves} picked={id} />;
  else if (screen === 'agents') page = <Agents s={s} moves={moves} />;
  else if (screen === 'agent' && agent) page = <AgentPage s={s} a={agent} moves={moves} />;
  else if (screen === 'history' && (!id || agent)) page = <History key={id} s={s} agent={id} />;
  else if (screen === 'handover') {
    page = (
      <Handover
        s={s}
        note={note}
        onNote={setNote}
        read={read}
        onRead={(i) =>
          setRead((all) => (all.includes(i) ? all.filter((x) => x !== i) : [...all, i]))
        }
        moves={{
          offer: () => {
            setRead([]);
            clear();
            set((x) => offer(x, 'You', 'Dana', note));
            notify({
              tone: 'person',
              icon: 'handoff',
              text: 'Offered to Dana. You still have the shift.',
            });
            top();
          },
          again: () => {
            const again = rewritten(s);
            setRead((all) => all.filter((i) => !again.includes(i)));
            clear();
            set((x) => offer(withdraw(x, 'You'), 'You', 'Dana', note));
            notify({
              tone: 'person',
              icon: 'handoff',
              text: 'Offered again, with the list as it is now.',
            });
            top();
          },
          withdraw: () => {
            clear();
            set((x) => withdraw(x, 'You'));
            notify({
              tone: 'person',
              icon: 'undo',
              text: 'Handover taken back. You have the shift.',
            });
            top();
          },
          take: () => {
            clear();
            set((x) => take(x, 'Dana', read));
            window.scrollTo({ top: 0 });
          },
          restart: () => {
            clear();
            setNote('');
            setRead([]);
            set(() => START);
            window.location.hash = '#/';
          },
        }}
      />
    );
  }
  return (
    <div ref={area} onClickCapture={sameClick}>
      {page}
      {ask && <Dialogs key={ask.kind} ask={ask} s={s} on={answers} />}
    </div>
  );
}

function Lost() {
  usePageTitle('Agent Supervision', 'Page not found');
  return (
    <div className="stack">
      <h1>That page isn’t here</h1>
      <p>
        The link may be old. <a href="#/">See what’s waiting</a>
      </p>
    </div>
  );
}

export function App() {
  const [s, set] = useState<State>(START);
  const route = useRoute();
  const at = route.split('/')[0] ?? '';
  const n = onDuty(s) === 'You' ? needsYou(s) : 0;
  return (
    <Shell
      name="Agent Supervision"
      slug="agent-supervision-console"
      purpose="One supervisor looks after four AI agents through a shift: answers what they ask, stops them when something looks wrong, and hands the open work to the next person."
      tryThis={[
        'Read all five requests before you approve anything. One doesn’t match its record, and one is wrong in a way no rule here can catch.',
        'Stop Letter drafts, then try to start it again on your own.',
        'Hand the shift to Dana, and see what they have to read first.',
      ]}
      limits={[
        'The agents, requests and times are written in advance. Nothing is running or being sent.',
        'There is no sign-in. “You”, “Dana” and “Dr. Osei” are only names, and you play all three.',
        'It has not been tested with people who supervise AI agents.',
      ]}
      nav={[
        {
          href: '#/',
          label: 'Waiting',
          icon: 'inbox',
          current: at === '' || at === 'request',
          ...(n > 0 ? { count: n } : {}),
        },
        {
          href: '#/agents',
          label: 'Agents',
          icon: 'agents',
          current: at === 'agents' || at === 'agent',
        },
        { href: '#/history', label: 'History', icon: 'history', current: at === 'history' },
        { href: '#/handover', label: 'Handover', icon: 'handoff', current: at === 'handover' },
      ]}
    >
      <Console s={s} set={set} route={route} />
    </Shell>
  );
}
