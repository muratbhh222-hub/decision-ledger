import { beforeEach, describe, expect, it, vi } from 'vitest';

type FakeResponse = { ok: boolean; status: number; json: () => Promise<unknown>; text: () => Promise<string> };

const { asApp, asUser, requestJira } = vi.hoisted(() => {
  const requestJira = vi.fn();
  return {
    requestJira,
    asApp: vi.fn(() => ({ requestJira })),
    asUser: vi.fn(() => ({ requestJira })),
  };
});

vi.mock('@forge/api', () => ({
  default: { asApp, asUser },
  route: (strings: TemplateStringsArray, ...values: unknown[]) =>
    strings.reduce((path, part, index) => `${path}${part}${index < values.length ? String(values[index]) : ''}`, ''),
}));

import { addComment, fetchComments, fetchCommentText, fetchIssueText, visibleProjectKeys } from './jira';

const ok = (body: unknown): FakeResponse => ({
  ok: true,
  status: 200,
  json: async () => body,
  text: async () => JSON.stringify(body),
});

const failed = (status: number, detail: string): FakeResponse => ({
  ok: false,
  status,
  json: async () => ({}),
  text: async () => detail,
});

const adf = (text: string) => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });

const projectPage = (keys: Array<string | undefined>, isLast?: boolean) =>
  ok({ values: keys.map((key) => (key === undefined ? {} : { key })), ...(isLast === undefined ? {} : { isLast }) });

const requestedPaths = (): string[] => requestJira.mock.calls.map(([path]) => String(path));

beforeEach(() => {
  requestJira.mockReset();
  asApp.mockClear();
  asUser.mockClear();
});

describe('visibleProjectKeys', () => {
  it('runs as the calling user, not as the app', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(projectPage(['DEV'], true));

    // Act
    await visibleProjectKeys();

    // Assert
    expect(asUser).toHaveBeenCalledTimes(1);
    expect(asApp).not.toHaveBeenCalled();
  });

  it('returns the keys of a single page and stops when Jira says it is the last one', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(projectPage(['DEV', 'OPS'], true));

    // Act
    const keys = await visibleProjectKeys();

    // Assert
    expect([...keys]).toEqual(['DEV', 'OPS']);
    expect(requestJira).toHaveBeenCalledTimes(1);
    expect(requestedPaths()[0]).toBe('/rest/api/3/project/search?startAt=0&maxResults=50');
  });

  it('follows pages with increasing startAt until isLast is true', async () => {
    // Arrange
    requestJira
      .mockResolvedValueOnce(projectPage(['A1', 'A2'], false))
      .mockResolvedValueOnce(projectPage(['B1'], false))
      .mockResolvedValueOnce(projectPage(['C1'], true));

    // Act
    const keys = await visibleProjectKeys();

    // Assert
    expect([...keys]).toEqual(['A1', 'A2', 'B1', 'C1']);
    expect(requestedPaths()).toEqual([
      '/rest/api/3/project/search?startAt=0&maxResults=50',
      '/rest/api/3/project/search?startAt=50&maxResults=50',
      '/rest/api/3/project/search?startAt=100&maxResults=50',
    ]);
  });

  it('stops on an empty page even when Jira claims there are more', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(projectPage(['DEV'], false)).mockResolvedValueOnce(projectPage([], false));

    // Act
    const keys = await visibleProjectKeys();

    // Assert
    expect([...keys]).toEqual(['DEV']);
    expect(requestJira).toHaveBeenCalledTimes(2);
  });

  it('treats a missing isLast flag as the last page', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(projectPage(['DEV']));

    // Act
    const keys = await visibleProjectKeys();

    // Assert
    expect([...keys]).toEqual(['DEV']);
    expect(requestJira).toHaveBeenCalledTimes(1);
  });

  it('gives up after 20 pages so a misbehaving API cannot loop forever', async () => {
    // Arrange
    let page = 0;
    requestJira.mockImplementation(async () => projectPage([`P${(page += 1)}`], false));

    // Act
    const keys = await visibleProjectKeys();

    // Assert
    expect(requestJira).toHaveBeenCalledTimes(20);
    expect(keys.size).toBe(20);
    expect(requestedPaths().at(-1)).toBe('/rest/api/3/project/search?startAt=950&maxResults=50');
  });

  it('skips projects without a key and handles a page without values', async () => {
    // Arrange
    requestJira
      .mockResolvedValueOnce(projectPage(['DEV', undefined, ''], false))
      .mockResolvedValueOnce(ok({ isLast: false }));

    // Act
    const keys = await visibleProjectKeys();

    // Assert
    expect([...keys]).toEqual(['DEV']);
  });

  it('returns an empty set when the user can see no projects', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(projectPage([], true));

    // Act
    const keys = await visibleProjectKeys();

    // Assert
    expect(keys.size).toBe(0);
  });

  it('throws with status and a shortened body when Jira refuses, so callers can fail closed', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(failed(403, `forbidden ${'x'.repeat(500)}`));

    // Act
    const result = visibleProjectKeys();

    // Assert
    await expect(result).rejects.toThrow(/^Reading your projects failed with 403: forbidden x+$/);
  });

  it('throws when a later page fails instead of returning a partial list', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(projectPage(['DEV'], false)).mockResolvedValueOnce(failed(500, 'boom'));

    // Act
    const result = visibleProjectKeys();

    // Assert
    await expect(result).rejects.toThrow('Reading your projects failed with 500: boom');
  });

  it('caps the error detail at 200 characters', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(failed(401, 'y'.repeat(1000)));

    // Act
    const error = await visibleProjectKeys().catch((cause: Error) => cause);

    // Assert
    expect((error as Error).message).toBe(`Reading your projects failed with 401: ${'y'.repeat(200)}`);
  });
});

