import { Alert, Button, Fieldset, NativeSelect, NumberInput, Paper } from '@mantine/core';
import { Group, Stack, Text, TextInput, Title } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { FactKey } from '../../contracts/types/fact';
import type { ProspectView } from '../../contracts/types/workspace';
import { ApiError, saveUpdate, workspaceQuery } from '../api';
import { en } from '../locales/en';
import { useRole } from '../RoleSwitch';
import { toDraft, toUpdateInput } from './draft';

/** The first input of each fact, where a refused fact shows its message. */
const FIRST_FIELD = {
  decision_maker: 'value',
  budget: 'value',
  decision_window: 'days',
  special_request: 'text',
};

/** One form for what a rep learned and what happens next: facts, fit and the next action. */
export function UpdateForm({ prospect, sampleDay }: { prospect: ProspectView; sampleDay: string }) {
  const { t } = useTranslation();
  const role = useRole();
  const queryClient = useQueryClient();
  const form = useForm({ initialValues: toDraft(prospect).values });
  // The draft is compared with the prospect it was started from, also after a conflict (D38).
  const [baseline, setBaseline] = useState(prospect);
  const [problem, setProblem] = useState<string | null>(null);

  /** The inputs a refusal is about, each with its own message. */
  const fieldErrors = ({ code, details }: ApiError) => {
    const { missing = [], fact } = (details ?? {}) as { missing?: string[]; fact?: FactKey };
    const paths: Record<string, string[]> = {
      INCOMPLETE_ACTION: missing.map((part) => `action.${part}`),
      INVALID_ACTION: ['action.text'],
      INVALID_DATE: ['action.followUpDate'],
      REASON_REQUIRED: ['fitReason'],
      INVALID_FACT: fact ? [`facts.${fact}.${FIRST_FIELD[fact]}`] : [],
    };
    return (paths[code] ?? []).map((path) => {
      const keys = [`update.error.${code}.${path.split('.').pop()}`, `update.error.${code}`];
      return [path, t(keys)] as const;
    });
  };
  const save = useMutation({
    mutationFn: () => {
      setProblem(null);
      const draft = { baseline, values: form.getValues() };
      return saveUpdate(prospect.id, toUpdateInput(draft, prospect, role));
    },
    // Success is shown only after the server answered and the saved prospect was read again.
    onSuccess: async ({ before, after }) => {
      const view = await queryClient.fetchQuery({ ...workspaceQuery, staleTime: 0 });
      const saved = view.prospects.find((candidate) => candidate.id === prospect.id) ?? prospect;
      setBaseline(saved);
      form.setValues(toDraft(saved).values);
      const lane = (code: string | null) => t(`lane.${code}`);
      notifications.show({
        autoClose: false,
        closeButtonProps: { 'aria-label': t('update.dismiss') },
        title: t('update.saved', { name: prospect.name }),
        message: t('update.savedChange', {
          laneBefore: lane(before.lane),
          laneAfter: lane(after.lane),
          positionBefore: before.position,
          positionAfter: after.position,
        }),
      });
    },
    onError: (error) => {
      if (!(error instanceof ApiError) || error.status >= 500) return setProblem('network');
      // The latest values appear in the read-only sections, and the next save uses their version.
      if (error.status === 409) void queryClient.invalidateQueries(workspaceQuery);
      const errors = fieldErrors(error);
      form.setErrors(Object.fromEntries(errors));
      const first = errors[0]?.[0];
      if (first) setTimeout(() => form.getInputNode(first)?.focus());
      else setProblem(error.code);
    },
  });
  const options = (group: 'factStatus' | 'support' | 'fit' | 'owner', blank = false) => [
    ...(blank ? [{ value: '', label: t('update.choose') }] : []),
    ...Object.keys(en[group]).map((code) => ({ value: code, label: t(`${group}.${code}`) })),
  ];
  const text = (path: string, label: string) => (
    <TextInput label={t(`update.${label}`)} {...form.getInputProps(path)} />
  );

  return (
    <Paper
      component="form"
      aria-label={t('update.title')}
      withBorder
      p="md"
      onSubmit={form.onSubmit(() => save.mutate())}
    >
      <Stack>
        <Title order={3}>{t('update.title')}</Title>
        <Text size="sm">{t('update.help')}</Text>
        {(Object.keys(en.fact) as FactKey[]).map((key) => {
          const path = `facts.${key}`;
          const known = form.values.facts[key].status === 'known';
          return (
            <Fieldset key={key} legend={t(`fact.${key}`)}>
              <NativeSelect
                label={t('update.status')}
                data={options('factStatus')}
                {...form.getInputProps(`${path}.status`)}
              />
              {known && key === 'decision_window' && (
                <NumberInput
                  label={t('update.days')}
                  min={0}
                  max={730}
                  allowDecimal={false}
                  {...form.getInputProps(`${path}.days`)}
                />
              )}
              {known && key === 'decision_window' && text(`${path}.asStated`, 'wordsAsStated')}
              {known && key === 'special_request' && text(`${path}.text`, 'request')}
              {known && key === 'special_request' && (
                <NativeSelect
                  label={t('update.support')}
                  data={options('support', true)}
                  {...form.getInputProps(`${path}.support`)}
                />
              )}
              {known && 'value' in form.values.facts[key] && text(`${path}.value`, 'asStated')}
              {known && text(`${path}.sourceNote`, 'sourceNote')}
            </Fieldset>
          );
        })}
        <Fieldset legend={t('update.fitLegend')}>
          <NativeSelect
            label={t('prospect.fit')}
            data={options('fit')}
            {...form.getInputProps('fit')}
          />
          {form.values.fit !== baseline.fit && text('fitReason', 'fitReason')}
        </Fieldset>
        <Fieldset legend={t('prospect.action')}>
          {text('action.text', 'actionText')}
          <NativeSelect
            label={t('update.owner')}
            data={options('owner', true)}
            {...form.getInputProps('action.owner')}
          />
          <DateInput
            label={t('update.followUpDate')}
            description={t('update.followUpHelp')}
            valueFormat="YYYY-MM-DD"
            minDate={sampleDay}
            clearable
            clearButtonProps={{ 'aria-label': t('update.clearDate') }}
            {...form.getInputProps('action.followUpDate')}
          />
        </Fieldset>
        {problem && (
          <Alert variant="default" role="alert">
            <Text>{t([`update.problem.${problem}`, 'update.problem.other'], { problem })}</Text>
            {problem === 'network' && (
              <Button variant="default" mt="xs" onClick={() => save.mutate()}>
                {t('app.tryAgain')}
              </Button>
            )}
          </Alert>
        )}
        <Group>
          <Button type="submit" loading={save.isPending}>
            {t('update.save')}
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
