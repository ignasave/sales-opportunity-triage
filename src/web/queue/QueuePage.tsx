import { Alert, Button, Group, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { workspaceQuery } from '../api';
import { PlanPanel } from '../plan/PlanPanel';
import { HowThisWorks } from './HowThisWorks';
import { QueueFilters } from './QueueFilters';
import { QueueTable } from './QueueTable';
import { describeFilters, filterQueue, type QueueFilterValues } from './filter';

const NO_FILTERS: QueueFilterValues = { search: '', lane: null, fit: null };

/** The queue in the order the server computed. The layout shows the loading and failed states. */
export function QueuePage() {
  const { t } = useTranslation();
  const { data } = useQuery(workspaceQuery);
  const [filters, setFilters] = useState(NO_FILTERS);
  if (!data) return null;
  const shown = filterQueue(data.prospects, filters);

  return (
    <Stack component="main">
      <PlanPanel workspace={data} />
      <Group justify="space-between" align="flex-end">
        <Title order={2}>{t('queue.title')}</Title>
        <HowThisWorks />
      </Group>
      <QueueFilters value={filters} onChange={setFilters} />
      {data.prospects.length === 0 && <Text>{t('queue.empty')}</Text>}
      {data.prospects.length > 0 && shown.length === 0 && (
        <Alert variant="default" role="status">
          <Text>{t('queue.noMatches', { filters: describeFilters(filters).join(', ') })}</Text>
          <Button variant="default" mt="xs" onClick={() => setFilters(NO_FILTERS)}>
            {t('queue.clearFilters')}
          </Button>
        </Alert>
      )}
      {shown.length > 0 && <QueueTable prospects={shown} />}
    </Stack>
  );
}
