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
| Agent sagt "Couldn't confirm which Jira projects you can see" | Neuer Berechtigungs-Check hakt: Screenshot schicken, ich fixe das |
| Kein Chat irgendwo | `DEMO_SCRIPT_NO_ROVO.md` (ohne Rovo-Chat) |

Klick dabei **nicht** auf "Get Rovo", "Try" oder irgendetwas mit Testversion oder Bezahlen. Das legt eine
neue Seite an und kann Kosten auslösen.

## Ein zweiter Punkt für später: der Jury-Link

Die Jury installiert die **Production**-Version über den Installationslink. Auf unserer Demo-Seite läuft
die **Development**-Version, Production ist noch auf keiner Seite getestet. Beide nutzen denselben Code,
das Risiko ist also klein. Ganz sicher wären wir mit einer zweiten kostenlosen Jira-Seite, auf der du den
Link einmal selbst ausprobierst. Das kostet 10 Minuten, ist aber nicht für Donnerstag nötig.

## MCP-Test (für den zweiten Bonus, 10 Minuten)

Seit 10.12. gibt Decision Ledger seine drei Tools auch als MCP-Server frei. Damit kann sogar Claude Code die
Entscheidungen abfragen. Das wäre die stärkste Szene fürs Video ("ein fremder Agent fragt: wurde das schon
entschieden?").

1. **Du** (Admin-Einstellung): https://admin.atlassian.com > Apps > Sites > decisionledger-demo >
   Connected apps > Decision Ledger > Tools für externe MCP-Clients einschalten.
2. **Ich** trage den Server in Claude Code ein:
   `claude mcp add --transport http decision-ledger https://mcp.atlassian.com/forge/ab46bc8b-f3ca-4e08-b7c8-b574f0048655`
3. **Du** bestätigst den Atlassian-Login im Browser (OAuth-Fenster, Seite decisionledger-demo wählen).
4. Ich frage über MCP: "Why are we on Postgres?" Kommt DEV-1 zurück, ist der MCP-Bonus belegt.

## Ergebnis 10.12.2026

Von Claude im Browser geprüft: Kein Rovo-Knopf in Jira (DEV-3), kein Chat und kein Rovo auf home.atlassian.com.
Video also nach `DEMO_SCRIPT_NO_ROVO.md`. Der asUser-Filter lässt sich damit nur über MCP prüfen: erst der
MCP-Test oben, dann Production neu deployen.
