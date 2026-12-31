# Technical specification: Agent Supervision

Version 1.2.0. A prototype on made-up data. Not for clinical use.

## 1. Purpose and scope

Show how one person can stay in charge of several AI agents through a shift, and hand that job over without losing anything.

**In scope:** the request queue, a page for each agent, approvals with roles, stopping and restarting, work done by hand, a searchable history, and the handover.

**Out of scope:** real agents, sign-in, storage, live updates, alerts away from the screen, and charts.

## 2. Requirements

| ID | The app must | Checked by |
|---|---|---|
| A1 | Let anyone stop any agent, or all of them, with a reason | Unit and browser tests |
| A2 | Need a second supervisor to restart, tell them what was fixed, and let them say no | Unit and browser tests |
| A3 | Never let a double-click or an Undo take the second person’s place | Browser tests |
| A4 | Let only a prescriber approve a refill, and only after it was passed to them | Unit and browser tests |
| A5 | Refuse any approval when a dose differs from the record, and let a prescriber be asked which is right | Unit and browser tests |
| A6 | Sort requests by when an answer is needed | Unit and browser tests |
| A7 | Keep a request open after it’s held or sent back, until someone says what was done | Unit and browser tests |
| A8 | Keep work done by hand closed when its agent starts again, so nothing happens twice | Unit test |
| A9 | Say before a yes that it can’t be undone, and offer no Undo afterwards | Unit and browser tests |
| A10 | Bring a passed-on refill back to the supervisor when its time is close | Unit test |
| A11 | List what was approved before an agent was stopped, until the person on shift marks it checked. A restart doesn’t clear it | Unit test |
| A12 | Build the handover from the current state, and need every item ticked | Unit and browser tests |
| A13 | Refuse a handover if anything changed after it was offered, also inside an item, and have the changed item read again | Unit and browser tests |
| A14 | Leave the shift with one person until the next one accepts | Unit test |
| A15 | Only add to the history, and let people search it | Unit and browser tests |
| A16 | Meet WCAG 2.2 AA in automated checks, light and dark, on a phone and a laptop, and fit 320 to 1440 px | Browser tests with axe |
| A17 | Show on the first screen, from 768 px up, whether each agent is running or stopped | Browser test |
| A18 | Keep the opening band visible against the page in light and dark | Browser tests |
| A19 | Close a question for good when someone leaves its page | Browser test |
| A20 | Take a passed-on refill back even after its agent was stopped | Unit test |
| A21 | Say where a request went when a decision is taken back | Browser test |

## 3. How it’s built

React 19, strict TypeScript and Vite, with plain CSS. The only packages the finished app needs are `react` and `react-dom`.

```mermaid
flowchart LR
  A[Agent asks] --> W[Waiting]
  W -->|refill| D[With the prescriber]
  W -->|approve| C[Closed]
  D -->|approve| C
  D -->|send back| H[To do by hand]
  W -->|send back| H
  W -->|agent is stopped| H
  H -->|say what was done| C
```

| File | Job |
|---|---|
| `src/domain.ts` | Types and rules. No React |
| `src/shift.ts` | The made-up morning: agents, requests and history |
| `src/Waiting.tsx` | The queue and one request |
| `src/Agents.tsx` | The list of agents, and a page for each |
| `src/History.tsx` | Search and filters |
| `src/Handover.tsx` | Offering, reading and taking the shift |
| `src/Dialogs.tsx` | The questions asked before a decision |
| `src/App.tsx` | Routes, and which rule each button calls |
| `src/system/` | J2Pro components, copied from `healthcare-ai-components` |

The rules are plain functions that take a state and return a new one. They know nothing about the screen, so they can be read and tested alone.

## 4. State

Where a request stands is worked out each time, and never stored:

| When | Standing |
|---|---|
| It was approved, or someone wrote what they did by hand | Closed |
| Someone sent it back | Sent back, still to do |
| Its agent is stopped | On hold, to do by hand |
| It’s with a prescriber | Passed on |
| Otherwise | Waiting |

A rule that refuses a change returns the same state it was given. That makes “nothing happened” easy to test.

## 5. Data

The shift is a constant in `shift.ts`. Every person, clinic and record in it is invented. Only the theme is saved in the browser. Nothing is sent over a network.

## 6. Accessibility

- Each state has a word, a drawing and a color.
- The page title counts what needs the person on duty.
- After a decision, focus moves to the next request, and never to its Approve button.
- A blocked button can still be reached, and says why it’s blocked.
- Going back in the browser closes an open question.

Still to do: a full pass with a screen reader, and a test with people who use assistive technology.

## 7. Interaction

| Moment | What happens |
|---|---|
| A new screen or panel | It glides in, in about a quarter of a second |
| A notification | It bounces in at the bottom. It leaves after six seconds, unless it offers Undo or reports a problem |
| A job is finished | A check draws itself, then a recap says what was decided and what is still open |
| First load on a slow connection | The app’s mark appears after 0.4 seconds |
| The person asks for less motion | The content is the same, with no movement and no staged wait |

## 8. Tests

| Layer | Tool | Covers |
|---|---|---|
| Rules | Vitest | Each rule in the table above, including what must be refused |
| Whole tasks | Playwright | The main paths, a double-click in the wrong place, focus and page titles |
| Accessibility | Playwright with axe | Each view in light and dark, on a phone and a laptop |
| Layout | Playwright | Five widths: no sideways scroll, no clipped text, full-size targets |

GitHub runs the same checks on every push, and publishes the demo only if they pass.

## 9. What a real version would need

- Sign-in and roles, so that the second person really is someone else and a prescriber really can prescribe.
- A stop that works even when this screen doesn’t, and that reports what was already on its way.
- Alerts away from the screen, and a rule for when nobody answers.
- A history kept somewhere nobody can edit.
- A study with supervisors. The first thing to measure is how often they approve a request that’s wrong in a way code can’t see.
