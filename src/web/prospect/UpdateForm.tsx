import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  MessageSquareWarning,
  Scale,
  UserRound,
  Wallet,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useForm, type FieldPath } from 'react-hook-form';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import type { FactKey } from '../../contracts/types/fact';
import type { UpdateInput } from '../../contracts/schemas';
import type { ProspectView } from '../../contracts/types/workspace';
import { LabeledField } from '@/components/LabeledField';
import { Panel } from '@/components/Panel';
import { SectionTitle } from '@/components/SectionTitle';
import { SelectInput } from '@/components/SelectInput';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { KeepAction } from '../plan/KeepAction';
import { ApiError, previewUpdate, saveUpdate, workspaceQuery } from '../api';
import { en } from '../locales/en';
import { actionText, factText } from '../present';
import { useRole } from '../RoleSwitch';
import { EMPTY_NOTE, type Unsaved } from './drafts';
import { NotePanel } from './NotePanel';
import { useDebounced } from '../useDebounced';
import { claimValues, isDirty, toDraft, toUpdateInput, type Draft } from './draft';

/** Replaces parts of the open prospect's draft, or works them out from the current ones. */
export type DraftChange = (change: Unsaved | ((now: Unsaved | undefined) => Unsaved)) => void;

type Values = Draft['values'];
type Path = FieldPath<Values>;

/** The first input of each fact, where a refused fact shows its message. */
const FIRST_FIELD = {
  decision_maker: 'value',
  budget: 'value',
  decision_window: 'days',
  special_request: 'text',
};

const FACT_ICON = {
  decision_maker: UserRound,
  budget: Wallet,
  decision_window: CalendarClock,
  special_request: MessageSquareWarning,
};
const FACT_KEYS = Object.keys(en.fact) as FactKey[];

