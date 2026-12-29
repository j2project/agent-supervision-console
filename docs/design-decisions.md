# Design decisions: Agent Supervision

Each row gives the choice, what was turned down, and what the choice gives up.

| # | Decision | Turned down | Why | What it gives up |
|---|---|---|---|---|
| 1 | One person can stop an agent, and restarting takes two | The same rule for both | A wrong stop costs time. A wrong start can reach a patient | Restarting is slower when few people are on |
| 2 | The person asking for a restart has to say what was fixed | A plain “agree” button for the second person | Without it, the second person has nothing to judge, and two people is just two clicks | One more thing to write |
| 3 | Playing the second person always opens a question first | An “agree” button in the place of “ask to restart” | In version 0.1.0 a double-click pressed both, so one person could restart an agent alone. A review of that version caught it | One more step in the demonstration |
| 4 | A request that was sent back stays on the list | Treating “sent back” as finished | The person still needs the refill or the call, and now nobody is preparing it | A longer list |
| 5 | Work done by hand closes the request | Letting the agent pick it up after a restart | The same letter could go out twice | Someone has to write down what they did |
| 6 | When a dose doesn’t match, nobody can approve it, but a prescriber can be asked | Blocking it, or warning and allowing it | A warning gets clicked away. A dead end leaves the person without medicine | A prescriber gets a question |
| 7 | One request is wrong in a way no rule catches | A demonstration where code finds every mistake | People trust a tool that catches things, and then stop reading | Some visitors will approve it |
| 8 | The next person ticks each open item | One “I’ve read it” button at the end | What gets lost in a handover is what was never taken in | It takes longer when a lot is open |
| 9 | A handover goes out of date when anything changes | A live list that updates while it’s read | The next person would sign for something that appeared after they looked | Sometimes it has to be offered twice |
| 10 | Undo puts back one decision and touches nothing else | Undo that restores the whole screen | An old Undo could restart a stopped agent | More rules behind a small button |
| 11 | No charts | A dashboard of totals | The first question is what needs me now | No view of trends |
| 12 | No loading screens after the first | A pretend wait, to look busy | Nothing here takes time, and a wait should mean something | It feels less like a live system |
| 13 | A board with each agent’s status opens the first screen | Keeping the status on the Agents page | Whether something is stopped changes how you read the queue | The queue starts a little lower, and a phone has no room for the board |
