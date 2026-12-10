# Decision Ledger

**Your team's memory for "why did we decide that?" — inside Jira, powered by Rovo.**

Teams make decisions in Jira comments every day: *"Decision: use Postgres because billing needs joins."*
Three months later someone asks why the project runs on Postgres, nobody remembers, and the team
reopens a debate it already settled — or quietly undoes it.

Decision Ledger catches those decisions as they are written and keeps them findable:

- **Captures decisions automatically.** A Forge trigger reads every new or edited Jira comment.
  Sentences like "Decision: …", "We decided …", "Let's go with …" or German "Wir haben entschieden …"
  are stored with their reason, author, date and issue key. Ordinary chatter, questions
  ("have we decided?") and negations ("not decided yet") are ignored. Edit the decision out of a
  comment, or delete the comment, and it leaves the ledger too.
- **Answers "why?" with sources.** The **Decision Ledger Rovo agent** quotes the original decision,
  its reason and the issue it came from — and says plainly when nothing was recorded instead of
  guessing.
- **Warns before you undo a decision.** Open any issue and the panel shows earlier decisions this
  issue touches ("Move billing to MongoDB" → *you decided on Postgres in DEV-1 because billing needs
  joins*). Rovo can run the same check on any proposal.
- **Reusable by other agents.** `find-decisions`, `check-conflicts` and `log-decision` are Rovo
  actions, so any other agent can ask the ledger "was this already decided?". The same three tools
  are exposed through a **Rovo MCP server** (`rovo:mcp`), so MCP clients outside Atlassian can use them.
- **Respects Jira permissions.** Rovo and MCP answers only include decisions from projects the person
  asking can browse in Jira. The check runs as that user, and if it can't be made, nothing is shown.
- **Backfill in one click.** "Scan comments" reads an issue's existing comments and records past
  decisions.

## Codegeist 2026

- **Category:** Apps for Software Teams
- **Bonus:** Best Agents (rovo:agent with reusable rovo actions), Best app with Atlassian MCP (rovo:mcp)
- **Atlassian products:** Jira (triggers, issue panel, REST), Rovo (agent, actions, MCP server), Forge storage

## How it works

```
Jira comment ──▶ triggers (avi:jira:commented:issue, avi:jira:deleted:comment)
                    │  ADF → text → detectDecision()
                    ▼
              Forge KVS  decision:<PROJECT>:<ISSUE>:<id>
                    ▲                     ▲
   Issue panel (UI Kit) ── resolver       Rovo agent ── actions: find / check / log
                                                          └─ rovo:mcp ── MCP clients
```

All detection and matching logic lives in `src/core` as pure functions with no Forge imports and is
covered by unit tests, including the full comment → store → answer flow against an in-memory port.
Nothing leaves Atlassian: no external services and no LLM calls of our own. Rovo does the reasoning.

## Develop

```bash
npm install
npm test            # unit + flow tests
npm run type-check
forge register      # once, gives the app its id
forge deploy
forge install       # pick your Jira site
```

## Privacy

Decision Ledger stores only the decision sentence, the reason, the issue key, the comment id, the
author's Atlassian account id and the date, in Forge storage on Atlassian's platform.

## License

MIT
