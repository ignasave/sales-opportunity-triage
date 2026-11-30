import { Alert, Anchor, Button, Group, Modal, NativeSelect, Paper } from '@mantine/core';
import { SimpleGrid, Stack, Text, Textarea, Title } from '@mantine/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { NextAction } from '../../contracts/types/prospect';
import type { ProspectView, WorkspaceView } from '../../contracts/types/workspace';
import { ApiError, confirmPlan, saveUpdate, workspaceQuery } from '../api';
import { actionText, questionText, reasonText } from '../present';
import { useRole } from '../RoleSwitch';
import { actionState, planView } from './readiness';

/** Says when an action was written for an earlier lane or question, and offers to keep it. */
export function KeepAction({ prospect }: { prospect: ProspectView }) {
  const { t } = useTranslation();
  const role = useRole();
  const queryClient = useQueryClient();
  const { id, version, name, nextAction } = prospect;
  const keep = useMutation({
    // Sending the same action again saves it for the current lane and question (D41).
    mutationFn: ({ text, owner, followUpDate }: NextAction) =>
      saveUpdate(id, { version, role, action: { text, owner, followUpDate } }),
    onSettled: () => queryClient.invalidateQueries(workspaceQuery),
  });
  if (!nextAction || actionState(prospect) !== 'earlier') return null;
  return (
    <Group gap="xs" mt="xs">
      <Text size="sm">{t(keep.isError ? 'plan.keepFailed' : 'plan.earlier')}</Text>
      <Button
        variant="default"
        size="xs"
        loading={keep.isPending}
        aria-label={`${t('plan.keep')}: ${name}`}
        onClick={() => keep.mutate(nextAction)}
      >
        {t('plan.keep')}
      </Button>
    </Group>
  );
}

/** Today's slots: the rules suggest, and a person confirms or replaces with a reason (D1). */
export function PlanPanel({ workspace }: { workspace: WorkspaceView }) {
  const { t } = useTranslation();
  const role = useRole();
  const queryClient = useQueryClient();
  const view = planView(workspace);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [pick, setPick] = useState('');
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const close = () => {
    setReplacing(null);
    setPick('');
    setReason('');
    setProblem(null);
  };
  // Confirms the slots shown, with the one being replaced swapped for the pick.
  const confirm = useMutation({
    mutationFn: () => {
      setProblem(null);
      const slots = view.slots.map(({ prospect, overrideReason }) =>
        prospect.id === replacing
          ? { prospectId: pick, reason }
          : { prospectId: prospect.id, reason: overrideReason },
      );
      return confirmPlan({ revision: workspace.revision, role, slots });
    },
    onSuccess: close,
    onError: (error) => setProblem(error instanceof ApiError ? error.code : 'network'),
    // After a refusal too: a stale revision is replaced by the latest suggestion.
    onSettled: () => queryClient.invalidateQueries(workspaceQuery),
  });
  const name = (id: string | null) => workspace.prospects.find((p) => p.id === id)?.name ?? '';
  const others = workspace.prospects.filter((p) => !view.slots.some((s) => s.prospect === p));
  const problemText = problem && t([`plan.problem.${problem}`, 'plan.problem.other'], { problem });

  return (
    <Paper component="section" aria-label={t('plan.title')} withBorder p="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={2}>
            {t('plan.heading', { ready: view.readyCount, slots: view.slotCount })}
          </Title>
          {!workspace.plan && view.slots.length > 0 && (
            <Button loading={confirm.isPending} onClick={() => confirm.mutate()}>
              {t('plan.confirm')}
            </Button>
          )}
        </Group>
        <Text size="sm">{t(workspace.plan ? 'plan.confirmedHelp' : 'plan.suggestedHelp')}</Text>
        {view.suggestionDiffers && (
          <Alert variant="default" role="status">
            {t('plan.differs', { names: workspace.suggestion.map(name).join(', ') })}
          </Alert>
        )}
        {problemText && !replacing && (
          <Alert variant="default" role="alert">
            {problemText}
          </Alert>
        )}
        <SimpleGrid cols={{ base: 1, sm: 3 }} component="ol" p={0} m={0}>
          {view.slots.map((slot) => (
            <Paper key={slot.prospect.id} component="li" withBorder p="sm" display="block">
              <Anchor component={Link} to={`/prospects/${slot.prospect.id}`} fw={600}>
                {slot.prospect.name}
              </Anchor>
              <Text>
                {t('queue.column.lane')}: {t(`lane.${slot.lane}`)}
                {slot.newLane && ` · ${t('plan.nowLane', { lane: slot.newLane })}`}
              </Text>
              <Text fw={600}>
                {t(`plan.status.${slot.status}`)} ·{' '}
                {t(slot.ready ? 'plan.ready' : 'plan.needsAction')}
              </Text>
              {slot.prospect.evaluation?.question && (
                <Text size="sm">
                  {t('queue.column.question')}: {questionText(slot.prospect.evaluation.question)}
                </Text>
              )}
              <Text size="sm">{actionText(slot.prospect.nextAction)}</Text>
              {workspace.plan &&
                slot.reasons.map((item) => (
                  <Text key={item.code} size="sm">
                    {reasonText(item)}
                  </Text>
                ))}
              <KeepAction prospect={slot.prospect} />
              {slot.overrideReason && (
                <Text size="sm">{t('plan.managerReason', { reason: slot.overrideReason })}</Text>
              )}
              <Button
                variant="default"
                size="xs"
                mt="xs"
                aria-label={`${t('plan.replace')}: ${slot.prospect.name}`}
                onClick={() => setReplacing(slot.prospect.id)}
              >
                {t('plan.replace')}
              </Button>
            </Paper>
          ))}
          {view.emptyCode && (
            <Paper component="li" withBorder p="sm" display="block">
              {t(view.emptyCode, { count: view.slots.length })}
            </Paper>
          )}
        </SimpleGrid>
      </Stack>
      <Modal
        opened={replacing !== null}
        onClose={close}
        title={t('plan.replaceTitle', { name: name(replacing) })}
        closeButtonProps={{ 'aria-label': t('app.close') }}
      >
        <Stack gap="sm">
          <Text size="sm">{t('plan.replaceHelp')}</Text>
          <NativeSelect
            label={t('plan.replaceWith')}
            data={[{ value: '', label: t('update.choose') }].concat(
              others.map((p) => ({ value: p.id, label: p.name })),
            )}
            value={pick}
            onChange={(event) => setPick(event.currentTarget.value)}
          />
          <Textarea
            label={t('plan.reason')}
            description={t('plan.reasonHelp')}
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
            error={problem === 'REASON_REQUIRED' && problemText}
          />
          {problemText && problem !== 'REASON_REQUIRED' && (
            <Alert variant="default" role="alert">
              {problemText}
            </Alert>
          )}
          <Button loading={confirm.isPending} onClick={() => confirm.mutate()}>
            {t('plan.replaceConfirm')}
          </Button>
        </Stack>
      </Modal>
    </Paper>
  );
}
