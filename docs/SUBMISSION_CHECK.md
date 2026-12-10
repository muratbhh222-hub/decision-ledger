# Codegeist 2026: Abgabe-Check für Decision Ledger

Stand: 10.12.2026. Quelle der Regeln: https://codegeist2026.devpost.com/rules und die Übersicht
https://codegeist2026.devpost.com/ (Achtung: `codegeist.devpost.com` ohne 2026 ist noch die Seite von 2024
mit alten Regeln und alten Bonus-Kategorien).

**Deadline:** Dienstag 22.12.2026, 12:00 Uhr Pacific = **21:00 Uhr deutscher Zeit**. Nach der Deadline lässt
sich an der Abgabe nichts mehr ändern. Eigenes Ziel: Entwurf auf Devpost bis 19.12.

Status: **erledigt** = im Repo oder live belegt · **fehlt** = noch nicht da · **Murat muss** = nur Murat kann es tun

## 1. Pflicht-Anforderungen (aus den Regeln)

| # | Anforderung (Regeln, Abschnitt 4) | Status | Beleg / was zu tun ist |
|---|---|---|---|
| 1 | Forge-App, die mit mindestens einem Atlassian-Produkt arbeitet (Jira, Confluence, JSM, Bitbucket, Teamwork Graph, Rovo) | erledigt | `manifest.yml`: Jira-Trigger (Z. 103, 109), Jira-Issue-Panel (Z. 111), Rovo-Agent (Z. 10), drei Actions (Z. 25), `rovo:mcp` (Z. 2) |
| 2 | Läuft auf Forge | erledigt | `manifest.yml` Z. 157 `nodejs24.x`, App-ID im Manifest |
| 3 | Neu gebaut oder nach dem 27.10.2026 auf Forge neu gebaut | erledigt | Ganzer Git-Verlauf liegt im Dezember 2026 (`git log`) |
| 4 | Eine Kategorie wählen | erledigt | "Apps for Software Teams" (`docs/DEVPOST.md`) |
| 5 | Installationslink, mit dem die Jury die App auf ihrer Testseite installieren kann | **Murat muss** | developer.console.atlassian.com > Decision Ledger > Distribution > Installationslink kopieren und in `DEVPOST.md` unter "Testing instructions" und in das Devpost-Feld einsetzen. Production ist seit 10.12. deployt (Major 2, mit MCP). |
| 6 | App muss sich über den Link wirklich installieren lassen und "consistently" laufen | **fehlt** (Test) | Production wurde noch auf keiner Seite installiert, nur Development auf decisionledger-demo. **Murat muss:** zweite kostenlose Jira-Seite anlegen, Link dort einmal installieren, Kommentar schreiben, Panel prüfen (10 Min.). |
| 7 | App muss so funktionieren wie im Video und Text beschrieben | erledigt (mit Auflage) | Text in `DEVPOST.md` behauptet nur, was der Code tut und was live getestet ist. Rovo-Chat wird nicht als live gezeigt (siehe Risiko 2). |
| 8 | Alle Anleitungen für die Jury, inklusive jeder Konfiguration | erledigt | `DEVPOST.md` "Testing instructions": Kernfunktionen ohne Konfiguration, MCP mit Admin-Schalter und Server-URL beschrieben |
| 9 | Textbeschreibung der Funktionen | erledigt | `DEVPOST.md` "About the project" |
| 10 | Erklären, wie das Projekt die Technologie-Anforderung erfüllt | erledigt | `DEVPOST.md` "How it meets the technology requirement" |
| 11 | Kategorie und Bonus wählen, Bonus-Text liefern | erledigt (Text) / **Murat muss** (Formular) | Bonus-Texte in `DEVPOST.md`. Im Devpost-Formular ankreuzen macht Murat. |
| 12 | Demo-Video unter 5 Minuten, **öffentlich auf YouTube** (andere Plattformen sind 2026 nicht erlaubt) | **fehlt** / **Murat muss** | Skript fertig: `docs/DEMO_SCRIPT_NO_ROVO.md` (Ziel 2:50, mit MCP-Szene). Aufnehmen, auf YouTube "Öffentlich" stellen, nicht "Nicht gelistet". |
| 13 | Video zeigt die App laufend und die Bonus-Details | erledigt (Skript) | Skript zeigt Panel, Trigger, Scan, Warnung, Log und die MCP-Szene mit Claude Code |
| 14 | Keine fremde Musik oder fremde Marken im Video ohne Erlaubnis | **Murat muss** | Keine Musik oder nur lizenzfreie. Claude-App und Jira kommen als Bildschirmaufnahme vor, das ist Produkt-Demo, keine Werbung. |
| 15 | Alles auf Englisch | erledigt (Text) / **Murat muss** (Video) | `DEVPOST.md` ist englisch, Sprechtext im Skript ist englisch |
| 16 | Eigene Arbeit, Rechte beim Einreicher, Open-Source-Lizenzen eingehalten | erledigt | `LICENSE` (MIT). Nur offizielle `@forge/*`-Pakete, React, Vitest (`package.json`) |
| 17 | Teilnahme: volljährig, kein Sanktionsland, nicht bei Atlassian/Devpost angestellt | erledigt | Murat 22, Deutschland, arbeitet nicht bei Atlassian oder Devpost |
| 18 | Repo öffentlich | erledigt (freiwillig) | https://github.com/muratbhh222-hub/decision-ledger. Die Regeln verlangen kein öffentliches Repo, es hilft aber bei "Technological Implementation". |
| 19 | Auf Devpost abschicken, nicht nur als Entwurf speichern | **Murat muss** | Bis 22.12. 21:00. Ein Entwurf zählt nicht als Abgabe. |

