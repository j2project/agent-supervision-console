# Changelog

Notable changes to Agent Supervision. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- “Check whether it went out” now stays after a restart, until the person on shift marks it as checked. Marking it can be undone.

## [1.2.0] - 2026-12-30

### Added

- A contributing guide, a security policy and a pull request template.

### Changed

- The shared parts are version 1.2.0 of the library. A double-click on Undo takes back one change, a message that needs an answer stays, and the second half of a double-click presses nothing new.
- Prettier formats every file, the lint rules use type information, and GitHub measures how much of the rules the unit tests run.

### Fixed

- A handover could be accepted with old ticks after a request on it was sent back again for another reason. It now has to be offered again, and only the item that changed has to be read again.
- A question that was open when someone went back in the browser opened again when they went forward.
- A message could say that something was approved, stopped or passed on when the rules had refused it.
- Undo for passing a refill on did nothing once its agent was stopped.
- “It’s back on your list” also appeared when the request went back to the prescriber.
- When a prescriber sent a request back after Dana took the shift, the message said it was on your list.
- If a screen breaks, a message and a button appear instead of an empty page.

## [1.1.0] - 2026-12-28

### Added

- A board of the agents above the queue, with each one’s status. It needs a tablet or a wider screen.
- A dark opening band in both themes, with its own colors for light, dark and high contrast mode.

## [1.0.0] - 2026-12-27

The first full version.

### Added

- A queue sorted by when an answer is needed, with one request open beside it on a wide screen.
- A page for each agent, with its limits, open requests and recent work.
- Roles: a refill goes to a prescriber, who approves it or sends it back.
- A check that compares a dose with the medicine list, and blocks approval when they differ.
- “Done by hand”, which closes a request with a line about what was done.
- A history to search and filter.
- A handover that the next supervisor reads item by item before taking the shift.

### Changed

- Restarting an agent now needs a line about what was fixed, and the second person can say no.
- A request that’s sent back stays open until someone has done it.
- The made-up shift has five requests, up from two.

### Fixed

- A double-click can no longer answer for the second person.
- An old Undo no longer stays on screen after a newer decision.

### Known limits

- The agents, requests and times are written in advance. Nothing is running or being sent.
- There’s no sign-in. “You”, “Dana” and “Dr. Osei” are only names, and you play all three.
- Nothing is saved. Reloading the page starts the morning again.
- People who supervise AI agents haven’t tested it, so the claim that it’s safer is still a hope.
- Automated accessibility checks pass, but nobody has gone through it with a screen reader yet.

## [0.1.0] - 2026-12-27

The first release, a proof of concept.

### Added

- Requests with their effect, their evidence and a warning when they can’t be undone.
- Four made-up agents, with how far each may go alone.
- Stop one, stop all, and a restart that takes two people.
- A short history of who did what.

### Known limits

- This is one screen, made to test an idea. The agents are written in advance and nothing is running.
- There’s no sign-in, so it can’t check that the person approving a refill is licensed to prescribe. “You” and “Dana” are only names.
- People who supervise agents haven’t tested it.
