import { List, Paper, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { useTranslation } from 'react-i18next';
import type { Lane } from '../../contracts/types/evaluation';
import type { FactKey, Facts } from '../../contracts/types/fact';
import type { Fit, NextAction } from '../../contracts/types/prospect';
import type { Plan } from '../../contracts/types/workspace';
import { workspaceQuery } from '../api';
import { en } from '../locales/en';
import { actionText, factText, questionText } from '../present';

/** What a change row keeps: a prospect's state for an update, or the plan (src/server/store.ts). */
interface Snapshot {
  facts?: Partial<Facts>;
  fit?: Fit;
  fitReason?: string | null;
  action?: NextAction | null;
  lane?: Lane | null;
  question?: string | null;
  position?: number | null;
  plan?: Plan | null;
}

/** The saved updates of one prospect and every confirmed plan, each with what changed. */
export function History({ prospectId }: { prospectId: string }) {
  const { t } = useTranslation();
  const { data } = useQuery(workspaceQuery);
  const entries = (data?.history ?? []).filter(
    (entry) => entry.kind === 'plan' || entry.prospectId === prospectId,
  );
  const name = (id: string) => data?.prospects.find((p) => p.id === id)?.name ?? id;
  // Each part in words. A part the row does not hold reads the same before and after.
  const describe = (state: Snapshot | null): [string, string][] => [
    ...(Object.keys(en.fact) as FactKey[]).map((key): [string, string] => [
      t(`fact.${key}`),
      factText(state?.facts?.[key]),
    ]),
    [
      t('prospect.fit'),
      [state?.fit && t(`fit.${state.fit}`), state?.fitReason].filter(Boolean).join(': '),
    ],
    [t('prospect.action'), actionText(state?.action)],
    [t('queue.column.lane'), state?.lane ? t(`lane.${state.lane}`) : ''],
    [t('queue.column.question'), questionText(state?.question ?? null)],
    [t('queue.column.position'), String(state?.position ?? '')],
    [
      t('history.planLabel'),
      state?.plan?.slots.map((slot) => name(slot.prospectId)).join(', ') ?? t('prospect.none'),
    ],
  ];

  return (
    <Paper component="section" aria-label={t('history.title')} withBorder p="md">
      <Title order={3}>{t('history.title')}</Title>
      <Text size="sm">{t('history.help')}</Text>
      {entries.length === 0 && <Text>{t('history.none')}</Text>}
      <List listStyleType="none">
        {entries.map((entry) => {
          const before = describe(entry.before as Snapshot | null);
          return (
            <List.Item key={entry.id} mt="sm">
              <Text fw={600}>
                {t(`history.${entry.kind}`)} · {t(`role.${entry.role}`)} ·{' '}
                {format(parseISO(entry.at), 'MMM d, yyyy HH:mm')}
              </Text>
              {describe(entry.after as Snapshot | null).map(([label, after], index) => {
                const change = { label, before: before[index]?.[1], after };
                return (
                  after !== change.before && <Text key={label}>{t('history.change', change)}</Text>
                );
              })}
            </List.Item>
          );
        })}
      </List>
    </Paper>
  );
}
