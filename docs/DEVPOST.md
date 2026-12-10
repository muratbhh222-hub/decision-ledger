# Devpost submission: Decision Ledger

Copy each block into the matching Devpost field. Lines in `[brackets]` still need a real link. The installation link: developer console > Decision Ledger > Distribution > copy icon next to "Installation link". Rules check and open items: `docs/SUBMISSION_CHECK.md`.

---

## Project name

Decision Ledger

## Elevator pitch (max 200 characters)

Your team's memory for "why did we decide that?" Decision Ledger catches decisions in Jira comments and warns you before a new issue quietly undoes one.

---

## About the project

### The problem

Every team has had this meeting: someone proposes moving to a different database, everyone nods, and two weeks later a senior engineer remembers that the team ruled that out months ago, for a good reason that nobody wrote down anywhere findable.

The reason *was* written down. It sits in a Jira comment on an issue nobody will ever open again. Jira holds a team's decisions, but nothing reads them back. Decision logs and ADR templates exist, but they need someone to fill them in and keep them current, so most teams don't.

**Who it's for:** software teams that already discuss and decide in Jira comments. New team members who ask "why is it like this?", leads who don't want to re-argue settled questions, and anyone about to open a ticket that undoes an earlier call.

Decision Ledger reads those comments back, with no extra process.

### What it does

**1. Catches decisions as they are written.** A Forge trigger reads every new or edited Jira comment. Sentences such as "Decision: …", "We decided …", "We agreed to …", "Let's go with …" or German "Wir haben entschieden …" are stored with the reason, the author, the date and the issue key. No form and no template: people write the way they already do.

It ignores ordinary chatter, questions ("have we decided?") and negations ("not decided yet"). Edit the decision out of a comment, or delete the comment, and it leaves the ledger too. A decision captured by mistake can also be removed from the panel with one click.

**2. Warns before you undo a decision.** Open any issue and the Decision Ledger panel lists earlier decisions in the same project that this issue touches. An issue called "Move billing data to MongoDB" shows a warning: *DEV-1 decided on Postgres because billing needs joins across invoices and customers.*

**3. Gives other agents the same memory.** `find-decisions`, `check-conflicts` and `log-decision` are reusable Rovo actions, and the same three tools are exposed through the Atlassian MCP server (`rovo:mcp`). So any agent can ask the ledger "was this already decided?" before it suggests a change. Tested with Claude Code as an outside MCP client: asked whether moving billing data to MongoDB was already decided, it called `check-conflicts` and got DEV-1 back with the reason.

**4. Answers "why?" in Rovo.** The app ships a Decision Ledger Rovo agent that uses those actions to answer questions like "Why are we on Postgres?". Its prompt tells it to quote the decision, the reason and the issue key, and to say plainly when nothing was recorded instead of guessing. (Our demo site has no Rovo chat, so the video shows the same actions called over MCP instead.)

**5. Respects Jira permissions.** The ledger is stored per app, but answers are not shared blindly: Rovo and MCP only return decisions from projects the person asking can browse in Jira. The check runs as that user. If it can't be made, nothing is shown.

**6. Backfills old issues.** "Scan comments" in the panel reads an issue's existing comments and records past decisions. "Log a decision" records one made in a meeting and leaves a note on the issue so everyone sees it.

### By the numbers

- 2 Jira triggers (comment created or edited, comment deleted), 1 issue panel with 4 actions (view, scan, log, remove)
- 3 reusable Rovo actions, 1 Rovo agent, 1 MCP server exposing the same 3 tools
- 10 decision patterns in English and German, plus negation and question filters
- 38 unit tests, including the full comment → store → edit/delete → answer → conflict → access-filter flow
- 3 permission scopes (`read:jira-work`, `write:jira-work`, `storage:app`) and 0 external domains

### How we built it

Decision Ledger is a Forge app on Node 24:

- **Jira triggers** `avi:jira:commented:issue` (new and edited comments, with `ignoreSelf`) and `avi:jira:deleted:comment`. The event does not always carry the comment body, so the app loads the comment through the Jira REST API when it is missing.
- **Forge storage (KVS)** with keys `decision:<PROJECT>:<ISSUE>:<id>`, so a project or a single issue can be read with one prefix query. A comment's decision keeps a stable id, so editing a comment updates its entry instead of adding a second one.
- **Jira issue panel** in UI Kit (native render), with a resolver for the view, scan, log and remove actions.
- **Rovo agent** with three Rovo actions (two `GET`, one `CREATE`) and a prompt that forbids inventing reasons.
- **Rovo MCP server** (`rovo:mcp`) exposing the same three actions as MCP tools, with `app.rovo` metadata for discovery.
- **Permission check** per call: the actions read the caller's browsable projects with `asUser()` and filter decisions before anything is returned.

All detection and matching logic lives in `src/core` as pure functions without Forge imports. Forge and Jira sit behind one small port, so the whole flow runs in unit tests against an in-memory version: 38 tests.

Nothing leaves Atlassian. The app calls no external services and no LLM of its own, and stores data only in Forge storage. Rovo does the language work.

I built it solo, pair-programming with Claude as my coding agent.

### Challenges we ran into

