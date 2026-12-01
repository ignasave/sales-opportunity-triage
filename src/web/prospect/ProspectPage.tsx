import {
  ArrowLeft,
  ArrowLeftRight,
  CirclePause,
  CircleQuestionMark,
  GitCompareArrows,
  History as HistoryIcon,
  ListChecks,
  Rocket,
  SearchX,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useMatch, useNavigate } from 'react-router-dom';
import type { Reason } from '../../contracts/types/evaluation';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { workspaceQuery } from '../api';
import { planView } from '../plan/readiness';
import { SwapDialog } from '../plan/SwapDialog';
import { usePlan, type Swap } from '../plan/usePlan';
import { filterQueue, type QueueFilterValues } from '../queue/filter';
import { CompareModal } from '../queue/CompareModal';
import { formatUsd, questionText, reasonText } from '../present';
import { Sidebar } from '../Sidebar';
import { LANE } from '../theme';
import type { WorkspaceView } from '../../contracts/types/workspace';
import { History } from './History';
import { isUnsaved, withDraft, type Drafts, type Unsaved } from './drafts';
import { UpdateForm, type DraftChange } from './UpdateForm';

const reasonList = (list: (Reason | null)[]) => (
  <ul className="flex list-disc flex-col gap-1.5 pl-5">
    {list.map((reason) => reason && <li key={reason.code}>{reasonText(reason)}</li>)}
  </ul>
);

const NO_FILTERS: QueueFilterValues = { search: '' };

/** The list on the left and the open prospect on the right. On a phone, one at a time. */
export function ProspectPage({ controls }: { controls: ReactNode }) {
  const { data } = useQuery(workspaceQuery);
  return data ? <Page workspace={data} controls={controls} /> : null;
}

