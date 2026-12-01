import { format, parseISO } from 'date-fns';
import { CirclePause, FolderOpen, ListOrdered, PencilLine, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { ProspectView, WorkspaceView } from '../contracts/types/workspace';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LaneBadge } from './LaneBadge';
import { actionState } from './plan/readiness';
import { usePlan } from './plan/usePlan';
import { factStatusText, formatUsd, questionText } from './present';
import { QueueFilters } from './queue/QueueFilters';
import { describeFilters, type QueueFilterValues } from './queue/filter';
import { isUnsaved, type Drafts } from './prospect/drafts';

function Row({
  prospect,
  active,
  today,
  unsaved,
}: {
  prospect: ProspectView;
  active: boolean;
  today: boolean;
  unsaved: boolean;
}) {
  const { t } = useTranslation();
  const { id, name, potentialAcvUsd, fit, facts, evaluation, nextAction } = prospect;
  const window = facts.decision_window.value;
  const ready = today && nextAction && actionState(prospect) === 'current';
  const held = evaluation?.lane === 'hold';
  return (
    <li>
      <Link
        to={`/prospects/${id}`}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'flex flex-col gap-1 rounded-xl border p-3.5 transition-colors outline-none hover:border-input hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50',
          active && 'border-primary bg-[#f0f3ff] hover:border-primary hover:bg-[#f0f3ff]',
        )}
      >
        <span className="flex items-center justify-between gap-2">
          <span className="text-[13.6px] font-semibold">{name}</span>
          {evaluation && <LaneBadge lane={evaluation.lane} />}
        </span>
        <span className="text-[#414b64]">
          {formatUsd(potentialAcvUsd)} · {t(`fit.${fit}`)} ·{' '}
          {window
            ? t('queue.days', { count: window.days })
            : t('queue.date', { status: factStatusText(facts.decision_window) })}
        </span>
        {evaluation?.question && <span>{questionText(evaluation.question)}</span>}
        {today && (
          <span className={ready ? 'text-[#1c389f]' : 'text-muted-foreground'}>
            {ready
              ? t('queue.readyFor', {
                  owner: t(`owner.${nextAction.owner}`),
                  date: format(parseISO(nextAction.followUpDate), 'MMM d'),
                })
              : t('queue.needsAction')}
          </span>
        )}
        {unsaved && (
          <span className="flex items-center gap-1.5 font-medium text-[#7a4200]">
            <PencilLine aria-hidden className="size-4" /> {t('prospect.unsaved')}
          </span>
        )}
        {held && !today && <span className="text-[#414b64]">{t('queue.laneHelp.hold')}</span>}
      </Link>
    </li>
  );
}

/** Every prospect in queue order: today's three, who is next, and who is on hold. */
export function Sidebar({
  workspace,
  current,
  shown,
  filters,
  onFilters,
  onClear,
  drafts,
}: {
  workspace: WorkspaceView;
  /** The open prospect. Null when nothing is. */
  current: string | null;
  shown: ProspectView[];
  filters: QueueFilterValues;
  onFilters: (next: QueueFilterValues) => void;
  onClear: () => void;
  drafts: Drafts;
}) {
  const { t } = useTranslation();
  const { view, confirm, problemText, name } = usePlan(workspace);
  const today = view.slots.map((slot) => slot.prospect.id);
  const held = (p: ProspectView) => p.evaluation?.lane === 'hold';
  const counts = { ready: view.readyCount, slots: view.slotCount };
  // A save can take the open prospect out of the filters. It stays listed while it is open.
  const outside = workspace.prospects.filter((p) => p.id === current && !shown.includes(p));
  const groups = [
    {
      key: 'outside',
      Icon: FolderOpen,
      label: t('prospect.outside'),
      title: t('prospect.outside'),
      items: outside,
    },
    {
      key: 'today',
      Icon: Star,
      label: t('plan.title'),
      title: t(workspace.plan ? 'plan.groupConfirmed' : 'plan.groupSuggested', counts),
      items: shown.filter((p) => today.includes(p.id)),
    },
    {
      key: 'next',
      Icon: ListOrdered,
      label: t('prospect.groups.next'),
      title: t('prospect.groups.next'),
      items: shown.filter((p) => !today.includes(p.id) && !held(p)),
    },
    {
      key: 'hold',
      Icon: CirclePause,
      label: t('prospect.groups.hold'),
      title: t('prospect.groups.hold'),
      items: shown.filter((p) => !today.includes(p.id) && held(p)),
    },
  ];
  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-col gap-4 px-5 pt-6 pb-4">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="text-[17.6px] font-bold">{t('app.title')}</h1>
          <span className="text-muted-foreground">
            {t('app.sampleDay', { day: format(parseISO(workspace.sampleDay), 'EEE MMM d') })}
          </span>
        </div>
        <QueueFilters value={filters} onChange={onFilters} />
      </div>
      <nav
        aria-label={t('prospect.list')}
        className="flex flex-1 flex-col gap-5 px-5 pb-5 md:overflow-y-auto"
      >
        {view.suggestionDiffers && (
          <p role="status" className="rounded-xl bg-secondary p-3.5 text-secondary-foreground">
            {t('plan.differs', { names: workspace.suggestion.map(name).join(', ') })}
          </p>
        )}
        {shown.length === 0 && (
          <div role="status" className="flex flex-col items-start gap-3">
            <p>{t('queue.noMatches', { filters: describeFilters(filters).join(', ') })}</p>
            <Button variant="outline" onClick={onClear}>
              {t('queue.clearFilters')}
            </Button>
          </div>
        )}
        {groups.map(
          ({ key, Icon, label, title, items }) =>
            items.length > 0 && (
              <section key={key} aria-label={label} className="flex flex-col gap-2">
                <h2 className="flex items-center gap-2 font-sans text-sm font-semibold tracking-normal text-muted-foreground">
                  <Icon aria-hidden className="size-4.5" /> {title}
                </h2>
                <ul className="flex flex-col gap-2">
                  {items.map((p) => (
                    <Row
                      key={p.id}
                      prospect={p}
                      active={p.id === current}
                      today={today.includes(p.id)}
                      unsaved={isUnsaved(drafts[p.id])}
                    />
                  ))}
                </ul>
                {key === 'today' && view.emptyCode && (
                  <p className="text-muted-foreground">
                    {t(view.emptyCode, { count: view.slots.length })}
                  </p>
                )}
              </section>
            ),
        )}
      </nav>
      {(problemText || (!workspace.plan && view.slots.length > 0)) && (
        <div className="flex flex-col gap-3 border-t p-5">
          {problemText && <p role="alert">{problemText}</p>}
          {!workspace.plan && (
            <Button size="lg" disabled={confirm.isPending} onClick={() => confirm.mutate(null)}>
              {t('plan.confirm')}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
