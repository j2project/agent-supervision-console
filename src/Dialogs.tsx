/** The questions that come before a decision. Playing a second person always opens one, so nobody can do both parts with one click. */
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Dialog, Facts, Note, ReasonDialog, TextField } from './system';
import type { IconName } from './system';
import { problem } from './domain';
import type { Agent, Person, Request, State } from './domain';
import { RequestBody } from './Waiting';
import { BACK_REASONS, DOSE_REASONS, STOP_REASONS } from './words';

export type Ask =
  | { kind: 'stop'; agent: Agent }
  | { kind: 'all' }
  | { kind: 'restart'; agent: Agent }
  | { kind: 'agree'; agent: Agent }
  | { kind: 'back'; request: Request; who: Person }
  | { kind: 'answer'; request: Request }
  | { kind: 'byHand'; request: Request };

export interface Answers {
  close: () => void;
  stop: (agent: Agent | null, why: string) => void;
  restart: (a: Agent, fixed: string) => void;
  agree: (a: Agent, yes: boolean) => void;
  back: (r: Request, who: Person, why: string) => void;
  approve: (r: Request) => void;
  toBack: (r: Request) => void;
  byHand: (r: Request, note: string) => void;
}

function TextDialog({
  title,
  icon,
  intro,
  label,
  hint,
  missing,
  submit,
  tip,
  onSubmit,
  onClose,
}: {
  title: string;
  icon: IconName;
  intro: ReactNode;
  label: string;
  hint: string;
  missing: string;
  submit: string;
  tip: string;
  onSubmit: (text: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  return (
    <Dialog
      open
      title={title}
      icon={icon}
      tone="person"
      onClose={onClose}
      footer={
        <>
          <Button tip="Goes back without recording anything" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tip={tip}
            onClick={() => {
              if (text.trim()) onSubmit(text);
              else setError(missing);
            }}
          >
            {submit}
          </Button>
        </>
      }
    >
      {intro}
      <TextField
        label={label}
        hint={hint}
        value={text}
        onChange={(t) => {
          setText(t);
          setError(undefined);
        }}
        error={error}
        multiline
      />
    </Dialog>
  );
}

/** The chosen reason and the note as one sentence, without a period, because the screens add their own. */
const reason = (why: string, note: string) =>
  [why, note.replace(/[.\s]+$/, '')].filter(Boolean).join('. ');

export function Dialogs({ ask, s, on }: { ask: Ask; s: State; on: Answers }) {
  switch (ask.kind) {
    case 'stop':
    case 'all': {
      const agent = ask.kind === 'stop' ? ask.agent : null;
      return (
        <ReasonDialog
          open
          danger
          title={agent ? `Stop ${agent.name}?` : 'Stop every agent?'}
          icon="stop"
          tone="stopped"
          legend="Why?"
          options={STOP_REASONS}
          submit={agent ? 'Stop it' : 'Stop all'}
          onClose={on.close}
          intro={
            <p>
              {agent
                ? agent.leftUndone
                : 'Everything they were doing has to be done by hand until they run again.'}{' '}
              Starting again takes a second supervisor.
            </p>
          }
          onSubmit={(why, note) => on.stop(agent, reason(why, note))}
        />
      );
    }
    case 'restart':
      return (
        <TextDialog
          title={`Restart ${ask.agent.name}?`}
          icon="play"
          intro={<p>Dana has to agree before it runs again, and will read what you write here.</p>}
          label="What was fixed?"
          hint="Say what was wrong and what is different now."
          missing="Dana can’t judge a restart without this."
          submit="Ask Dana"
          tip="Sends this to the second supervisor"
          onSubmit={(t) => on.restart(ask.agent, t)}
          onClose={on.close}
        />
      );
    case 'agree': {
      const st = ask.agent.status;
      return (
        <Dialog
          open
          title={`Dana decides about ${ask.agent.name}`}
          icon="coordinator"
          tone="person"
          onClose={on.close}
          footer={
            <>
              <Button
                icon="close"
                tip="It stays stopped, and you can ask again"
                onClick={() => on.agree(ask.agent, false)}
              >
                Not yet
              </Button>
              <Button
                variant="primary"
                icon="play"
                tip="It runs again right away"
                onClick={() => on.agree(ask.agent, true)}
              >
                Agree to restart
              </Button>
            </>
          }
        >
          <Note tone="person" icon="coordinator">
            You’re playing Dana, the second supervisor. In real use they would sign in themselves.
          </Note>
          {st.is === 'stopped' && (
            <Facts
              items={[
                ['Why it was stopped', st.why],
                ['What was fixed', st.restart?.fixed ?? ''],
              ]}
            />
          )}
        </Dialog>
      );
    }
    case 'answer': {
      const wrong = problem(ask.request);
      return (
        <Dialog
          open
          title={wrong ? 'Which dose is right?' : 'Dr. Osei decides'}
          icon="clinician"
          tone="person"
          onClose={on.close}
          footer={
            <>
              <Button
                variant={wrong ? 'primary' : 'secondary'}
                icon="undo"
                tip="Returns it with a reason"
                onClick={() => on.toBack(ask.request)}
              >
                {wrong ? 'Answer and send back' : 'Send back'}
              </Button>
              {!wrong && (
                <Button
                  variant="primary"
                  icon="check"
                  tip={ask.request.effect}
                  onClick={() => on.approve(ask.request)}
                >
                  Approve the refill
                </Button>
              )}
            </>
          }
        >
          <Note tone="person" icon="clinician">
            You’re playing Dr. Osei, who can prescribe. In real use they would sign in themselves.
          </Note>
          <p className="asks">{ask.request.wants}</p>
          <RequestBody r={ask.request} now={s.now} />
        </Dialog>
      );
    }
    case 'back': {
      const dose = ask.who === 'Dr. Osei' && problem(ask.request) !== null;
      return (
        <ReasonDialog
          open
          title={dose ? 'Which dose is right?' : 'Send this back?'}
          icon="undo"
          intro={<p>{ask.request.wants} It stays on the list until someone has done it.</p>}
          legend={dose ? 'Your answer' : 'Why?'}
          options={dose ? DOSE_REASONS : BACK_REASONS}
          submit="Send back"
          onClose={on.close}
          onSubmit={(why, note) => on.back(ask.request, ask.who, reason(why, note))}
        />
      );
    }
    case 'byHand':
      return (
        <TextDialog
          title="Done by hand?"
          icon="check"
          intro={
            <p>
              {ask.request.wants} {ask.request.byHand}
            </p>
          }
          label="What was done, and by whom?"
          hint="This closes the request, so an agent can’t do it a second time."
          missing="Say what was done first."
          submit="Close the request"
          tip="Writes this into the history and closes the request"
          onSubmit={(t) => on.byHand(ask.request, t)}
          onClose={on.close}
        />
      );
  }
}
