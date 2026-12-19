export const FULL_YEAR_JOURNAL = `## 2026-01-12 - Quiet Planning Start
energy: 4/5
Clear head after the break. Protected two mornings of deep work and finished the architecture memo ahead of schedule. Steady momentum. #planning #focus

## 2026-02-10 - Early Sync Creep
energy: 3/5
Calendar is filling up with exploratory meetings across three teams. Still energized on Tuesday mornings when I guard my focus block. #meetings

## 2026-03-08 - Crunch Mode Begins
energy: 1/5
Exhausted after back-to-back status calls and constant context-switch interrupts. Scope creep on the billing migration kept me online past 9pm twice this week. #burnout #crunch

## 2026-03-22 - Drained Ending Q1
energy: 1/5
Rough sprint crunch. Late night fixes left me behind on sleep and frustrated with fragmented days. Really drained heading into April. #fatigue

[private]
Had a personal medical follow-up at Riverside Cardiology regarding recurring palpitations; medication dosage adjusted for two weeks.
[/private]

## 2026-04-14 - Lingering Recovery Debt
energy: 2/5
Still feeling the hangover from March's churn, though trimming one recurring sync helped slightly. #recovery

## 2026-05-16 - Trail Reset Worked Wonders
energy: 5/5
Saturday solo hike in the hills completely recharged my clarity. Came back Monday focused and calm despite a full sprint. #hike #recovery

## 2026-06-18 - Mid-Year Reflection
energy: 3/5
Good shipping rhythm on the core API, though cross-team review queues remain noisy. #shipping

[private]
Transferred $3,200 family bridge loan to cousin Maya for moving deposit; agreed on December repayment schedule.
[/private]

## 2026-07-09 - Turning Point Scope Reset
energy: 4/5
Big pivot: moved off fragmented maintenance work onto a single-track platform initiative. Immediate breakthrough in clarity and calm. #pivot #focus

## 2026-08-21 - Deep Work Returns
energy: 5/5
Best week of the year so far. Zero Monday meetings, steady flow, shipped milestone two on schedule and felt proud and balanced. #flow #deepwork

## 2026-09-12 - Reading & Recovery Habit
energy: 4/5
Two-hour Sunday reading block and a morning ridge hike kept energy steady even as Q4 launch prep heated up. #hike #reading

## 2026-10-19 - Launch Week Fatigue
energy: 2/5
Launch crunch brought back-to-back war-room calls and late night QA runs. Stressed and drained, though the team stayed supportive. #launch #crunch

## 2026-11-15 - Calm After Launch
energy: 4/5
Rested after turning off Slack on weekends. Proud we launched cleanly and immediately restored deep work blocks. #rested #win

## 2026-12-08 - Closing the Loop
energy: 4/5
Balanced wrap-up. Writing the year-end memo gave me real clarity on protecting mornings and keeping scope single-track. #clarity
`;