## 2. Bonus-Preise 2026

Wichtig aus den Regeln: **Eine Abgabe kann höchstens einen Hauptpreis und einen Bonus gewinnen.** Beide
Bonus-Kategorien anzukreuzen schadet nicht, aber das Video sollte den Bonus tragen, den wir live zeigen
können. Das ist MCP.

| Bonus (2026) | Bedingung laut Regeln | Status | Beleg |
|---|---|---|---|
| **Best app with Atlassian MCP** ($1.500, 6×) | Forge-App, die Tools über den Atlassian-MCP-Server mit dem Modul `rovo:mcp` anbietet | erledigt, **live getestet** | `manifest.yml` Z. 2-8. Am 10.12. hat Claude Code über MCP `check-conflicts` mit "Move billing data to MongoDB" aufgerufen und DEV-1 zurückbekommen. Getestet mit der Development-Version auf der Demo-Seite. |
| **Best Agents - Rovo/Assignable agents** ($1.500, 6×) | Forge-App mit `rovo:agent` **oder** wiederverwendbaren `rovo:action`-Modulen, die andere Agenten als Tool aufrufen | erledigt (Code), **nicht live im Rovo-Chat gezeigt** | `manifest.yml` Z. 10 (Agent), Z. 25-95 (drei Actions). Die Actions selbst sind über MCP live aufgerufen worden. Den Agenten im Rovo-Chat konnten wir nicht testen: Die Demo-Seite hat keinen Rovo-Chat (Check vom 10.12., `docs/ROVO_CHECK.md`). |
| Best apps with Teamwork Graph integration | Daten in den Teamwork Graph schreiben oder aus der TWG-API lesen | nicht beansprucht | Code nutzt den Teamwork Graph nicht. Nicht ankreuzen. |
| Best Marketplace published app | Im Marketplace veröffentlicht oder zur Listung eingereicht, mit Link | nicht beansprucht | Kein Listing. Nicht ankreuzen. (Möglich, aber Marketplace-Review dauert und braucht Partner-Account.) |
| "Runs on Atlassian" | 2026 **keine** Bonus-Kategorie mehr (war 2024 eine) | trotzdem erfüllt, als Argument nutzbar | `manifest.yml` hat keine `permissions.external`, kein `fetch` im Code, Daten nur in Forge KVS (`src/storage.ts`). Steht als Vertrauens-Argument im Text, nicht als Bonus. |

## 3. Bewertung (Stage Two, alle fünf Kriterien gleich gewichtet)

Stage One ist bestanden/nicht bestanden: passt das Projekt zum Thema und nutzt es die geforderten APIs.
Das ist klar erfüllt (Forge + Jira + Rovo + MCP).

