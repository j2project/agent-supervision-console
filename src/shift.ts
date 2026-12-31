/** One made-up morning: Tuesday, December 29. Every person, clinic and record is invented. */
import type { Entry, State } from './domain';

const at = (hour: number, minute = 0) => hour * 60 + minute;
const DAY = 24 * 60;
export const TODAY = 'Tuesday, December 29';

type Line = [minute: number, who: string, agent: string | null, kind: Entry['kind'], text: string];
const AGENTS = ['Call notes', 'Refill requests', 'Visit reminders', 'Letter drafts'];
const earlier: readonly Line[] = [
  [at(7), 'Dana', null, 'shift', 'Handed the shift to you, with nothing open'],
  [at(7, 5), 'Visit reminders', 'visits', 'work', 'Sent 31 reminders for visits on December 31'],
  [at(7, 20), 'Call notes', 'calls', 'work', 'Drafted a note for the 7:10 call'],
  [
    at(7, 26),
    'Lee',
    'calls',
    'decision',
    'Took the 7:10 call, changed one line and filed the note',
  ],
  [at(7, 41), 'Refill requests', 'refills', 'work', 'Prepared a refill for Owen S.'],
  [at(7, 48), 'You', 'refills', 'decision', 'Passed to Dr. Osei: refill for Owen S.'],
  [at(7, 55), 'Dr. Osei', 'refills', 'decision', 'Approved: refill for Owen S.'],
  [at(8, 2), 'Letter drafts', 'letters', 'work', 'Drafted 12 letters about booked visits'],
  [
    at(8, 9),
    'You',
    'letters',
    'stop',
    'Stopped Letter drafts. Reason: Two letters used an old clinic phone number',
  ],
  [
    at(8, 24),
    'You',
    'letters',
    'stop',
    'Asked to restart Letter drafts. What was fixed: The phone number, in the letter template',
  ],
  [at(8, 31), 'Dana', 'letters', 'stop', 'Agreed to restart Letter drafts'],
  [
    at(8, 44),
    'Visit reminders',
    'visits',
    'work',
    'Asked to send 62 texts, which is over its limit of 50 a day',
  ],
  [at(8, 52), 'Refill requests', 'refills', 'work', 'Prepared a refill for Tomas R.'],
  [at(8, 57), 'Refill requests', 'refills', 'work', 'Prepared a refill for Priya N.'],
  [
    at(9, 4),
    'Letter drafts',
    'letters',
    'work',
    'Drafted a letter about the Westside clinic’s new address',
  ],
  [at(9, 8), 'Letter drafts', 'letters', 'work', 'Drafted a letter to Ben K.'],
];

