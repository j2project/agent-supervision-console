# Technical specification: Agent Supervision

Version 0.1.0. A proof of concept on made-up data. Not for clinical use.

## 1. Purpose and scope

Test whether one screen can answer “what needs me?” and “how do I stop it?” for several AI agents.

**In scope:** approvals, sending back, stopping and restarting.

**Out of scope:** real agents, sign-in, live updates, alerts and charts.

## 2. Requirements

| ID | The app must | Checked by |
|---|---|---|
| A1 | Let one person stop any agent, with a reason | Unit and browser tests |
| A2 | Need a second person to restart | Unit and browser tests |
| A3 | Hold the requests of a stopped agent | Unit and browser tests |
| A4 | Never let Undo restart an agent | Unit and browser tests |
| A5 | Offer no Undo when an approval is final | Browser test |
| A6 | Say what needs handling by hand while a request is on hold | Browser test |
| A7 | Meet WCAG 2.2 AA in automated checks, from 320 to 1440 px | Browser tests with axe |

## 3. How it’s built

React 19, strict TypeScript and Vite, with plain CSS. The only packages the finished app needs are `react` and `react-dom`.

| File | Job |
|---|---|
| `src/domain.ts` | Types, rules and made-up data. No React |
| `src/App.tsx` | The one screen |
| `src/system/` | J2Pro components, copied from `healthcare-ai-components` |

The rules are plain functions that take a state and return a new one. They know nothing about the screen, so they can be read and tested alone.

## 4. Interaction

| Moment | What happens |
|---|---|
| A new screen or panel | It glides in, in about a quarter of a second |
| A notification | It bounces in at the bottom. It leaves after six seconds, unless it offers Undo or reports a problem |
| First load on a slow connection | The app’s mark appears after 0.4 seconds |
| The person asks for less motion | The content is the same, with no movement and no staged wait |

## 5. Tests

| Layer | Tool | Covers |
|---|---|---|
| Rules | Vitest | Each rule in the table above, including what must be refused |
| Whole tasks | Playwright | The main path, keyboard use, focus and page titles |
| Accessibility | Playwright with axe | Each view in light and dark, on a phone and a laptop |
| Layout | Playwright | Five widths: no sideways scroll, no clipped text, full-size targets |

GitHub runs the same checks on every push, and publishes the demo only if they pass.

## 6. Design decisions

| Decision | Turned down | Why | What it gives up |
|---|---|---|---|
| One person can stop, and two must restart | The same rule for both | A wrong stop costs time. A wrong start can cost more | Restarting is slower at night |
| Undo puts back one request only | Undo that restores the whole screen | An old Undo could otherwise restart a stopped agent | More code for a small button |
| No charts | A dashboard of totals | The supervisor’s first question is what needs them now | No view of trends |

## 7. What a real version would need

- Sign-in and roles, so only a prescriber can approve a refill, and the second person really is someone else.
- Live updates, alerts away from the screen, and a stop that works even when the screen doesn’t.
- A history nobody can edit.
