import { Fieldset, NativeSelect, NumberInput, Paper, Stack, Text } from '@mantine/core';
import { TextInput, Title } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { useTranslation } from 'react-i18next';
import type { FactKey } from '../../contracts/types/fact';
import type { ProspectView } from '../../contracts/types/workspace';
import { en } from '../locales/en';
import { toDraft } from './draft';

/** One form for what a rep learned and what happens next: facts, fit and the next action. */
export function UpdateForm({ prospect, sampleDay }: { prospect: ProspectView; sampleDay: string }) {
  const { t } = useTranslation();
  const form = useForm({ initialValues: toDraft(prospect).values });
  const options = (group: 'factStatus' | 'support' | 'fit' | 'owner', blank = false) => [
    ...(blank ? [{ value: '', label: t('update.choose') }] : []),
    ...Object.keys(en[group]).map((code) => ({ value: code, label: t(`${group}.${code}`) })),
  ];
  const text = (path: string, label: string) => (
    <TextInput label={t(`update.${label}`)} {...form.getInputProps(path)} />
  );

  return (
    <Paper component="form" aria-label={t('update.title')} withBorder p="md">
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
          {form.values.fit !== prospect.fit && text('fitReason', 'fitReason')}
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
      </Stack>
    </Paper>
  );
}
