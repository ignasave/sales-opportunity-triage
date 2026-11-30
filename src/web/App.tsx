import { Alert, Button, Container, Group, List, Loader, Text, Title } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { ApiError, getWorkspace, resetWorkspace } from './api';

export const WORKSPACE_KEY = ['workspace'];

export function App() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const workspace = useQuery({ queryKey: WORKSPACE_KEY, queryFn: getWorkspace });
  const reset = useMutation({
    // Reset starts a new sample day from the browser's calendar date (FR-8).
    mutationFn: () => resetWorkspace(format(new Date(), 'yyyy-MM-dd')),
    onSuccess: (view) => queryClient.setQueryData(WORKSPACE_KEY, view),
  });

  return (
    <Container size="lg" py="md">
      <Title order={1}>{t('app.title')}</Title>
      {workspace.isPending && (
        <Group role="status">
          <Loader size="sm" />
          <Text>{t('app.loading')}</Text>
        </Group>
      )}
      {workspace.isError && (
        <Alert color="red" role="alert">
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
            <Text>{t('app.sampleDay', { day: workspace.data.sampleDay })}</Text>
            <Text>
              {t('app.revision')} <span data-testid="revision">{workspace.data.revision}</span>
            </Text>
            <Button variant="default" loading={reset.isPending} onClick={() => reset.mutate()}>
              {t('app.reset')}
            </Button>
          </Group>
          <List>
            {workspace.data.prospects.map((prospect) => (
              <List.Item key={prospect.id}>{prospect.name}</List.Item>
            ))}
          </List>
        </>
      )}
    </Container>
  );
}
