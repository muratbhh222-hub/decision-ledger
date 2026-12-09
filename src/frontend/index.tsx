import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Box,
  Button,
  Heading,
  Inline,
  Label,
  LoadingButton,
  Lozenge,
  SectionMessage,
  Spinner,
  Stack,
  Text,
  TextArea,
  Textfield,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import type { Decision } from '../core/types';

type IssueView = { issueKey: string; decisions: Decision[]; related: Decision[] };
type LogResponse = { result: { ok: true; decision: string } | { ok: false; error: string }; view: IssueView };
type ScanResponse = { scanned: number; stored: number; view: IssueView };

/** Without metadata options the bridge returns the resolver's value directly. */
const call = async <T,>(key: string, payload?: Record<string, string>): Promise<T> =>
  (await invoke<T>(key, payload)) as T;

const message = (error: unknown): string => (error instanceof Error ? error.message : 'Something went wrong.');

const DecisionCard = ({ decision, onRemove }: { decision: Decision; onRemove?: (id: string) => void }) => (
  <Box padding="space.150" backgroundColor="color.background.neutral.subtle" xcss={{ borderRadius: 'border.radius' }}>
    <Stack space="space.050">
      <Inline space="space.100" alignBlock="center" spread="space-between">
        <Text weight="bold">{decision.statement}</Text>
        <Lozenge appearance={decision.source === 'comment' ? 'inprogress' : 'new'}>
          {decision.source === 'comment' ? 'comment' : 'logged'}
        </Lozenge>
      </Inline>
      <Text>{decision.rationale ? `Why: ${decision.rationale}` : 'No reason written down.'}</Text>
      <Inline space="space.100" alignBlock="center" spread="space-between">
        <Text size="small" color="color.text.subtlest">
          {decision.issueKey} · {decision.decidedAt.slice(0, 10)}
        </Text>
        {onRemove && (
          <Button appearance="subtle" spacing="compact" onClick={() => onRemove(decision.id)}>
            Remove
          </Button>
        )}
      </Inline>
    </Stack>
  </Box>
);

const App = () => {
  const [view, setView] = useState<IssueView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statement, setStatement] = useState('');
  const [rationale, setRationale] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    call<IssueView>('getView')
      .then(setView)
      .catch((cause: unknown) => setError(message(cause)));
  }, []);

  const run = async (task: () => Promise<void>) => {
    setIsBusy(true);
    setError(null);
    setNotice(null);
    try {
      await task();
    } catch (cause) {
      setError(message(cause));
    } finally {
      setIsBusy(false);
    }
  };

  const scan = () =>
    run(async () => {
      const response = await call<ScanResponse>('scan');
      setView(response.view);
      setNotice(`Read ${response.scanned} comment${response.scanned === 1 ? '' : 's'}, found ${response.stored} decision${response.stored === 1 ? '' : 's'}.`);
    });

  const log = () =>
    run(async () => {
      const response = await call<LogResponse>('log', { statement, rationale });
      setView(response.view);
      if (!response.result.ok) {
        setError(response.result.error);
        return;
      }
      setStatement('');
      setRationale('');
      setNotice('Decision logged and noted in the comments.');
    });

  const remove = (id: string) =>
    run(async () => {
      setView(await call<IssueView>('remove', { id }));
    });

  if (!view && !error) return <Spinner label="Loading decisions" />;

  return (
    <Stack space="space.200">
      {error && <SectionMessage appearance="error">{error}</SectionMessage>}
      {notice && <SectionMessage appearance="success">{notice}</SectionMessage>}

      {view && view.related.length > 0 && (
        <SectionMessage appearance="warning" title="Earlier decisions this issue touches">
          <Stack space="space.100">
            {view.related.map((decision) => (
              <DecisionCard key={`${decision.issueKey}-${decision.id}`} decision={decision} />
            ))}
          </Stack>
        </SectionMessage>
      )}

      <Stack space="space.100">
        <Inline spread="space-between" alignBlock="center">
          <Heading size="small">Decisions on this issue</Heading>
          <LoadingButton isLoading={isBusy} spacing="compact" onClick={scan}>
            Scan comments
          </LoadingButton>
        </Inline>
        {view && view.decisions.length === 0 && (
          <Text color="color.text.subtle">
            Nothing recorded yet. Write a comment like “Decision: … because …” or log one below.
          </Text>
        )}
        {view?.decisions.map((decision) => (
          <DecisionCard key={decision.id} decision={decision} onRemove={remove} />
        ))}
      </Stack>

      <Stack space="space.100">
        <Heading size="xsmall">Log a decision</Heading>
        <Label labelFor="statement">What did you decide?</Label>
        <Textfield id="statement" value={statement} maxLength={280} onChange={(event) => setStatement(event.target.value)} />
        <Label labelFor="rationale">Why?</Label>
        <TextArea id="rationale" value={rationale} maxLength={400} onChange={(event) => setRationale(event.target.value)} />
        <Button appearance="primary" isDisabled={isBusy || statement.trim().length < 8} onClick={log}>
          Log decision
        </Button>
      </Stack>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
