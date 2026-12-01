import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FactKey } from '../../contracts/types/fact';
import type { ProspectView } from '../../contracts/types/workspace';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { compareProspects } from '../api';
import { en } from '../locales/en';
import { factText, formatUsd, questionText, reasonText } from '../present';

const MAX_COMPARED = 3;

/** Two or three prospects side by side, with the rule that puts one before the other. */
export function CompareModal({
  all,
  initial,
  revision,
  onClose,
}: {
  all: ProspectView[];
  initial: string[];
  revision: number;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState(initial);
  const prospects = all.filter((prospect) => picked.includes(prospect.id));
  const ids = prospects.map((prospect) => prospect.id);
  // A fourth choice replaces the oldest one.
  const toggle = (id: string) =>
    setPicked((now) =>
      now.includes(id) ? now.filter((other) => other !== id) : [...now, id].slice(-MAX_COMPARED),
    );
  const { data, isError } = useQuery({
    queryKey: ['compare', revision, ...ids],
    queryFn: () => compareProspects(ids),
    enabled: ids.length >= 2,
  });
  const rows: [string, (prospect: ProspectView) => string][] = [
    [t('value.label'), (p) => formatUsd(p.potentialAcvUsd)],
    [t('prospect.fit'), (p) => t(`fit.${p.fit}`)],
    ...(Object.keys(en.fact) as FactKey[]).map((key): [string, (p: ProspectView) => string] => [
      t(`fact.${key}`),
      (p) => factText(p.facts[key]),
    ]),
    [
      t('compare.unknowns'),
      (p) =>
        (Object.keys(en.fact) as FactKey[])
          .filter((key) => p.facts[key].status === 'not_asked')
          .map((key) => t(`fact.${key}`))
          .join(', ') || t('prospect.none'),
    ],
    [t('queue.column.lane'), (p) => (p.evaluation ? t(`lane.${p.evaluation.lane}`) : '')],
    [t('queue.column.question'), (p) => questionText(p.evaluation?.question ?? null)],
    [t('queue.column.position'), (p) => String(p.evaluation?.position ?? '')],
  ];
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl" tabIndex={0}>
        <DialogHeader>
          <DialogTitle>{t('compare.title')}</DialogTitle>
          <DialogDescription>{t('compare.pick')}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {all.map(({ id, name }) => (
            <Button
              key={id}
              size="sm"
              variant={picked.includes(id) ? 'default' : 'outline'}
              aria-pressed={picked.includes(id)}
              onClick={() => toggle(id)}
            >
              {name}
            </Button>
          ))}
        </div>
        {isError && (
          <Alert>
            <AlertDescription>{t('compare.failed')}</AlertDescription>
          </Alert>
        )}
        <ol className="flex flex-col gap-2">
          {ids.length >= 2 &&
            data?.steps.map((step) => (
              <li
                key={step.behind}
                className="rounded-lg bg-secondary p-3.5 text-secondary-foreground"
              >
                {reasonText(step.reason)}
              </li>
            ))}
        </ol>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('prospect.factColumn')}</TableHead>
              {prospects.map((p) => (
                <TableHead key={p.id}>{p.name}</TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(([label, read]) => (
              <TableRow key={label}>
                <TableHead scope="row" className="text-muted-foreground">
                  {label}
                </TableHead>
                {prospects.map((p) => (
                  <TableCell key={p.id} className="whitespace-normal">
                    {read(p)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DialogContent>
    </Dialog>
  );
}