- **Comment events without text.** The first live comments were never stored. The trigger log showed that the event arrived without the comment body, so the app now fetches the comment by id. A unit test covers that path.
- **Telling decisions from talk.** "We decided" and "have we decided?" share the same words. The detector works sentence by sentence, skips questions and negations, and pulls the reason from "because / since / weil" or from a following "Reason:" sentence.
- **Not leaking decisions.** Forge storage belongs to the app, not the user, so a naive agent would answer from every project. The actions now check which projects the caller can browse, as that user, and fail closed.
- **Warnings people don't learn to ignore.** A warning on every issue is noise. The panel only warns when an issue shares at least two content words with an earlier decision, so one common word like "api" doesn't flag half the backlog.
- **Keeping it honest.** An assistant that invents a plausible reason for a decision is worse than none. The actions only return stored records, and they say when nothing was recorded.

### Accomplishments that we're proud of

- It works on a live Jira site: new comments are stored, editing the decision out removes it, deleting the comment removes it, and DEV-3 shows the Postgres warning from DEV-1.
- An agent outside Atlassian (Claude Code) asked the ledger over MCP and got the right decision back, running with the user's own Jira permissions.
- Decision detection in two languages, English and German.
- The core logic is fully testable without Forge.

### What we learned

Forge makes the platform part small: trigger, storage, panel, agent and MCP server are a few lines of manifest each. The real work is in the product questions. What counts as a decision? When should a warning appear, and when is it noise? What should an agent refuse to say?

### Known limits

- Conflict matching compares content words. It catches "Move billing data to MongoDB" against a Postgres decision about billing, but it does not understand meaning, so a proposal worded completely differently can slip through.
- Detection covers English and German phrasing. Other languages are not recognised yet.
- "Scan comments" reads the first 100 comments of an issue.
- The Rovo agent is built and deployed, but our demo site has no Rovo chat, so we could not show it in a chat. The actions it uses were tested live over MCP.

### What's next for Decision Ledger

- Marking a decision as replaced when the team deliberately overturns it, so the history stays readable.
- Smarter conflict matching beyond shared keywords.
- A Confluence macro that lists a project's decisions as a living decision log.
- A Marketplace listing.

---

## Built with

forge, jira, rovo, mcp, typescript, react, ui-kit, node.js, vitest

## Category and bonus prizes

- **Category:** Apps for Software Teams
- **Bonus:** Best app with Atlassian MCP
- **Bonus:** Best Agents - Rovo/Assignable agents

### Bonus write-up: Best app with Atlassian MCP

The `rovo:mcp` module `decision-ledger-mcp` exposes three tools through the Atlassian MCP server: `find-decisions` (what did we decide about X, and why?), `check-conflicts` (does this proposal touch an earlier decision?) and `log-decision` (record a decision on an issue). An outside agent can check the team's past decisions before it drafts a ticket or a change. The video shows this with Claude Code: asked whether moving billing data to MongoDB was already decided, it calls `check-conflicts` and gets DEV-1 back with the reason. Every call checks, as the signed-in user, which Jira projects that user can browse, and only returns decisions from those projects.

### Bonus write-up: Best Agents

Decision Ledger ships a `rovo:agent` (`decision-ledger-agent`) and three reusable `action` modules that other agents can invoke as tools: `find-decisions` and `check-conflicts` (`GET`) and `log-decision` (`CREATE`). The agent's prompt tells it to answer only from recorded decisions, quote the issue key and never invent a reason. The actions are written for reuse: any Rovo agent that plans work can call `check-conflicts` first. Our demo site has no Rovo chat, so the video shows the same actions being called by an outside agent over MCP.

## How it meets the technology requirement

Decision Ledger is a Forge app (Node 24 runtime) that integrates with Jira (two event triggers, an issue panel in UI Kit, the Jira REST API) and Rovo (a `rovo:agent` module, three `action` modules that other agents can call, and a `rovo:mcp` module that exposes them as MCP tools). It stores its data only in Forge storage on Atlassian's platform and calls no external domains.

---

## Testing instructions for judges

**Core features (no configuration needed):**

1. Install the app on a Jira Cloud site with this link: `[installation link: copy it from the developer console]`
2. Open any Jira issue and write a comment such as:
   *Decision: use Postgres instead of MongoDB because billing needs joins across invoices and customers.*
3. Open the **Decision Ledger** panel (app icon under the issue title). The decision appears with its reason, issue key and date.
4. Create a second issue in the same project called *Move billing data to MongoDB*. Its panel shows a warning that points to the Postgres decision.
5. Edit the comment from step 2 so it no longer states a decision, then reload the first issue's panel: the decision is gone. (Deleting the comment has the same effect.)
6. On an issue with older comments, click **Scan comments** to backfill past decisions. Use **Log a decision** in the panel to record one by hand; the app also posts a short note on the issue.

**MCP tools (optional, needs a site admin):**

7. In Atlassian Administration, open your site's connected apps, select **Decision Ledger** and allow its tools for external MCP clients.
8. Add the server to an MCP client, for example Claude Code:
   `claude mcp add --transport http decision-ledger https://mcp.atlassian.com/forge/ab46bc8b-f3ca-4e08-b7c8-b574f0048655`
   and sign in with your Atlassian account when the browser asks.
9. Ask: *I want to move our billing data to MongoDB. Ask decision-ledger first: was this already decided?* The client calls `check-conflicts` and returns the Postgres decision.

**Rovo (if your site has Rovo chat):**

10. In Rovo chat, pick the **Decision Ledger** agent and ask: *Why are we on Postgres?*

## Links

- Demo video (YouTube, public, under 5 minutes): `[link]`
- Source code (MIT): https://github.com/muratbhh222-hub/decision-ledger
