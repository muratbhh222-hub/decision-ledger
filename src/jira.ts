import api, { route } from '@forge/api';
import { adfToText, textToAdf } from './core/adf';

export type JiraComment = {
  readonly id: string;
  readonly text: string;
  readonly authorAccountId: string | null;
  readonly created: string;
};

type RawComment = {
  id?: string;
  body?: unknown;
  created?: string;
  author?: { accountId?: string };
};

const MAX_COMMENTS = 100;

const ensureOk = async (response: { ok: boolean; status: number; text: () => Promise<string> }, what: string) => {
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 200);
    throw new Error(`${what} failed with ${response.status}: ${detail}`);
  }
};

export const fetchIssueText = async (issueKey: string): Promise<string> => {
  const response = await api
    .asApp()
    .requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary,description`, {
      headers: { Accept: 'application/json' },
    });
  await ensureOk(response, `Reading ${issueKey}`);
  const issue = (await response.json()) as { fields?: { summary?: string; description?: unknown } };
  return `${issue.fields?.summary ?? ''}\n${adfToText(issue.fields?.description)}`.trim();
};

export const fetchComments = async (issueKey: string): Promise<JiraComment[]> => {
  const response = await api
    .asApp()
    .requestJira(route`/rest/api/3/issue/${issueKey}/comment?maxResults=${String(MAX_COMMENTS)}&orderBy=created`, {
      headers: { Accept: 'application/json' },
    });
  await ensureOk(response, `Reading comments of ${issueKey}`);
  const page = (await response.json()) as { comments?: RawComment[] };
  return (page.comments ?? [])
    .filter((comment): comment is RawComment & { id: string } => typeof comment.id === 'string')
    .map((comment) => ({
      id: comment.id,
      text: adfToText(comment.body),
      authorAccountId: comment.author?.accountId ?? null,
      created: comment.created ?? new Date().toISOString(),
    }));
};

export const addComment = async (issueKey: string, text: string): Promise<void> => {
  const response = await api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ body: textToAdf(text) }),
  });
  await ensureOk(response, `Commenting on ${issueKey}`);
};

export const fetchCommentText = async (issueKey: string, commentId: string): Promise<string> => {
  const response = await api
    .asApp()
    .requestJira(route`/rest/api/3/issue/${issueKey}/comment/${commentId}`, { headers: { Accept: 'application/json' } });
  await ensureOk(response, `Reading comment ${commentId} on ${issueKey}`);
  const comment = (await response.json()) as RawComment;
  return adfToText(comment.body);
};

const PROJECT_PAGE = 50;
const MAX_PROJECT_PAGES = 20;

/**
 * Keys of the projects the person calling the app can browse. Runs as that user, so Jira itself decides
 * what they may see; Rovo and MCP answers are filtered with it.
 */
export const visibleProjectKeys = async (): Promise<ReadonlySet<string>> => {
  const keys = new Set<string>();
  for (let page = 0; page < MAX_PROJECT_PAGES; page += 1) {
    const startAt = String(page * PROJECT_PAGE);
    const response = await api
      .asUser()
      .requestJira(route`/rest/api/3/project/search?startAt=${startAt}&maxResults=${String(PROJECT_PAGE)}`, {
        headers: { Accept: 'application/json' },
      });
    await ensureOk(response, 'Reading your projects');
    const result = (await response.json()) as { values?: Array<{ key?: string }>; isLast?: boolean };
    (result.values ?? []).forEach((project) => project.key && keys.add(project.key));
    if (result.isLast !== false || (result.values ?? []).length === 0) break;
  }
  return keys;
};
