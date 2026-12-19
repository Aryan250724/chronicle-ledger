export const PRIVACY_EDGE_PUBLIC_JOURNAL = `## 2026-06-04 - Public Release Prep
energy: 3/5
Focused on API schema cleanup and documentation. Steady progress with manageable calendar load. #engineering

[private]
Oakridge Mortgage Dispute with broker contact alex.broker@example-mail.com and phone 555-234-8910 caused huge stress this month. Account 4111-2222-3333-4444 flagged during underwriting.
[/private]

## 2026-06-19 - Workshop Feedback
energy: 4/5
Facilitated an internal testing workshop and felt energized by clear team wins. #workshop
`;

export const PRIVACY_EDGE_FRONTMATTER_PRIVATE = `---
private: true
date: 2026-06-22
tags: [personal, legal]
---
## 2026-06-22 - Oakridge Mortgage Dispute Mediation
energy: 1/5
Exhausted after confidential legal mediation over Oakridge Mortgage Dispute settlement terms. Do not share externally.
`;

export const PRIVACY_EDGE_CALENDAR_ICS = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//ChronicleLedger//PrivacyEdge//EN
BEGIN:VEVENT
UID:evt-priv-june-01
DTSTART:20260610T100000Z
DTEND:20260610T113000Z
SUMMARY:Architecture Guild Demo
CATEGORIES:engineering
DESCRIPTION:Public engineering knowledge-sharing demo.
END:VEVENT
BEGIN:VEVENT
UID:evt-priv-june-02
DTSTART:20260622T150000Z
DTEND:20260622T170000Z
SUMMARY:Oakridge Mortgage Dispute Attorney Call
CLASS:PRIVATE
CATEGORIES:legal
DESCRIPTION:Confidential settlement negotiation session.
END:VEVENT
END:VCALENDAR`;

export const PRIVACY_EDGE_EXPENSES_CSV = `date,category,merchant,amount,currency,notes,privacy
2026-06-05,software,DevTools,19.00,USD,local linter license,public
2026-06-23,legal_private,HarringtonLaw,1450.00,USD,#private retainer for Oakridge Mortgage Dispute,private
2026-06-25,health_check,CityLabs,85.00,USD,clinic invoice emailed to patient@example.org,public`;