export const FULL_YEAR_CALENDAR_ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//ChronicleLedger//Demo//EN
BEGIN:VEVENT
UID:evt-2026-01-deep
DTSTART:20260114T090000Z
DTEND:20260114T120000Z
SUMMARY:Deep Work: Architecture Memo
CATEGORIES:focus,deepwork
DESCRIPTION:Uninterrupted morning focus block.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-03-sync-1
DTSTART:20260303T100000Z
DTEND:20260303T130000Z
SUMMARY:Back-to-Back Billing Migration War Room
CATEGORIES:meeting
DESCRIPTION:Three hours of status calls and scope creep triage.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-03-sync-2
DTSTART:20260309T130000Z
DTEND:20260309T170000Z
SUMMARY:Cross-Team Alignment Marathon
CATEGORIES:meeting
DESCRIPTION:Fragmented afternoon meetings with no buffer.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-03-sync-3
DTSTART:20260317T090000Z
DTEND:20260317T133000Z
SUMMARY:Urgent Architecture Re-review
CATEGORIES:meeting
DESCRIPTION:Repeated context-switch session during crunch week.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-03-therapy
DTSTART:20260320T180000Z
DTEND:20260320T190000Z
SUMMARY:Private Therapy Check-In Dr Patel
CLASS:PRIVATE
CATEGORIES:health
DESCRIPTION:Biweekly confidential counseling session.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-05-hike
DTSTART:20260516T080000Z
DTEND:20260516T113000Z
SUMMARY:Solo Ridge Hike Recovery Block
CATEGORIES:recovery,hike
DESCRIPTION:Screen-free restorative hike in the pine reserve.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-06-dental
DTSTART:20260611T140000Z
DTEND:20260611T153000Z
SUMMARY:Confidential Dental Crown Procedure
CLASS:CONFIDENTIAL
CATEGORIES:health
DESCRIPTION:Oral surgery follow-up appointment.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-07-reset
DTSTART:20260708T090000Z
DTEND:20260708T100000Z
SUMMARY:Scope Reset with Director
CATEGORIES:planning
DESCRIPTION:Agreed to move onto single-track platform initiative.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-08-deep
DTSTART:20260818T090000Z
DTEND:20260818T123000Z
SUMMARY:Deep Work: Platform Core Engine
CATEGORIES:focus,deepwork
DESCRIPTION:Protected morning flow block.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-09-hike
DTSTART:20260912T083000Z
DTEND:20260912T110000Z
SUMMARY:Morning Trail Hike & Reading
CATEGORIES:recovery,hike
DESCRIPTION:Offline reset before Q4 launch sprint.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-10-war-1
DTSTART:20261013T100000Z
DTEND:20261013T140000Z
SUMMARY:Launch Readiness War Room
CATEGORIES:meeting
DESCRIPTION:Back-to-back release triage calls.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-10-war-2
DTSTART:20261020T130000Z
DTEND:20261020T170000Z
SUMMARY:Hotfix Escalation Calls
CATEGORIES:meeting
DESCRIPTION:Late night QA and stakeholder updates.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-11-interview
DTSTART:20261104T160000Z
DTEND:20261104T170000Z
SUMMARY:Confidential External Advisory Screen
CLASS:PRIVATE
CATEGORIES:career
DESCRIPTION:Private exploratory chat with external startup founder.
END:VEVENT
BEGIN:VEVENT
UID:evt-2026-11-rest
DTSTART:20261121T100000Z
DTEND:20261121T120000Z
SUMMARY:Weekend Reading & Unplugged Walk
CATEGORIES:recovery
DESCRIPTION:Restorative post-launch recharge block.
END:VEVENT
END:VCALENDAR`;

export const FULL_YEAR_EXPENSES_CSV = `date,category,merchant,amount,currency,notes,privacy
2026-01-19,books,HarborBooks,34.50,USD,systems design reading,public
2026-02-11,coffee,NorthRoast,18.20,USD,morning coworking,public
2026-03-06,delivery,LateNightEats,52.80,USD,crunch week dinner after 9pm,public
2026-03-11,rideshare,CityCab,41.40,USD,late night office commute,public
2026-03-18,delivery,QuickBite,48.90,USD,skipped cooking during billing churn,public
2026-03-24,rideshare,CityCab,39.00,USD,exhausted post-war-room ride,public
2026-04-02,health_private,OakClinic,240.00,USD,#private follow-up cardiology labs,private
2026-04-17,groceries,GreenMarket,82.10,USD,normal meal prep,public
2026-05-16,outdoors,TrailPass,22.00,USD,solo hike park entry,public
2026-06-15,software,CloudHost,29.00,USD,sandbox test env,public
2026-07-12,books,HarborBooks,28.00,USD,focus habits paperback,public
2026-08-22,groceries,GreenMarket,76.40,USD,steady home cooking routine,public
2026-09-14,outdoors,CampGear,45.00,USD,trail flask for hikes,public
2026-10-14,delivery,LateNightEats,58.60,USD,launch crunch takeout,public
2026-10-18,delivery,NoodleExpress,44.20,USD,late night QA sprint,public
2026-10-22,rideshare,CityCab,37.80,USD,after-hours launch call,public
2026-10-28,advisory_private,SterlingWealth,350.00,USD,#private estate tax consultation,private
2026-11-16,coffee,NorthRoast,16.50,USD,calm wrap-up morning,public
2026-12-05,gifts,PaperHouse,64.00,USD,team thank-you cards,public`;

export const FULL_YEAR_PROJECT_LOG_JSON = JSON.stringify(
  [
    {
      date: '2026-01-20',
      project: 'Architecture Memo',
      title: 'Published V2 Platform Spec',
      status: 'shipped',
      summary: 'Clean single-track delivery with steady flow.',
      hours: 14,
      energy: 4,
      tags: ['focus', 'shipped'],
    },
    {
      date: '2026-03-14',
      project: 'Billing Migration',
      title: 'Repeated Scope Creep Re-plan',
      status: 'churn',
      summary: 'Third requirement change caused heavy context-switch churn and blocked QA.',
      hours: 26,
      energy: 1,
      tags: ['crunch', 'blocked', 'scope-creep'],
    },
    {
      date: '2026-04-08',
      project: 'Billing Migration',
      title: 'Stabilization Patch',
      status: 'recovering',
      summary: 'Cleared backlog after tough March crunch.',
      hours: 18,
      energy: 2,
      tags: ['recovery'],
    },
    {
      date: '2026-07-11',
      project: 'Platform Core',
      title: 'Single-Track Ownership Transition',
      status: 'pivot',
      summary: 'Dropped two side committees to focus on core platform reliability.',
      hours: 12,
      energy: 4,
      tags: ['pivot', 'clarity'],
    },
    {
      date: '2026-08-25',
      project: 'Platform Core',
      title: 'Milestone 2 Shipped Early',
      status: 'shipped',
      summary: 'Protected mornings produced breakthrough velocity and proud team demo.',
      hours: 16,
      energy: 5,
      tags: ['flow', 'shipped'],
    },
    {
      date: '2026-10-21',
      project: 'Platform Launch',
      title: 'GA Launch Hotfix Week',
      status: 'crunch',
      summary: 'Stressed launch push with back-to-back calls and late night verification.',
      hours: 24,
      energy: 2,
      tags: ['launch', 'crunch'],
    },
    {
      date: '2026-11-18',
      project: 'Platform Launch',
      title: 'Post-Launch Reliability Win',
      status: 'shipped',
      summary: 'Zero critical regressions; team recovered calmly.',
      hours: 10,
      energy: 4,
      tags: ['win', 'balanced'],
    },
  ],
  null,
  2,
);

export const FULL_YEAR_RETRO_MD = `## 2026-03-31 - Q1 Retrospective
energy: 2/5
I felt constantly behind and had no time for recovery during Q1. Too many unplanned status calls disrupted every week and drove burnout. #retro #meetings

## 2026-06-30 - Q2 Retrospective
energy: 3/5
Still convinced I had no time for recovery outside sprints, yet looking back I felt sharpest right after disconnecting on weekends. #retro

## 2026-09-30 - Q3 Retrospective
energy: 4/5
Moving to single-track ownership in July was the decisive turning point. Energy and shipping clarity both climbed noticeably. #retro #pivot

## 2026-12-15 - Q4 Retrospective
energy: 4/5
Launch crunch in October echoed March's drain pattern, proving I need an explicit meeting cap and delivery/rideshare fatigue warning trigger next year. #retro #guardrail
`;