function Page({ workspace, controls }: { workspace: WorkspaceView; controls: ReactNode }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const id = useMatch('/prospects/:id')?.params.id;
  const [filters, setFilters] = useState(NO_FILTERS);
  // Without a prospect in the address, this one is open. It does not move when the order does.
  const [home, setHome] = useState(workspace.prospects[0]?.id ?? '');
  // Set when a filter leaves nothing to show, so there is nothing to edit either.
  const [blank, setBlank] = useState(false);
  const [drafts, setDrafts] = useState<Drafts>({});
  const today = planView(workspace).slots.map((slot) => slot.prospect.id);
  const shown = filterQueue(workspace.prospects, filters, today);
  const open = id ?? home;
  const empty = blank && shown.length === 0;

  // The open prospect follows the list: when a filter hides it, the first one shown opens.
  const changeFilters = (next: QueueFilterValues) => {
    setFilters(next);
    const left = filterQueue(workspace.prospects, next, today);
    setBlank(left.length === 0);
    const first = left[0]?.id;
    if (!first || left.some((prospect) => prospect.id === open)) return;
    if (id) navigate(`/prospects/${first}`, { replace: true });
    else setHome(first);
  };
  const clear = () => changeFilters(NO_FILTERS);

  const anyUnsaved = Object.values(drafts).some(isUnsaved);
  useEffect(() => {
    if (!anyUnsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [anyUnsaved]);

  return (
    <div className="flex min-h-dvh flex-col md:flex-row">
      <aside
        className={cn(
          'shrink-0 border-r bg-card md:sticky md:top-0 md:flex md:h-dvh md:w-[290px] md:flex-col lg:w-[300px]',
          id && 'hidden',
        )}
      >
        <Sidebar
          workspace={workspace}
          current={empty ? null : open}
          shown={shown}
          filters={filters}
          onFilters={changeFilters}
          onClear={clear}
          drafts={drafts}
        />
      </aside>
      <main
        className={cn(
          'mx-auto w-full min-w-0 max-w-[1120px] flex-col gap-6 px-4 py-6 md:flex md:px-9',
          id ? 'flex' : 'hidden',
        )}
      >
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <Button asChild variant="ghost" className="mr-auto md:hidden">
            <Link to="/">
              <ArrowLeft aria-hidden /> <BackText />
            </Link>
          </Button>
          {controls}
        </div>
        {empty ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed bg-card px-6 py-20 text-center">
            <SearchX aria-hidden className="size-9 text-muted-foreground" />
            <p className="font-heading text-xl font-semibold">{t('prospect.nothingOpen')}</p>
            <p className="text-muted-foreground">{t('prospect.nothingOpenHelp')}</p>
            <Button variant="outline" onClick={clear}>
              {t('queue.clearFilters')}
            </Button>
          </div>
        ) : (
          <Detail
            key={open}
            id={open}
            workspace={workspace}
            draft={drafts[open]}
            onDraft={(change) =>
              setDrafts((all) =>
                withDraft(all, open, typeof change === 'function' ? change(all[open]) : change),
              )
            }
          />
        )}
      </main>
    </div>
  );
}

function BackText() {
  const { t } = useTranslation();
  return <>{t('prospect.back')}</>;
}

function Detail({
  id,
  workspace,
  draft,
  onDraft,
}: {
  id: string;
  workspace: WorkspaceView;
  draft: Unsaved | undefined;
  onDraft: DraftChange;
}) {
  const { t } = useTranslation();
  const [swap, setSwap] = useState<Swap | null>(null);
  const [comparing, setComparing] = useState(false);
  const { view, nextInLine } = usePlan(workspace);
  const index = workspace.prospects.findIndex((candidate) => candidate.id === id);
  const prospect = workspace.prospects[index];
  if (!prospect) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p>{t('prospect.notFound', { id })}</p>
        <Button asChild variant="outline">
          <Link to="/">{t('prospect.back')}</Link>
        </Button>
      </div>
    );
  }
  const { evaluation } = prospect;
  const slot = view.slots.find((one) => one.prospect.id === prospect.id);
  // Compared first with the prospect just behind it, or the one ahead when it is last.
  const neighbour = workspace.prospects[index + 1] ?? workspace.prospects[index - 1];
  const reasons = evaluation?.reasons ?? [];
  const disqualifiers = reasons.filter((reason) => reason.code.startsWith('hold.'));
  const held = disqualifiers[0];
  const BannerIcon = held ? CirclePause : evaluation?.question ? CircleQuestionMark : Rocket;
  const deciding = evaluation?.whyNot ?? reasons.at(-1);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-[27.2px] leading-tight">{prospect.name}</h2>
          <p className="mt-1 text-[#414b64]">
            {t('prospect.summary', {
              value: formatUsd(prospect.potentialAcvUsd),
              position: t('prospect.place', { count: evaluation?.position ?? 0, ordinal: true }),
              lane: evaluation ? t(`lane.${evaluation.lane}`) : '',
            })}
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" onClick={() => setComparing(true)}>
            <GitCompareArrows aria-hidden /> {t('prospect.compare')}
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              setSwap(
                slot
                  ? { out: prospect.id, in: nextInLine }
                  : { out: view.slots.at(-1)?.prospect.id ?? '', in: prospect.id },
              )
            }
          >
            <ArrowLeftRight aria-hidden /> {t(slot ? 'prospect.swapOut' : 'prospect.swapIn')}
          </Button>
        </div>
      </div>
      {evaluation && (
        <div className={cn('flex gap-4 rounded-2xl px-6 py-5', LANE[evaluation.lane].badge)}>
          <BannerIcon aria-hidden className="mt-1 size-8 shrink-0" />
          <div>
            <p className="text-sm">
              {t(
                held
                  ? 'prospect.onHold'
                  : evaluation.question
                    ? 'queue.column.question'
                    : 'prospect.decision',
              )}
            </p>
            <p className="font-heading text-2xl font-bold">
              {held
                ? reasonText(held)
                : evaluation.question
                  ? questionText(evaluation.question)
                  : t(`prospect.ready.${evaluation.alsoAsk[0] ?? 'none'}`)}
            </p>
            {deciding && <p className="mt-1.5">{reasonText(deciding)}</p>}
          </div>
        </div>
      )}
      {slot?.status === 'confirmed' && (
        <section
          aria-label={t('prospect.planSlot')}
          className="flex flex-col gap-1.5 rounded-2xl border bg-card px-6 py-4"
        >
          <p className="font-medium">
            {t('prospect.planSlot')} · {t('queue.column.lane')}: {t(`lane.${slot.lane}`)}
            {slot.newLane && ` · ${t('plan.nowLane', { lane: slot.newLane })}`}
          </p>
          {slot.overrideReason && <p>{t('plan.managerReason', { reason: slot.overrideReason })}</p>}
          {reasonList(slot.reasons)}
        </section>
      )}
      <UpdateForm
        prospect={prospect}
        sampleDay={workspace.sampleDay}
        aiAvailable={workspace.aiAvailable ?? false}
        draft={draft}
        onDraft={onDraft}
      >
        <Tabs defaultValue="why" className="rounded-2xl border bg-card p-6">
          <TabsList aria-label={t('prospect.moreTabs')}>
            <TabsTrigger value="why" className="px-4 text-foreground">
              <ListChecks aria-hidden /> {t('prospect.whyHere')}
            </TabsTrigger>
            <TabsTrigger value="history" className="px-4 text-foreground">
              <HistoryIcon aria-hidden /> {t('history.title')}
            </TabsTrigger>
          </TabsList>
          <TabsContent value="why" className="pt-4 text-[12px]">
            {evaluation && (
              <section aria-label={t('prospect.ruleOutput')} className="flex flex-col gap-2">
                <p className="text-muted-foreground">{t('prospect.ruleHelp')}</p>
                <p>
                  {t('queue.column.lane')}: {t(`lane.${evaluation.lane}`)} ·{' '}
                  {t('queue.column.position')}: {evaluation.position} · {t('queue.column.question')}
                  : {questionText(evaluation.question)}
                </p>
                {disqualifiers.length > 0 && (
                  <p className="mt-1 font-semibold">{t('prospect.disqualifier')}</p>
                )}
                {disqualifiers.length > 0 && reasonList(disqualifiers)}
                <p className="mt-1 font-semibold">
                  {t(evaluation.suggested ? 'queue.why' : 'queue.whyNot')}
                </p>
                {reasonList([
                  ...reasons.filter((r) => !disqualifiers.includes(r)),
                  evaluation.whyNot,
                ])}
                {evaluation.alsoAsk.length > 0 && (
                  <p>
                    {t('prospect.alsoAsk')}:{' '}
                    {evaluation.alsoAsk.map((key) => t(`fact.${key}`)).join(', ')}
                  </p>
                )}
                <p className="text-muted-foreground">{t(`prospect.revise.${evaluation.lane}`)}</p>
              </section>
            )}
          </TabsContent>
          <TabsContent value="history" className="pt-4 text-[12px]">
            <History prospectId={prospect.id} />
          </TabsContent>
        </Tabs>
      </UpdateForm>
      {swap && <SwapDialog workspace={workspace} swap={swap} onSwap={setSwap} />}
      {comparing && (
        <CompareModal
          all={workspace.prospects}
          initial={[prospect.id, ...(neighbour ? [neighbour.id] : [])]}
          revision={workspace.revision}
          onClose={() => setComparing(false)}
        />
      )}
    </>
  );
}