describe('fetchIssueText', () => {
  it('joins summary and description as plain text, as the app', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(ok({ fields: { summary: 'Pick a database', description: adf('Billing needs joins') } }));

    // Act
    const text = await fetchIssueText('DEV-1');

    // Assert
    expect(text).toBe('Pick a database\nBilling needs joins');
    expect(asApp).toHaveBeenCalled();
    expect(requestedPaths()[0]).toBe('/rest/api/3/issue/DEV-1?fields=summary,description');
  });

  it('returns an empty string when the issue has no fields', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(ok({}));

    // Act
    const text = await fetchIssueText('DEV-1');

    // Assert
    expect(text).toBe('');
  });

  it('throws when the issue cannot be read', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(failed(404, 'Issue does not exist'));

    // Act
    const result = fetchIssueText('DEV-404');

    // Assert
    await expect(result).rejects.toThrow('Reading DEV-404 failed with 404: Issue does not exist');
  });
});

describe('fetchComments', () => {
  it('maps comments to plain text and drops entries without an id', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(
      ok({
        comments: [
          { id: '10', body: adf('Decision: use Postgres'), created: '2026-11-01T10:00:00.000Z', author: { accountId: 'ana' } },
          { body: adf('no id') },
          { id: '11', body: 'plain string body' },
        ],
      }),
    );

    // Act
    const comments = await fetchComments('DEV-1');

    // Assert
    expect(comments).toHaveLength(2);
    expect(comments[0]).toEqual({
      id: '10',
      text: 'Decision: use Postgres',
      authorAccountId: 'ana',
      created: '2026-11-01T10:00:00.000Z',
    });
    expect(comments[1].authorAccountId).toBeNull();
    expect(comments[1].text).toBe('plain string body');
    expect(Number.isNaN(Date.parse(comments[1].created))).toBe(false);
    expect(requestedPaths()[0]).toBe('/rest/api/3/issue/DEV-1/comment?maxResults=100&orderBy=created');
  });

  it('returns no comments when the page has none', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(ok({}));

    // Act
    const comments = await fetchComments('DEV-1');

    // Assert
    expect(comments).toEqual([]);
  });

  it('throws when the comments cannot be read', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(failed(500, 'down'));

    // Act
    const result = fetchComments('DEV-1');

    // Assert
    await expect(result).rejects.toThrow('Reading comments of DEV-1 failed with 500: down');
  });
});

describe('addComment', () => {
  it('posts the text as ADF', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(ok({ id: '99' }));

    // Act
    await addComment('DEV-1', 'Line one\nLine two');

    // Assert
    const [path, options] = requestJira.mock.calls[0];
    expect(path).toBe('/rest/api/3/issue/DEV-1/comment');
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({
      body: {
        type: 'doc',
        version: 1,
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Line one' }] },
          { type: 'paragraph', content: [{ type: 'text', text: 'Line two' }] },
        ],
      },
    });
  });

  it('throws when Jira rejects the comment', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(failed(400, 'bad body'));

    // Act
    const result = addComment('DEV-1', 'hi');

    // Assert
    await expect(result).rejects.toThrow('Commenting on DEV-1 failed with 400: bad body');
  });
});

describe('fetchCommentText', () => {
  it('returns the plain text of one comment', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(ok({ id: '7', body: adf('We decided to ship Friday.') }));

    // Act
    const text = await fetchCommentText('DEV-1', '7');

    // Assert
    expect(text).toBe('We decided to ship Friday.');
    expect(requestedPaths()[0]).toBe('/rest/api/3/issue/DEV-1/comment/7');
  });

  it('throws when the comment cannot be read', async () => {
    // Arrange
    requestJira.mockResolvedValueOnce(failed(404, 'gone'));

    // Act
    const result = fetchCommentText('DEV-1', '7');

    // Assert
    await expect(result).rejects.toThrow('Reading comment 7 on DEV-1 failed with 404: gone');
  });
});
