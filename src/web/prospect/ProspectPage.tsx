import { Anchor, List, Paper, Stack, Table, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import type { Reason } from '../../contracts/types/evaluation';
import type { FactKey } from '../../contracts/types/fact';
import { workspaceQuery } from '../api';
import { KeepAction } from '../plan/PlanPanel';
import { en } from '../locales/en';
import { History } from './History';
import { UpdateForm } from './UpdateForm';
import { actionText, factText, formatUsd, questionText, reasonText } from '../present';

const FACT_KEYS = Object.keys(en.fact) as FactKey[];

/** One prospect: what was observed, what a person judged and what the rules computed, apart. */
export function ProspectPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { data } = useQuery(workspaceQuery);
  const prospect = data?.prospects.find((candidate) => candidate.id === id);
  const back = (
    <Anchor component={Link} to="/">
      {t('prospect.back')}
    </Anchor>
  );
  if (!data) return null;
  if (!prospect) {
    return (
      <Stack component="main">
        <Text>{t('prospect.notFound', { id })}</Text>
        {back}
      </Stack>
    );
  }
  const { facts, evaluation } = prospect;
  // Facts that are not known come first. The sort is stable, so the rest keep their order.
  const known = (key: FactKey) => Number(facts[key].status === 'known');
  const ordered = [...FACT_KEYS].sort((a, b) => known(a) - known(b));
  const reasons = evaluation?.reasons ?? [];
  const disqualifiers = reasons.filter((reason) => reason.code.startsWith('hold.'));
  const reasonList = (list: (Reason | null)[]) => (
    <List>
      {list.map(
        (reason) => reason && <List.Item key={reason.code}>{reasonText(reason)}</List.Item>,
      )}
    </List>
  );
  const section = (name: 'observed' | 'judgment' | 'ruleOutput' | 'action') => ({
    component: 'section' as const,
    'aria-label': t(`prospect.${name}`),
    withBorder: true,
    p: 'md',
  });

  return (
    <Stack component="main">
      {back}
      <Title order={2}>{prospect.name}</Title>
      <Text>
        {t('value.label')}: {formatUsd(prospect.potentialAcvUsd)}
      </Text>

      <Paper {...section('observed')}>
        <Title order={3}>{t('prospect.observed')}</Title>
        <Text size="sm">{t('prospect.observedHelp')}</Text>
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>{t('prospect.factColumn')}</Table.Th>
              <Table.Th>{t('prospect.recordedColumn')}</Table.Th>
              <Table.Th>{t('prospect.sourceColumn')}</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {ordered.map((key) => (
              <Table.Tr key={key}>
                <Table.Th scope="row">{t(`fact.${key}`)}</Table.Th>
                <Table.Td>{factText(facts[key])}</Table.Td>
                <Table.Td>{facts[key].sourceNote ?? t('prospect.none')}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>

      <Paper {...section('judgment')}>
        <Title order={3}>{t('prospect.judgment')}</Title>
        <Text size="sm">{t('prospect.judgmentHelp')}</Text>
        <Text>
          {t('prospect.fit')}: {t(`fit.${prospect.fit}`)}
        </Text>
        <Text>
          {t('prospect.fitReason')}: {prospect.fitReason ?? t('prospect.noFitReason')}
        </Text>
      </Paper>

      {evaluation && (
        <Paper {...section('ruleOutput')}>
          <Title order={3}>{t('prospect.ruleOutput')}</Title>
          <Text size="sm">{t('prospect.ruleHelp')}</Text>
          <Text fw={600}>
            {t('queue.column.lane')}: {t(`lane.${evaluation.lane}`)}
          </Text>
          <Text>
            {t('queue.column.position')}: {evaluation.position}
          </Text>
          <Text>
            {t('queue.column.question')}: {questionText(evaluation.question)}
          </Text>
          {disqualifiers.length > 0 && <Text fw={600}>{t('prospect.disqualifier')}</Text>}
          {reasonList(disqualifiers)}
          <Text fw={600}>{t(evaluation.suggested ? 'queue.why' : 'queue.whyNot')}</Text>
          {reasonList([...reasons.filter((r) => !disqualifiers.includes(r)), evaluation.whyNot])}
          {evaluation.alsoAsk.length > 0 && (
            <Text>
              {t('prospect.alsoAsk')}:{' '}
              {evaluation.alsoAsk.map((key) => t(`fact.${key}`)).join(', ')}
            </Text>
          )}
          <Text>{t(`prospect.revise.${evaluation.lane}`)}</Text>
        </Paper>
      )}

      <Paper {...section('action')}>
        <Title order={3}>{t('prospect.action')}</Title>
        <Text>{actionText(prospect.nextAction)}</Text>
        <KeepAction prospect={prospect} />
      </Paper>
      <UpdateForm key={prospect.id} prospect={prospect} sampleDay={data.sampleDay} />
      <History prospectId={prospect.id} />
    </Stack>
  );
}
