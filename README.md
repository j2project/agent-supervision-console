<img src="public/favicon.svg" width="56" alt="">

# Agent Supervision

A proof of concept: one screen where a person can see what AI agents are doing, approve what matters, and stop them.

**[Try it](https://j2project.github.io/agent-supervision-console/)** · [Technical specification](docs/technical-specification.md) · [Release notes](docs/releases/0.1.0.md)

![Requests waiting for a yes, above a list of what each agent is doing](docs/images/console.png)

> Demonstration with made-up data. Not for clinical use.

## The problem

When several AI agents work at once, nobody can watch them all. Someone still has to answer for what they do, and that person needs to know two things quickly: what is waiting for me, and how do I stop this?

## What I designed

Requests that need a yes sit at the top, each with its effect and the record behind it. Below them, every agent shows how far it may go by itself and what it’s doing now.

Anyone can stop an agent. Starting it again takes two people. If an approval can’t be undone, the screen says so first, and afterwards it says who can still stop it. When an agent is stopped, its requests say what someone now has to handle by hand.

## See it in two minutes

1. Approve the refill. It can’t be undone here, and the message says who to call.
2. Stop **Letter drafts**, then try to approve its letter.
3. Ask to restart it. You’ll need Dana.

## What this shows

| Skill | Where to look |
|---|---|
| Control that matches the risk | Stopping is easy, and restarting takes a second person |
| Fast work from a shared system | One screen, made almost entirely from [the component library](https://github.com/j2project/healthcare-ai-components) |

## Run it

You need Node 22 or newer. There’s no account to create and no key to add.

```console
npm install
npm run dev
```

`npm run check` runs everything: types, lint, unit tests, the build and the browser tests. The browser tests look for WCAG 2.2 AA problems in light and dark, and they check the layout at five widths from 320 to 1440 px. They use the Chrome on your computer.

## Limits

- This is one screen, made to test an idea. The agents are written in advance and nothing is running.
- There’s no sign-in, so it can’t check that the person approving a refill is licensed to prescribe. “You” and “Dana” are only names.
- People who supervise agents haven’t tested it.

## Related work

The parts come from [Healthcare AI Components](https://github.com/j2project/healthcare-ai-components), which four prototypes share. See more at [j2pro.net/portfolio](https://j2pro.net/portfolio/).

## Credits

Designed and directed by Julian Gutierrez, built with AI coding tools, reviewed and tested. MIT license. Fonts: Inter and Space Grotesk, under the SIL Open Font License.