/** One form for what a rep learned and what happens next: facts, fit and the next action. */
export function UpdateForm({
  prospect,
  sampleDay,
  aiAvailable,
  draft,
  onDraft,
  children,
}: {
  prospect: ProspectView;
  sampleDay: string;
  aiAvailable: boolean;
  /** Work put aside on this prospect, to start from. */
  draft: Unsaved | undefined;
  onDraft: DraftChange;
  /** Shown under the facts and the fit. */
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const role = useRole();
  const queryClient = useQueryClient();
  // Read once: from here on the form is the source, and reports back what is unsaved.
  const [kept] = useState(draft?.form);
  const form = useForm<Values>({ defaultValues: kept?.values ?? toDraft(prospect).values });
  const values = form.watch();
  // The draft is compared with the prospect it was started from, also after a conflict (D38).
  const [baseline, setBaseline] = useState(kept?.baseline ?? prospect);
  // The editors a person has opened: facts by key, and the fit.
  const [open, setOpen] = useState<string[]>(kept?.open ?? []);
  const show = (part: string) => setOpen((all) => (all.includes(part) ? all : [...all, part]));
  const [problem, setProblem] = useState<string | null>(
    kept && kept.baseline.version !== prospect.version ? 'VERSION_CONFLICT' : null,
  );

  // Keeps what is unsaved above this page, so opening another prospect does not lose it.
  const unsaved = isDirty({ baseline, values }) ? { baseline, values, open } : undefined;
  const report = useRef(onDraft);
  useEffect(() => {
    report.current = onDraft;
  });
  const state = JSON.stringify(unsaved);
  useEffect(() => {
    report.current({ form: state === undefined ? undefined : JSON.parse(state) });
  }, [state]);

  /** The inputs a refusal is about, each with its own message. */
  const fieldErrors = ({ code, details }: ApiError) => {
    const {
      missing = [],
      fact,
      field,
    } = (details ?? {}) as {
      missing?: string[];
      fact?: FactKey;
      field?: string;
    };
    const paths: Record<string, string[]> = {
      INCOMPLETE_ACTION: missing.map((part) => `action.${part}`),
      INVALID_ACTION: ['action.text'],
      VAGUE_ACTION: ['action.text'],
      INVALID_DATE: ['action.followUpDate'],
      REASON_REQUIRED: [field?.startsWith('facts.') ? field : 'fitReason'],
      INVALID_FACT: fact
        ? [
            `facts.${fact}.${values.facts[fact].status === 'known' ? FIRST_FIELD[fact] : 'sourceNote'}`,
          ]
        : [],
    };
    return (paths[code] ?? []).map((path) => {
      const keys = [`update.error.${code}.${path.split('.').pop()}`, `update.error.${code}`];
      return [path, t(keys)] as const;
    });
  };
  const save = useMutation({
    mutationFn: () => {
      setProblem(null);
      form.clearErrors();
      const draft = { baseline, values: form.getValues() };
      return saveUpdate(prospect.id, toUpdateInput(draft, prospect, role));
    },
    // Success is shown only after the server answered and the saved prospect was read again.
    onSuccess: async ({ before, after }) => {
      const view = await queryClient.fetchQuery({ ...workspaceQuery, staleTime: 0 });
      const saved = view.prospects.find((candidate) => candidate.id === prospect.id) ?? prospect;
      onDraft({ form: undefined });
      setBaseline(saved);
      form.reset(toDraft(saved).values);
      const lane = (code: string | null) => t(`lane.${code}`);
      // It stays until it is dismissed, so the change of lane and position is not missed.
      toast(t('update.saved', { name: prospect.name }), {
        duration: Infinity,
        closeButton: true,
        description: t('update.savedChange', {
          laneBefore: lane(before.lane),
          laneAfter: lane(after.lane),
          positionBefore: before.position,
          positionAfter: after.position,
        }),
      });
    },
    onError: (error) => {
      if (!(error instanceof ApiError) || error.status >= 500) return setProblem('network');
      // The latest values appear in the read-only sections, and the next save uses their version.
      if (error.status === 409) void queryClient.invalidateQueries(workspaceQuery);
      const errors = fieldErrors(error);
      errors.forEach(([path, message]) => form.setError(path as Path, { message }));
      const first = errors[0]?.[0];
      if (first?.startsWith('facts.')) show(first.split('.')[1] ?? '');
      if (first === 'fitReason') show('fit');
      if (first) setTimeout(() => form.setFocus(first as Path), 50);
      else setProblem(error.code);
    },
  });
  // What saving would do to the lane and position. An action changes neither, so it is left out.
  const judged: UpdateInput = {
    ...toUpdateInput({ baseline, values }, prospect, role),
    action: undefined,
  };
  const settled = useDebounced(JSON.stringify(judged), 300);
  const changesRules = Boolean(judged.facts || judged.fit);
  const preview = useQuery({
    queryKey: ['preview', prospect.id, settled],
    queryFn: () => previewUpdate(prospect.id, JSON.parse(settled)),
    enabled: changesRules && settled === JSON.stringify(judged),
    placeholderData: keepPreviousData,
  });

  const options = (group: 'factStatus' | 'support' | 'fit' | 'owner', blank = false) => [
    ...(blank ? [{ value: '', label: t('update.choose') }] : []),
    ...Object.keys(en[group]).map((code) => ({ value: code, label: t(`${group}.${code}`) })),
  ];
  const errorOf = (path: string) => form.getFieldState(path as Path, form.formState).error?.message;
  const text = (path: string, label: string) => (
    <LabeledField label={t(`update.${label}`)} error={errorOf(path)}>
      {(control) => <Input {...control} {...form.register(path as Path)} />}
    </LabeledField>
  );
  const select = (
    path: string,
    label: string,
    choices: { value: string; label: string }[],
    onChange?: (value: string) => void,
  ) => (
    <LabeledField label={label} error={errorOf(path)}>
      {(control) => (
        <SelectInput
          {...control}
          className="w-full"
          options={choices}
          {...form.register(path as Path, {
            onChange: (event: { target: { value: string } }) => onChange?.(event.target.value),
          })}
        />
      )}
    </LabeledField>
  );
  // What is not known comes first. The sort is stable, so the rest keep their order.
  const known = (key: FactKey) => Number(prospect.facts[key].status === 'known');
  const ordered = [...FACT_KEYS].sort((a, b) => known(a) - known(b));

  /** A fact or the fit as it is saved, with its editor behind a button. */
  const row = (
    part: string,
    label: string,
    state: ReactNode,
    recorded: boolean,
    editor: ReactNode,
  ) => (
    <fieldset
      key={part}
      aria-label={label}
      className="flex min-w-0 flex-col gap-3 border-b border-[#e8ecf3] pb-4 last-of-type:border-b-0 last-of-type:pb-0"
    >
      <div className="flex items-start justify-between gap-3">
        {state}
        {!open.includes(part) && (
          <Button
            type="button"
            variant="outline"
            aria-label={`${t(recorded ? 'prospect.revise_button' : 'prospect.record')}: ${label}`}
            onClick={() => show(part)}
          >
            {t(recorded ? 'prospect.revise_button' : 'prospect.record')}
          </Button>
        )}
      </div>
      {open.includes(part) && (
        <div className="flex flex-col gap-3 rounded-lg bg-muted p-4 [&_input]:bg-card [&_select]:bg-card">
          {editor}
        </div>
      )}
    </fieldset>
  );
  const factEditor = (key: FactKey) => {
    const path = `facts.${key}`;
    const { status, sourceNote } = values.facts[key];
    const isKnown = status === 'known';
    const wasKnown = baseline.facts[key].status === 'known';
    const noteLabel =
      status === 'no_access' ? 'noAccessNote' : wasKnown && !isKnown ? 'takenBack' : 'sourceNote';
    const showNote = isKnown || status === 'no_access' || wasKnown || sourceNote !== '';
    const statuses = options('factStatus').filter(
      ({ value }) => value !== 'no_access' || key === 'decision_maker',
    );
    return (
      <>
        {select(`${path}.status`, t('update.status'), statuses, (next) => {
          // The note that confirmed a fact is not the reason to take it back.
          if (!wasKnown) return;
          const note = baseline.facts[key].sourceNote ?? '';
          form.setValue(`${path}.sourceNote` as Path, next === 'known' ? note : '');
        })}
        {isKnown && key === 'decision_window' && (
          <LabeledField label={t('update.days')} error={errorOf(`${path}.days`)}>
            {(control) => (
              <Input
                {...control}
                type="number"
                min={0}
                max={730}
                {...form.register('facts.decision_window.days', {
                  setValueAs: (value) => (value === '' ? '' : Number(value)),
                })}
              />
            )}
          </LabeledField>
        )}
        {isKnown && key === 'decision_window' && text(`${path}.asStated`, 'wordsAsStated')}
        {isKnown && key === 'special_request' && text(`${path}.text`, 'request')}
        {isKnown &&
          key === 'special_request' &&
          select(`${path}.support`, t('update.support'), options('support', true))}
        {isKnown &&
          'value' in values.facts[key] &&
          text(`${path}.value`, key === 'decision_maker' ? 'buyerAsStated' : 'asStated')}
        {showNote && text(`${path}.sourceNote`, noteLabel)}
      </>
    );
  };

  return (
    <form
      noValidate
      aria-label={t('update.title')}
      className="grid items-start gap-[14px] xl:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <div className="flex min-w-0 flex-col gap-[14px]">
        <div className="flex min-w-0 flex-col gap-5 rounded-2xl border bg-card p-6">
          <section aria-label={t('prospect.observed')} className="flex flex-col gap-4">
            <SectionTitle icon={ClipboardList}>{t('prospect.know')}</SectionTitle>
            {ordered.map((key) => {
              const Icon = FACT_ICON[key];
              return row(
                key,
                t(`fact.${key}`),
                <div className="flex gap-3">
                  <Icon aria-hidden className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                  <div>
                    <p className="font-semibold">{t(`fact.${key}`)}</p>
                    <p className="text-muted-foreground">{factText(prospect.facts[key])}</p>
                    {prospect.facts[key].sourceNote && (
                      <p className="text-sm text-muted-foreground">
                        {t('prospect.source', { note: prospect.facts[key].sourceNote })}
                      </p>
                    )}
                  </div>
                </div>,
                prospect.facts[key].status !== 'not_asked',
                factEditor(key),
              );
            })}
          </section>
          <section
            aria-label={t('prospect.judgment')}
            className="flex flex-col gap-4 border-t pt-5"
          >
            <SectionTitle icon={Scale}>{t('prospect.ourJudgment')}</SectionTitle>
            {row(
              'fit',
              t('update.fitLegend'),
              <div>
                <p className="font-semibold">
                  {t('prospect.fit')}: {t(`fit.${prospect.fit}`)}
                </p>
                <p className="text-muted-foreground">
                  {prospect.fitReason ?? t('prospect.noFitReason')}
                </p>
              </div>,
              true,
              <>
                {select('fit', t('prospect.fit'), options('fit'))}
                {values.fit !== baseline.fit && text('fitReason', 'fitReason')}
              </>,
            )}
          </section>
        </div>
        {children}
      </div>
      <div className="flex min-w-0 flex-col gap-[14px]">
        <Panel name={t('prospect.action')} title={t('prospect.action')} icon={CalendarCheck}>
          <p className="text-muted-foreground">{actionText(prospect.nextAction)}</p>
          <KeepAction prospect={prospect} />
          <fieldset aria-label={t('prospect.action')} className="flex min-w-0 flex-col gap-4">
            {text('action.text', 'actionText')}
            <div className="grid gap-3 sm:grid-cols-2">
              {select('action.owner', t('update.owner'), options('owner', true))}
              <LabeledField label={t('update.followUpDate')} error={errorOf('action.followUpDate')}>
                {(control) => (
                  <Input
                    {...control}
                    type="date"
                    min={sampleDay}
                    {...form.register('action.followUpDate')}
                  />
                )}
              </LabeledField>
            </div>
          </fieldset>
          {changesRules && (
            <p
              role="status"
              aria-label={t('update.previewLabel')}
              className="rounded-lg bg-muted p-3.5"
            >
              {preview.data && !preview.isError
                ? t('update.preview', {
                    laneBefore: t(`lane.${preview.data.before.lane}`),
                    laneAfter: t(`lane.${preview.data.after.lane}`),
                    positionBefore: preview.data.before.position,
                    positionAfter: preview.data.after.position,
                  })
                : t('update.previewWaiting')}
            </p>
          )}
          {problem && (
            <Alert>
              <AlertDescription>
                <p>{t([`update.problem.${problem}`, 'update.problem.other'], { problem })}</p>
                {problem === 'network' && (
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-2"
                    onClick={() => save.mutate()}
                  >
                    {t('app.tryAgain')}
                  </Button>
                )}
              </AlertDescription>
            </Alert>
          )}
          <Button type="submit" size="lg" disabled={save.isPending}>
            {t('update.save')}
          </Button>
        </Panel>
        <NotePanel
          prospectId={prospect.id}
          available={aiAvailable}
          draft={draft?.note ?? EMPTY_NOTE}
          onDraft={(change) =>
            onDraft((now) => ({ note: { ...(now?.note ?? EMPTY_NOTE), ...change } }))
          }
          onAccept={(claim) => {
            show(claim.key);
            Object.entries(claimValues(claim)).forEach(([field, value]) =>
              form.setValue(`facts.${claim.key}.${field}` as Path, value as never),
            );
          }}
        />
      </div>
    </form>
  );
}