| Kriterium | Was die Jury fragt | Wo wir stark sind | Wo wir schwach sind |
|---|---|---|---|
| Technological Implementation | Echte, nicht-triviale App, kein einzelner fest verdrahteter Demo-Pfad | 2 Trigger, Panel mit 4 Aktionen, 3 Actions, MCP, Rechte-Prüfung als Nutzer, 38 Tests, Kernlogik ohne Forge testbar | Konflikt-Erkennung ist Wort-Überschneidung (mind. 2 gemeinsame Wörter), keine Semantik |
| Design | Vollständiges, stimmiges Produkt statt Proof of Concept | Erfassen, Warnen, Nachtragen, Löschen, Fragen: ein geschlossener Kreis | Panel ist schlichtes UI Kit, keine eigene Übersichtsseite pro Projekt |
| Potential Impact | Glaubwürdiger Fall: echtes Problem, echte Zielgruppe, Lösung adressiert es nachweislich | Klare Zielgruppe (Software-Teams, die in Jira-Kommentaren entscheiden), Demo zeigt den Moment, in dem die Warnung hilft | Keine Nutzerzahlen oder Interviews. Im Text keine erfundenen Statistiken. |
| Innovation/Idea | Wie neu ist die Idee, unterscheidet sie sich von Bestehendem | Entscheidungen werden aus normalen Kommentaren gelesen, ohne Formular; Warnung beim Anlegen des Gegen-Tickets; dieselben Tools für fremde Agenten | Entscheidungs-Logs (ADR) gibt es als Konzept schon. Unterschied klar sagen: kein Template, keine Pflege. |
| Presentation | Video zeigt Ende-zu-Ende, Pitch sagt Problem, Zielgruppe, Nutzen | Skript startet mit der Warnung (stärkstes Bild zuerst) | Video gibt es noch nicht |

## 4. Was am 10.12. live belegt ist

- Kommentar mit Entscheidung wird gespeichert, Entscheidung aus Kommentar wegeditiert = aus dem Ledger weg,
  Kommentar gelöscht = aus dem Ledger weg (Demo-Seite, Development-Version).
- DEV-3 "Move billing data to MongoDB" zeigt im Panel die Warnung zu DEV-1.
- MCP: Claude Code fragt `check-conflicts`, bekommt DEV-1 mit Grund. Läuft als der angemeldete Nutzer.
- Production: am 10.12. deployt, Major-Version 2, mit MCP-Modul. **Noch auf keiner Seite installiert.**
- Rovo-Chat: auf der Demo-Seite nicht vorhanden. Agent darum nie im Chat getestet.

**Am 10.12. korrigiert:** Das Panel zeigt Entscheidung, Grund, Issue-Key und Datum, aber **nicht den Autor**
(die Account-ID wird nur gespeichert, `src/frontend/index.tsx` Z. 30-50). Testing instructions und der
Sprechtext bei 0:45 in `DEMO_SCRIPT_NO_ROVO.md` sagten "author" / "who said it". Beides ist jetzt raus.
Ebenso "runs as me" in der MCP-Szene: Gelesen wird als App, nur die Projekt-Prüfung läuft als Nutzer.

## 5. Top-Risiken

1. **Production-Link nie selbst installiert.** Die Jury installiert Production, getestet ist nur
   Development. Fällt die Installation oder der Trigger bei der Jury aus, ist "must be capable of being
   successfully installed" verletzt. Gegenmittel: zweite kostenlose Jira-Seite, Link dort einmal komplett
   durchspielen (Kommentar, Panel, Scan, Warnung).
2. **Rovo-Agent ist nur Code, nicht live gezeigt.** Der Best-Agents-Bonus verlangt, dass das Video die
   Bonus-Details zeigt. Den Agenten im Chat können wir nicht zeigen. Gegenmittel: MCP als Haupt-Bonus führen
   (live belegt), Best Agents über die wiederverwendbaren Actions begründen, die im Video ein fremder Agent
   aufruft. Text sagt ehrlich, dass der Rovo-Chat auf unserer Seite fehlte.
3. **MCP braucht bei der Jury einen Admin-Schalter.** Ohne "Tools für externe MCP-Clients einschalten" in
   admin.atlassian.com sieht die Jury keine MCP-Tools. Steht jetzt in den Testing instructions. Ob die
   Server-URL mit der Production-Installation genauso funktioniert, ist ungetestet (nur Development).

## 6. Nur Murat kann

- [ ] Installationslink aus der Developer Console kopieren und in `DEVPOST.md` + Devpost-Feld einsetzen
- [ ] Link auf einer zweiten, frischen Jira-Seite installieren und durchklicken
- [ ] Video nach `docs/DEMO_SCRIPT_NO_ROVO.md` aufnehmen, auf YouTube **öffentlich** hochladen, Link einsetzen
- [ ] Devpost-Formular ausfüllen: Kategorie "Apps for Software Teams", Bonus "Best app with Atlassian MCP"
      und "Best Agents", Texte aus `DEVPOST.md`, Repo-Link
- [ ] Entwurf bis 19.12., **abschicken** bis spätestens 22.12. 21:00
