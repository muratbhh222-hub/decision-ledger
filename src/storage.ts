import { kvs, WhereConditions } from '@forge/kvs';
import { STORAGE_PREFIX, issuePrefix, projectPrefix, storageKey } from './core/records';
import type { Decision } from './core/types';

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

const isDecision = (value: unknown): value is Decision =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Decision).statement === 'string' &&
  typeof (value as Decision).issueKey === 'string';

const listByPrefix = async (prefix: string): Promise<Decision[]> => {
  const found: Decision[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const base = kvs.query().where('key', WhereConditions.beginsWith(prefix)).limit(PAGE_SIZE);
    const result = await (cursor ? base.cursor(cursor) : base).getMany<Decision>();
    found.push(...result.results.map((entry) => entry.value).filter(isDecision));
    if (!result.nextCursor) break;
    cursor = result.nextCursor;
  }
  return found;
};

export const saveDecision = async (decision: Decision): Promise<void> => {
  await kvs.set(storageKey(decision), decision);
};

export const deleteDecision = async (decision: Pick<Decision, 'issueKey' | 'id'>): Promise<void> => {
  await kvs.delete(`${issuePrefix(decision.issueKey)}${decision.id}`);
};

export const decisionsForIssue = (issueKey: string): Promise<Decision[]> => listByPrefix(issuePrefix(issueKey));
export const decisionsForProject = (projectKey: string): Promise<Decision[]> => listByPrefix(projectPrefix(projectKey));
export const allDecisions = (): Promise<Decision[]> => listByPrefix(STORAGE_PREFIX);
