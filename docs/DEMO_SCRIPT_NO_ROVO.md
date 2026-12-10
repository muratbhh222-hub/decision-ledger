# Demo-Video ohne Rovo-Chat (Ziel 2:30, Pflicht unter 5 Min.)

Nimm dieses Skript, wenn der Rovo-Check zeigt, dass der Chat auf der Demo-Seite fehlt. Alles hier läuft
nachweislich auf decisionledger-demo.atlassian.net.

**Vorher (5 Min.):**
- Neues Issue **DEV-4** "Switch releases to daily deploys" anlegen, ohne Kommentar.
- Auf **DEV-2** im Panel prüfen: Steht "weekly releases on Tuesday" schon drin? Wenn ja, auf **Remove**
  klicken. Dann kann "Scan comments" sie im Video live wiederfinden.
- Browser auf 1080p, Zoom 110 %, Benachrichtigungen aus. Erst Bild aufnehmen, Ton danach drüber.

| Zeit | Bild | Text (Englisch, ruhig sprechen) |
|---|---|---|
| 0:00 | DEV-3 "Move billing data to MongoDB", Panel offen mit gelber Warnung | "This ticket wants to move billing to MongoDB. Decision Ledger already warns: the team decided on Postgres in DEV-1, and here's why." |
| 0:15 | Titel-Karte: "Decision Ledger. Your team's memory for why." | "Teams decide things in Jira comments every day, and then forget them. Decision Ledger remembers." |
| 0:25 | DEV-1 öffnen, Kommentar live tippen: *Decision: we agreed to keep invoices for ten years because German tax law requires it.* | "I write a decision the way I always would. No form, no template." |
| 0:45 | Panel neu laden, die Entscheidung erscheint mit Grund, Autor, Datum | "A Forge trigger caught it: the decision, the reason, who said it and when." |
| 1:00 | DEV-2 öffnen, "Scan comments" klicken, alte Entscheidung erscheint | "Old issues are covered too. One click reads past comments and backfills the decisions." |
| 1:20 | DEV-4 "Switch releases to daily deploys" öffnen, Panel zeigt Warnung mit der Release-Entscheidung aus DEV-2 | "A new idea, a few weeks later. Before anyone starts work, the panel points to the decision it would undo." |
| 1:40 | Im Panel "Log a decision" ausfüllen: *Freeze the public API until launch* / *Partners are integrating against it*, dann zum neuen Kommentar scrollen | "Decisions made in a meeting can be logged by hand. The app also leaves a note on the issue, so everyone sees it." |
| 2:00 | `manifest.yml` im Editor: `rovo:agent` und die drei Actions markieren | "Under the hood, the same ledger is a Rovo agent with three reusable actions: find decisions, check conflicts, log a decision. Any other agent can ask: was this already decided?" |
| 2:20 | Abschluss-Karte mit GitHub-Link | "Decision Ledger. Ship with confidence, not with amnesia." |

**Ehrlich bleiben:** In diesem Video sagen wir nicht, dass man Rovo im Chat fragen kann. Wir zeigen nur,
was wir live vorführen. Die Rovo-Module sind gebaut und deployed, das darf gesagt werden.

**Reihenfolge ist wichtig:** Erst Scan auf DEV-2 (1:00), dann DEV-4 (1:20). Die Warnung auf DEV-4 braucht
die Release-Entscheidung, die der Scan gerade zurückgeholt hat.

**Warum DEV-4 warnt:** Die Warnung erscheint, wenn Issue und Entscheidung mindestens zwei Wörter teilen.
"Switch releases to daily deploys" teilt "releases" und "daily" mit "weekly releases on Tuesday, because
support can't handle daily changes". Den Titel also genau so schreiben. Vor der Aufnahme einmal
durchklicken.
