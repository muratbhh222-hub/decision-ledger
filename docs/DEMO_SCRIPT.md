# Demo-Video (unter 5 Min., Ziel 2:30)

Vorbereitung auf der Dev-Site decisionledger-demo.atlassian.net: Projekt **DEV** (Billing Platform) mit drei Issues, schon angelegt. Kommentare erst nach `forge install` schreiben, damit der Trigger sie live erfasst.
- DEV-1 "Billing database" mit Kommentar: *Decision: use Postgres instead of MongoDB because billing needs joins across invoices and customers.*
- DEV-2 "Release cadence" mit Kommentar: *Let's go with weekly releases on Tuesday. Reason: support can't handle daily changes.*
- DEV-3 "Move billing data to MongoDB for flexibility" (neu, ohne Kommentar)

| Zeit | Bild | Text (Englisch, ruhig sprechen) |
|---|---|---|
| 0:00 | DEV-3 offen, Panel sichtbar mit gelber Warnung | "This ticket wants to move billing to MongoDB. Decision Ledger already flags it: three weeks ago the team decided on Postgres, and here's why." |
| 0:15 | Titel-Karte | "Teams decide things in Jira comments every day, and forget them. Decision Ledger is the team's memory for why." |
| 0:25 | DEV-1: Kommentar live tippen "Decision: …" | "I write a decision the way I always would. No form, no template." |
| 0:45 | Panel aktualisieren, Entscheidung erscheint | "The Forge trigger picked it up: statement, reason, author, date." |
| 1:00 | Rovo-Chat: "Why are we on Postgres?" | "Now anyone can ask Rovo. The Decision Ledger agent answers from the record and links the issue. It never invents a reason." |
| 1:25 | Rovo: "Was anything decided about release days?" | "It works across the whole project." |
| 1:40 | Rovo: "Log that we freeze the API until launch, because partners are integrating" auf DEV-3 | "Decisions made in meetings can be logged by just telling Rovo." |
| 2:00 | Panel "Scan comments" auf einem alten Issue | "And for old issues, one click backfills past decisions." |
| 2:15 | Abschluss-Karte mit den drei Rovo-Actions | "The actions are reusable, so any other agent can ask: was this already decided? Decision Ledger. Ship with confidence, not with amnesia." |

Tipps: Bildschirm in 1080p, Browser-Zoom 110 %, keine Benachrichtigungen. Erst Bild aufnehmen, Ton danach drübersprechen.
