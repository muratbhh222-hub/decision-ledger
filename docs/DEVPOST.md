# Devpost submission: Decision Ledger

Copy each block into the matching Devpost field. Lines in `[brackets]` still need a real link. The installation link: developer console > Decision Ledger > Distribution > copy icon next to "Installation link".

---

## Project name

Decision Ledger

## Elevator pitch (max 200 characters)

Your team's memory for "why did we decide that?" Decision Ledger catches decisions in Jira comments and warns you before a new issue quietly undoes one.

---

## About the project

### Inspiration

Every team has had this meeting: someone proposes moving to a different database, everyone nods, and two weeks later a senior engineer remembers that the team ruled that out months ago, for a good reason that nobody wrote down anywhere findable.

The reason *was* written down. It sits in a Jira comment on an issue nobody will ever open again. Jira holds a team's decisions, but nothing reads them back.

Decision Ledger reads them back.

### What it does

**1. Catches decisions as they are written.** A Forge trigger reads every new or edited Jira comment. Sentences such as "Decision: …", "We decided …", "We agreed to …", "Let's go with …" or German "Wir haben entschieden …" are stored with the reason, the author, the date and the issue key. No form and no template: people write the way they already do.

It ignores ordinary chatter, questions ("have we decided?") and negations ("not decided yet"). Edit the decision out of a comment, or delete the comment, and it leaves the ledger too. A decision captured by mistake can also be removed from the panel with one click.

**2. Warns before you undo a decision.** Open any issue and the Decision Ledger panel lists earlier decisions in the same project that this issue touches. An issue called "Move billing data to MongoDB" shows a warning: *DEV-1 decided on Postgres because billing needs joins across invoices and customers.*

**3. Answers "why?" through Rovo.** The Decision Ledger Rovo agent answers questions like "Why are we on Postgres?" from the record. It quotes the decision, the reason and the issue key, and says plainly when nothing was recorded instead of guessing.

**4. Works for other agents too.** `find-decisions`, `check-conflicts` and `log-decision` are reusable Rovo actions. Any other agent can ask the ledger "was this already decided?" before it suggests a change. The same three tools are exposed through a Rovo MCP server (`rovo:mcp`), so custom agents in Rovo Studio and MCP clients outside Atlassian can call them too. Tested with Claude Code: asked over MCP whether moving billing data to MongoDB was already decided, it got DEV-1 back with the reason.

**5. Respects Jira permissions.** The ledger is stored per app, but answers are not shared blindly: Rovo and MCP only return decisions from projects the person asking can browse in Jira. The check runs as that user. If it can't be made, nothing is shown.

**6. Backfills old issues.** "Scan comments" in the panel reads an issue's existing comments and records past decisions. "Log a decision" records one made in a meeting.

### How we built it

Decision Ledger is a Forge app on Node 24:

- **Jira triggers** `avi:jira:commented:issue` (new and edited comments, with `ignoreSelf`) and `avi:jira:deleted:comment`. The event does not always carry the comment body, so the app loads the comment through the Jira REST API when it is missing.
- **Forge storage (KVS)** with keys `decision:<PROJECT>:<ISSUE>:<id>`, so a project or a single issue can be read with one prefix query.
- **Jira issue panel** in UI Kit (native render), with a resolver for the view, scan, log and remove actions.
- **Rovo agent** with three Rovo actions (two `GET`, one `CREATE`) and a prompt that forbids inventing reasons.
- **Rovo MCP server** (`rovo:mcp`) exposing the same three actions as MCP tools, with `app.rovo` metadata for discovery.
- **Permission check** per call: the actions read the caller's browsable projects with `asUser()` and filter decisions before anything is returned.

All detection and matching logic lives in `src/core` as pure functions without Forge imports. The full flow (comment event → store → edit/delete → answer → conflict check → access filter) runs in unit tests against an in-memory port: 38 tests.

Nothing leaves Atlassian. The app calls no external services and no LLM of its own; Rovo does the language work.

I built it solo, pair-programming with Claude as my coding agent.

### Challenges we ran into

- **Comment events without text.** The first live comments were never stored. The trigger log showed that the event arrived without the comment body, so the app now fetches the comment by id. A unit test covers that path.
- **Telling decisions from talk.** "We decided" and "have we decided?" share the same words. The detector works sentence by sentence, skips questions and negations, and pulls the reason from "because / since / weil" or from a following "Reason:" sentence.
- **Not leaking decisions.** Forge storage belongs to the app, not the user, so a naive agent would answer from every project. The actions now check which projects the caller can browse, as that user, and fail closed.
- **Keeping it honest.** An assistant that invents a plausible reason for a decision is worse than none. The agent only answers from stored records and says when nothing was recorded.

### Accomplishments that we're proud of

- It works on a live Jira site: new comments are stored, editing the decision out removes it, deleting the comment removes it, and DEV-3 shows the Postgres warning from DEV-1.
- Decision detection in two languages, English and German.
- The core logic is fully testable without Forge.

### What we learned

Forge makes the platform part small: trigger, storage, panel and agent are a few lines of manifest each. The real work is in the product questions. What counts as a decision? When should a warning appear? What should the agent refuse to say?

### What's next for Decision Ledger

- A Confluence macro that lists a project's decisions as a living decision log.
- Smarter conflict matching beyond shared keywords.
- Marking a decision as replaced when the team deliberately overturns it, so the history stays readable.
- A Marketplace listing.

---

## Built with

forge, jira, rovo, typescript, react, ui-kit, node.js, vitest

## Category and bonus prizes

- **Category:** Apps for Software Teams
- **Bonus:** Best Agents (Rovo agent `decision-ledger-agent` with the reusable Rovo actions `find-decisions`, `check-conflicts` and `log-decision`)
- **Bonus:** Best app with Atlassian MCP (`rovo:mcp` module `decision-ledger-mcp` exposing the same three tools)

## How it meets the technology requirement

Decision Ledger is a Forge app that integrates with Jira (comment trigger, issue panel, REST API) and Rovo (a `rovo:agent` module, three `action` modules that other agents can call, and a `rovo:mcp` module that exposes them as MCP tools). It stores its data in Forge storage on Atlassian's platform.

---

## Testing instructions for judges

1. Install the app on a Jira site with this link: `[installation link: copy it from the developer console]`
2. Open any Jira issue and write a comment such as:
   *Decision: use Postgres instead of MongoDB because billing needs joins across invoices and customers.*
3. Open the **Decision Ledger** panel (app icon under the issue title). The decision appears with its reason.
4. Create a second issue in the same project called *Move billing data to MongoDB*. Its panel shows a warning that points to the Postgres decision.
5. In Rovo chat, pick the **Decision Ledger** agent and ask: *Why are we on Postgres?*
6. On an issue with older comments, click **Scan comments** to backfill past decisions.

## Links

- Demo video (YouTube, public, under 5 minutes): `[link]`
- Source code: https://github.com/muratbhh222-hub/decision-ledger
