<img src="public/favicon.svg" width="56" alt="">

# Agent Supervision

[![Check and publish](https://github.com/j2project/agent-supervision-console/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/j2project/agent-supervision-console/actions/workflows/check.yml)

One person looks after four AI agents for a shift: answers what they ask, stops them when something looks wrong, and hands the open work to the next person.

**[Try it](https://j2project.github.io/agent-supervision-console/)** · [Technical specification](docs/technical-specification.md) · [Design decisions](docs/design-decisions.md) · [Release notes](docs/releases/1.2.0.md)

![Five requests, soonest first, beside the one that is open with its record](docs/images/waiting.png)

> Demonstration with made-up data. Not for clinical use.

## The problem

When several AI agents work at once, nobody can watch them all. Someone still has to answer for what they do. That person needs to know three things: what is waiting for me, how do I stop this, and what does the next person have to know?

## What I designed

Requests are sorted by when an answer is needed. Each one shows the exact words that will go out, what the record says, and whether a yes can be taken back. Code compares a dose with the medicine list and says when they differ. It can’t catch everything, and one of the five requests is there to prove it: the letter reads well, and the front desk note says it isn’t true.

Anyone can stop an agent. Starting it again takes two people, and the second one is told what was fixed and may say no. When an agent stops, its requests don’t disappear. They become work for a person, and they stay on the list until someone writes down what was done.

At the end of the shift, code writes the handover from what is still open. The next supervisor ticks each item before they can take over. If anything changes in the meantime, it has to be offered again.

![The handover, where the next supervisor ticks each open item before taking the shift](docs/images/handover-being-read.png)

## See it in two minutes

1. Read all five requests before you approve anything. Two of them are wrong, and code catches only one.
2. Stop **Letter drafts**, then try to start it again. You’ll need Dana.
3. Open **Handover**, offer the shift, and see what Dana has to read first.
4. Search the **History** for “Owen”.

## What this shows

| Skill | Where to look |
|---|---|
| Control that matches the risk | Stopping takes one person, and restarting takes two. A double-click can’t answer for both. See `e2e/flow.spec.ts` |
| Knowing what code can’t know | A dose is compared with the record, and a false letter is left for a person to notice |
| Work that can’t get lost | A request closes only when it’s approved or someone says what they did. See `test/domain.test.ts` |
| A handover people take in | The list comes from the current state, and each item is ticked by the person taking over |

## Run it

You need Node 22 or newer. There’s no account to create and no key to add.

```console
npm ci
npm run dev
```

`npm run check` runs everything: formatting, types, lint, unit tests, the build and the browser tests. The browser tests look for WCAG 2.2 AA problems in light and dark, and they check the layout at five widths from 320 to 1440 px. They use the Chrome on your computer.

## Limits

- The agents, requests and times are written in advance. Nothing is running or being sent.
- There’s no sign-in. “You”, “Dana” and “Dr. Osei” are only names, and you play all three.
- Nothing is saved. Reloading the page starts the morning again.
- People who supervise AI agents haven’t tested it, so the claim that it’s safer is still a hope.
- Automated accessibility checks pass, but nobody has gone through it with a screen reader yet.

## Related work

The parts come from [Healthcare AI Components](https://github.com/j2project/healthcare-ai-components), which four prototypes share. See more at [j2pro.net/portfolio](https://j2pro.net/portfolio/).

## Credits

Designed and directed by Julian Gutierrez, built with AI coding tools, reviewed and tested. MIT license. Fonts: Inter and Space Grotesk, under the SIL Open Font License.