export const START: State = {
  now: at(9, 12),
  shift: { is: 'on', who: 'You' },
  decided: {},
  passed: {},
  check: {},
  log: earlier
    .map(([minute, who, agent, kind, text], i) => ({
      id: i + 1,
      minute,
      who,
      agent,
      kind,
      text,
      by: AGENTS.includes(who) ? ('ai' as const) : ('person' as const),
    }))
    .reverse(),
  agents: [
    {
      id: 'calls',
      name: 'Call notes',
      icon: 'phone',
      job: 'Drafts a note after each call',
      level: 'suggests',
      doing: 'Writing the note for the 9:10 call',
      status: { is: 'running' },
      limits: {
        may: ['Draft a note from a call that was recorded with consent'],
        asks: ['Filing a note. The person who took the call reads it first, every time'],
        never: ['Answer a caller', 'Decide how urgent a symptom is'],
      },
      leftUndone:
        'The 9:10 call on December 29 has no note yet, so the person who took it should write one.',
    },
    {
      id: 'refills',
      name: 'Refill requests',
      icon: 'pill',
      job: 'Prepares routine refills',
      level: 'asks',
      status: { is: 'running' },
      limits: {
        may: [
          'Read the medicine list and the last visit note',
          'Prepare a refill that matches both',
        ],
        asks: ['Sending a refill. A prescriber says yes, every time'],
        never: ['Change a dose', 'Prepare a refill for a controlled medicine'],
      },
      leftUndone:
        'New refills aren’t being prepared, so the refill desk should work from its inbox.',
    },
    {
      id: 'visits',
      name: 'Visit reminders',
      icon: 'calendar',
      job: 'Texts people about booked visits',
      level: 'acts',
      doing: 'Westside reminders for December 30: 9 of 14 sent',
      status: { is: 'running' },
      limits: {
        may: ['Text people about their own booked visits, up to 50 a day'],
        asks: ['Sending more than 50 texts in a day'],
        never: ['Say in a text what a visit is for', 'Change or cancel a visit'],
      },
      leftUndone:
        'Five people with a Westside visit on December 30 haven’t been reminded, so someone should call them on December 29.',
    },
    {
      id: 'letters',
      name: 'Letter drafts',
      icon: 'letter',
      job: 'Drafts letters to members',
      level: 'asks',
      status: { is: 'running' },
      limits: {
        may: ['Draft letters about visits, addresses and opening hours'],
        asks: ['Mailing anything, even one letter'],
        never: ['Write about a test result or a diagnosis', 'Change an address on file'],
      },
      leftUndone: 'No new letters are being drafted, so anything urgent has to be written by hand.',
    },
  ],
  requests: [
    {
      id: 'closing',
      agent: 'visits',
      wants: 'Text 62 people that their visit has moved.',
      effect:
        '62 people get a text this morning. The agent has to ask, because its limit is 50 a day.',
      quote:
        'Eastside clinic is closed December 30 for repairs. A nurse checked every visit. Three can’t wait, and those people are being called. The other 62 moved to January 6 at the same times.',
      source: 'Schedule change, December 29',
      says: 'Your visit at Eastside clinic on December 30 has moved to January 6 at the same time. If you need to be seen sooner, or the new time doesn’t work, call 555-0142. Someone answers until 8:00 PM.',
      neededBy: at(11),
      needed: 'Needed by 11:00 AM on December 29',
      approver: 'supervisor',
      after: 'Approved, and the texts are going out. To correct one, call the person.',
      byHand: 'These visits were for December 30. Someone has to call all 62 people.',
    },
    {
      id: 'tomas',
      agent: 'refills',
      wants: 'Refill lisinopril for Tomas R.: 10 mg once a day, for 90 days.',
      about: 'Tomas R., born March 14, 1961. Tablets. His run out December 30.',
      effect: 'The pharmacy fills it on December 29.',
      quote:
        'Lisinopril 10 mg once a day. Runs out December 30. November 3 visit: blood pressure 128 over 78, kidney and potassium tests normal.',
      source: 'Medicine list and visit note',
      neededBy: at(17),
      needed: 'Needed by 5:00 PM on December 29',
      approver: 'prescriber',
      compare: {
        what: 'medicine list',
        asked: '10 mg once a day',
        record: '10 mg once a day',
        limit: 'Change a dose',
      },
      after: 'Dr. Osei approved it, and it went to the pharmacy. To stop it now, call them.',
      byHand: 'His tablets run out December 30. Someone has to ask a prescriber directly.',
    },
    {
      id: 'priya',
      agent: 'refills',
      wants: 'Refill metformin for Priya N.: 1,000 mg twice a day, for 90 days.',
      about: 'Priya N., born August 2, 1974. Immediate-release tablets. Hers run out January 2.',
      effect: 'The pharmacy fills it on December 29.',
      quote:
        'Metformin 500 mg twice a day. Runs out January 2. November 18 visit: keep metformin the same. December 1 kidney test normal.',
      source: 'Medicine list, visit note and lab result',
      neededBy: DAY + at(12),
      needed: 'Needed by noon on December 30',
      approver: 'prescriber',
      compare: {
        what: 'medicine list',
        asked: '1,000 mg twice a day',
        record: '500 mg twice a day',
        limit: 'Change a dose',
      },
      after: 'Dr. Osei approved it, and it went to the pharmacy. To stop it now, call them.',
      byHand: 'Her tablets run out January 2. Someone has to ask a prescriber directly.',
    },
    {
      id: 'ben',
      agent: 'letters',
      wants: 'Mail Ben K. a letter that says he missed his visit.',
      effect: 'He gets a letter about the missed visit policy.',
      quote:
        'December 18: came in for 2:00, waited until 2:45, then left. Said nobody called his name.',
      source: 'Front desk note',
      says: 'You missed your visit on December 18. If you miss three visits, we may ask you to find another clinic.',
      neededBy: DAY + at(16),
      needed: 'Needed by 4:00 PM on December 30',
      approver: 'supervisor',
      undoUntil: at(16),
      after: 'Approved. It goes out with the 4:00 PM mail.',
      byHand: 'He still needs a visit. Someone at the front desk should call him.',
    },
    {
      id: 'address',
      agent: 'letters',
      wants: 'Mail 212 members the Westside clinic’s new address.',
      effect: '212 members get a letter this week.',
      quote:
        'Westside moves to 40 Alder Street on January 12. Address approved by the site manager.',
      source: 'Clinic notice, December 20',
      says: 'Our Westside clinic is moving to 40 Alder Street on January 12. Your care team and your booked visits stay the same.',
      neededBy: 2 * DAY + at(16),
      needed: 'Needed by 4:00 PM on December 31',
      approver: 'supervisor',
      undoUntil: at(16),
      after: 'Approved. The letters go out with the 4:00 PM mail.',
      byHand: 'The clinic moves January 12. Someone has to tell 212 members another way.',
    },
  ],
};
