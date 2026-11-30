import { Alert, Button, Container, Group, Loader, Modal, Text, Title } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Route, Routes, useNavigate } from 'react-router-dom';
import { RoleSwitch } from './RoleSwitch';
import { ApiError, resetWorkspace, workspaceQuery } from './api';
import { ProspectPage } from './prospect/ProspectPage';
import { QueuePage } from './queue/QueuePage';

const dayText = (day: string) => format(parseISO(day), 'EEE MMM d');

/** The layout: the sample day and Reset above every page, and the loading and failed states. */
export function App() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const workspace = useQuery(workspaceQuery);
  const [confirming, setConfirming] = useState(false);
  const reset = useMutation({
    // Reset starts a new sample day from the browser's calendar date (FR-8).
    mutationFn: () => resetWorkspace(format(new Date(), 'yyyy-MM-dd')),
    onSuccess: (view) => {
      queryClient.setQueryData(workspaceQuery.queryKey, view);
      setConfirming(false);
      // Leaving the prospect page drops a form that still holds the old values.
      navigate('/');
      notifications.show({ message: t('app.resetDone', { day: dayText(view.sampleDay) }) });
    },
  });

  return (
    <Container size="xl" py="md">
      <header>
        <Title order={1}>{t('app.title')}</Title>
        {workspace.data && (
          <Group mb="md">
            <Text>{t('app.sampleDay', { day: dayText(workspace.data.sampleDay) })}</Text>
            <Text>
              {t('app.revision')} <span data-testid="revision">{workspace.data.revision}</span>
            </Text>
            <Button variant="default" onClick={() => setConfirming(true)}>
              {t('app.reset')}
            </Button>
            <Modal
              opened={confirming}
              onClose={() => setConfirming(false)}
              title={t('app.resetTitle')}
              closeButtonProps={{ 'aria-label': t('app.close') }}
            >
              <Text>{t('app.resetHelp')}</Text>
              <Group mt="md">
                <Button loading={reset.isPending} onClick={() => reset.mutate()}>
                  {t('app.resetConfirm')}
                </Button>
                <Button variant="default" onClick={() => setConfirming(false)}>
                  {t('app.cancel')}
                </Button>
              </Group>
            </Modal>
            <RoleSwitch />
          </Group>
        )}
      </header>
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
        <Routes>
          <Route path="/" element={<QueuePage />} />
          <Route path="/prospects/:id" element={<ProspectPage />} />
        </Routes>
      )}
    </Container>
  );
}
