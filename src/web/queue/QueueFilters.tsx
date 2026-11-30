import { Group, NativeSelect, TextInput } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { en } from '../locales/en';
import type { QueueFilterValues } from './filter';

export function QueueFilters({
  value,
  onChange,
}: {
  value: QueueFilterValues;
  onChange: (next: QueueFilterValues) => void;
}) {
  const { t } = useTranslation();
  // The choices are the codes that have a text, so a new lane or fit needs no change here.
  const select = (part: 'lane' | 'fit') => ({
    label: t(`queue.${part}`),
    data: [
      { value: '', label: t('queue.all') },
      ...Object.keys(en[part]).map((code) => ({ value: code, label: t(`${part}.${code}`) })),
    ],
    value: value[part] ?? '',
    onChange: (event: { currentTarget: { value: string } }) =>
      onChange({ ...value, [part]: event.currentTarget.value || null }),
  });
  return (
    <Group align="flex-end">
      <TextInput
        label={t('queue.search')}
        value={value.search ?? ''}
        onChange={(event) => onChange({ ...value, search: event.currentTarget.value })}
      />
      <NativeSelect {...select('lane')} />
      <NativeSelect {...select('fit')} />
    </Group>
  );
}
