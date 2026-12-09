import { describe, expect, it } from 'vitest';
import { adfToText } from './adf';
import { buildDecision, describeDecision, issuePrefix, projectKeyOf, storageKey } from './records';

describe('records', () => {
  const detected = { statement: 'drop IE11 support', rationale: 'under 0.1% of traffic' };

  it('derives the project key from an issue key', () => {
    expect(projectKeyOf('DEV-12')).toBe('DEV');
    expect(projectKeyOf('not-a-key')).toBeNull();
  });

  it('builds a comment decision with a stable id', () => {
    const built = buildDecision({
      issueKey: 'DEV-12',
      detected,
      source: 'comment',
      commentId: '10042',
      authorAccountId: 'abc',
      decidedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(built).toMatchObject({ id: 'c10042', projectKey: 'DEV', issueKey: 'DEV-12', authorAccountId: 'abc' });
    expect(storageKey(built!)).toBe('decision:DEV:DEV-12:c10042');
  });

  it('rejects an invalid issue key', () => {
    expect(buildDecision({ issueKey: 'oops', detected, source: 'manual', decidedAt: '2026-12-01T10:00:00Z' })).toBeNull();
  });

  it('keeps PROJ-1 from matching PROJ-12', () => {
    expect('decision:DEV:DEV-12:c1'.startsWith(issuePrefix('DEV-1'))).toBe(false);
  });

  it('describes a decision in one quotable line', () => {
    const built = buildDecision({ issueKey: 'DEV-12', detected, source: 'manual', decidedAt: '2026-12-01T10:00:00.000Z' });
    expect(describeDecision(built!)).toBe('drop IE11 support. Why: under 0.1% of traffic. (DEV-12, 2026-12-01)');
  });
});

describe('adfToText', () => {
  it('flattens ADF paragraphs and mentions', () => {
    const adf = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Decision: ship it' }] },
        { type: 'paragraph', content: [{ type: 'mention', attrs: { text: '@Ana' } }, { type: 'text', text: ' agreed' }] },
      ],
    };
    expect(adfToText(adf)).toBe('Decision: ship it\n@Ana agreed');
  });

  it('passes plain strings through and ignores junk', () => {
    expect(adfToText('  hello ')).toBe('hello');
    expect(adfToText(null)).toBe('');
  });
});
