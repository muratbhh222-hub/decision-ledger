# Rovo-Check (5 Minuten, Donnerstagabend)

Ziel: herausfinden, ob der Rovo-Chat auf decisionledger-demo.atlassian.net jetzt da ist. Davon hängt ab,
welches Video-Skript wir nehmen.

## So prüfst du

1. Öffne https://decisionledger-demo.atlassian.net/browse/DEV-3
2. Schau oben in die Leiste und rechts neben dem Suchfeld: Gibt es einen Knopf **"Rovo"** oder
   **"Ask Rovo"** oder ein Funken-Symbol?
3. Wenn nein: Öffne https://home.atlassian.com und schau links in der Seitenleiste nach **"Chat"**
   oder **"Rovo"**.
4. Wenn ein Chat aufgeht: Such die Agenten-Auswahl ("Agents" / "Browse agents") und darin
   **"Decision Ledger"**.
5. Frag den Agenten: **Why are we on Postgres?**

## Was das Ergebnis bedeutet

| Was du siehst | Video-Skript |
|---|---|
| Agent antwortet mit DEV-1 und "billing needs joins" | `DEMO_SCRIPT.md` (mit Rovo) |
| Chat da, aber kein Decision-Ledger-Agent | Screenshot schicken, ich prüfe die Installation |
| Kein Chat irgendwo | `DEMO_SCRIPT_NO_ROVO.md` (ohne Rovo-Chat) |

Klick dabei **nicht** auf "Get Rovo", "Try" oder irgendetwas mit Testversion oder Bezahlen. Das legt eine
neue Seite an und kann Kosten auslösen.

## Ein zweiter Punkt für später: der Jury-Link

Die Jury installiert die **Production**-Version über den Installationslink. Auf unserer Demo-Seite läuft
die **Development**-Version, Production ist noch auf keiner Seite getestet. Beide nutzen denselben Code,
das Risiko ist also klein. Ganz sicher wären wir mit einer zweiten kostenlosen Jira-Seite, auf der du den
Link einmal selbst ausprobierst. Das kostet 10 Minuten, ist aber nicht für Donnerstag nötig.
