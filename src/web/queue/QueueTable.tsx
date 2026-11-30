import { Anchor, Badge, Button, List, Table, Text } from '@mantine/core';
import { Fragment, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { ProspectView } from '../../contracts/types/workspace';
import { en } from '../locales/en';
import { factStatusText, formatUsd, questionText, reasonText, windowText } from '../present';

const COLUMNS = Object.keys(en.queue.column);

/** One row per prospect, in the order given. Lane and status are words, never color alone. */
export function QueueTable({ prospects }: { prospects: ProspectView[] }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<string[]>([]);
  const toggle = (id: string) =>
    setOpen((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));

  return (
    <Table.ScrollContainer
      minWidth={980}
      type="native"
      tabIndex={0}
      role="region"
      aria-label={t('queue.title')}
    >
      <Table verticalSpacing="sm">
        <Table.Thead>
          <Table.Tr>
            {COLUMNS.map((column) => (
              <Table.Th key={column}>{t(`queue.column.${column}`)}</Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {prospects.map(({ id, name, potentialAcvUsd, fit, facts, evaluation }) => {
            const why = t(evaluation?.suggested ? 'queue.why' : 'queue.whyNot');
            const reasons = [...(evaluation?.reasons ?? []), evaluation?.whyNot].filter((r) => !!r);
            return (
              <Fragment key={id}>
                <Table.Tr>
                  <Table.Td>
                    <Anchor component={Link} to={`/prospects/${id}`} fw={600}>
                      {name}
                    </Anchor>
                  </Table.Td>
                  <Table.Td>{formatUsd(potentialAcvUsd)}</Table.Td>
                  <Table.Td>{t(`fit.${fit}`)}</Table.Td>
                  <Table.Td>{windowText(facts.decision_window)}</Table.Td>
                  <Table.Td>
                    {(['decision_maker', 'budget'] as const).map((key) => (
                      <Text key={key} size="sm">
                        {t(`fact.${key}`)}: {factStatusText(facts[key])}
                      </Text>
                    ))}
                  </Table.Td>
                  <Table.Td>
                    {evaluation && (
                      <Badge variant="default" miw="max-content">
                        {t(`lane.${evaluation.lane}`)}
                      </Badge>
                    )}
                  </Table.Td>
                  <Table.Td>{questionText(evaluation?.question ?? null)}</Table.Td>
                  <Table.Td>{evaluation?.position}</Table.Td>
                  <Table.Td>
                    <Button
                      variant="default"
                      size="xs"
                      aria-expanded={open.includes(id)}
                      aria-label={`${why}: ${name}`}
                      onClick={() => toggle(id)}
                    >
                      {why}
                    </Button>
                  </Table.Td>
                </Table.Tr>
                {open.includes(id) && (
                  <Table.Tr>
                    <Table.Td colSpan={COLUMNS.length}>
                      <List size="sm" maw="85vw">
                        {reasons.map((reason) => (
                          <List.Item key={reason.code}>{reasonText(reason)}</List.Item>
                        ))}
                      </List>
                    </Table.Td>
                  </Table.Tr>
                )}
              </Fragment>
            );
          })}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}
