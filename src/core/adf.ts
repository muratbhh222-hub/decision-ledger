/**
 * Jira sends comment bodies as Atlassian Document Format (ADF) in REST v3 and events,
 * but plain strings in some older payloads. Both end up as plain text here.
 */
type AdfNode = {
  readonly type?: string;
  readonly text?: string;
  readonly content?: readonly AdfNode[];
  readonly attrs?: Readonly<Record<string, unknown>>;
};

const BLOCK_TYPES = new Set(['paragraph', 'heading', 'listItem', 'blockquote', 'codeBlock', 'tableRow']);

const nodeToText = (node: AdfNode): string => {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  if (node.type === 'mention') return String(node.attrs?.text ?? '');
  const inner = (node.content ?? []).map(nodeToText).join('');
  return BLOCK_TYPES.has(node.type ?? '') ? `${inner}\n` : inner;
};

export const adfToText = (body: unknown): string => {
  if (typeof body === 'string') return body.trim();
  if (body === null || typeof body !== 'object') return '';
  return nodeToText(body as AdfNode)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
};

export const textToAdf = (text: string): object => ({
  type: 'doc',
  version: 1,
  content: text.split('\n').map((line) => ({
    type: 'paragraph',
    content: line ? [{ type: 'text', text: line }] : [],
  })),
});
