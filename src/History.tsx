import { useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Icon, StateMessage, TextField, Trail, useKeepFocus, usePageTitle } from './system';
import { find } from './domain';
import type { Search, State } from './domain';
import { asTrail } from './Agents';
import { KIND } from './words';
import { TODAY } from './shift';

function Pick({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="j-field">
      <label htmlFor={id}>{label}</label>
      <div className="pick">
        <select
          id={id}
          className="j-input"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          {children}
        </select>
        <Icon name="chevron" size="s" />
      </div>
    </div>
  );
}

export function History({ s, agent = '' }: { s: State; agent?: string }) {
  const [q, setQ] = useState<Search>({ text: '', agent, kind: 'all' });
  const area = useRef<HTMLDivElement>(null);
  useKeepFocus(area, ['[data-keep]']);
  const list = find(s, q);
  const filtered = q.text.trim() !== '' || q.agent !== '' || q.kind !== 'all';
  usePageTitle('Agent Supervision', 'History');
  return (
    <div className="stack stack--l" ref={area}>
      <header className="intro">
        <h1>Everything that happened, and who did it</h1>
        <p>
          {TODAY}, newest first. Entries are added and never changed, so a decision someone took
          back still shows.
        </p>
      </header>
      <search className="filters">
        <TextField
          label="Search"
          value={q.text}
          onChange={(text) => setQ({ ...q, text })}
          placeholder="A name, a medicine, a reason"
        />
        <Pick label="Agent" value={q.agent} onChange={(v) => setQ({ ...q, agent: v })}>
          <option value="">Every agent</option>
          {s.agents.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </Pick>
        <Pick
          label="What happened"
          value={q.kind}
          onChange={(v) => setQ({ ...q, kind: v as Search['kind'] })}
        >
          <option value="all">Everything</option>
          {Object.entries(KIND).map(([k, v]) => (
            <option key={k} value={k}>
              {v.word}
            </option>
          ))}
        </Pick>
      </search>
      <section className="stack" aria-label="Entries" data-keep tabIndex={-1}>
        <div className="row row--between found">
          <p role="status">
            <strong className="num">{list.length}</strong> {list.length === 1 ? 'entry' : 'entries'}
            {filtered && ` of ${s.log.length}`}
          </p>
          {filtered && list.length > 0 && (
            <Button
              variant="quiet"
              icon="close"
              tip="Shows every entry again"
              onClick={() => setQ({ text: '', agent: '', kind: 'all' })}
            >
              Clear filters
            </Button>
          )}
        </div>
        {list.length > 0 ? (
          <Trail entries={asTrail(list)} />
        ) : (
          <div className="j-card">
            <StateMessage
              level={2}
              icon="search"
              title="No entries match"
              action={
                <Button
                  icon="close"
                  tip="Shows every entry again"
                  onClick={() => setQ({ text: '', agent: '', kind: 'all' })}
                >
                  Clear filters
                </Button>
              }
            >
              Try fewer words, or look across every agent.
            </StateMessage>
          </div>
        )}
      </section>
    </div>
  );
}
