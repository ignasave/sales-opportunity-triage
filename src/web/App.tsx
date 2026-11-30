import { Alert, Button, Container, Group, Loader, Text, Title } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { Route, Routes } from 'react-router-dom';
import { RoleSwitch } from './RoleSwitch';
import { ApiError, resetWorkspace, workspaceQuery } from './api';
import { ProspectPage } from './prospect/ProspectPage';
import { QueuePage } from './queue/QueuePage';

/** The layout: the sample day and Reset above every page, and the loading and failed states. */
export function App() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const workspace = useQuery(workspaceQuery);
  const reset = useMutation({
    // Reset starts a new sample day from the browser's calendar date (FR-8).
    mutationFn: () => resetWorkspace(format(new Date(), 'yyyy-MM-dd')),
    onSuccess: (view) => queryClient.setQueryData(workspaceQuery.queryKey, view),
  });

  return (
    <Container size="xl" py="md">
      <Title order={1}>{t('app.title')}</Title>
      {workspace.isPending && (
        <Group role="status">
          <Loader size="sm" />
          <Text>{t('app.loading')}</Text>
        </Group>
      )}
      {workspace.isError && (
        <Alert variant="default" role="alert">
          <Text>
            {workspace.error instanceof ApiError && workspace.error.status === 401
              ? t('app.loginNeeded')
              : t('app.loadFailed')}
          </Text>
          <Button variant="default" mt="xs" onClick={() => workspace.refetch()}>
            {t('app.tryAgain')}
          </Button>
        </Alert>
      )}
      {workspace.data && (
        <>
          <Group>
            <Text>
              {t('app.sampleDay', { day: format(parseISO(workspace.data.sampleDay), 'EEE MMM d') })}
            </Text>
            <Text>
              {t('app.revision')} <span data-testid="revision">{workspace.data.revision}</span>
            </Text>
            <Button variant="default" loading={reset.isPending} onClick={() => reset.mutate()}>
              {t('app.reset')}
            </Button>
            <RoleSwitch />
          </Group>
          <Routes>
            <Route path="/" element={<QueuePage />} />
            <Route path="/prospects/:id" element={<ProspectPage />} />
          </Routes>
        </>
      )}
    </Container>
  );
}
