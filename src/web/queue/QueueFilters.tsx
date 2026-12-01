import { useTranslation } from 'react-i18next';
import { SelectInput } from '@/components/SelectInput';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { en } from '../locales/en';
import type { QueueFilterValues } from './filter';

/** Each filter with the texts its choices come from, so a new code needs no change here. */
const CHOICES = {
  lane: 'lane',
  fit: 'fit',
  buyer: 'factStatus',
  timeline: 'timeline',
  slot: 'slot',
} as const;

export function QueueFilters({
  value,
  onChange,
}: {
  value: QueueFilterValues;
  onChange: (next: QueueFilterValues) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-2">
      <Input
        aria-label={t('queue.search')}
        placeholder={t('queue.search')}
        value={value.search ?? ''}
        onChange={(event) => onChange({ ...value, search: event.currentTarget.value })}
      />
      <div className="grid grid-cols-6 gap-2">
        {(Object.keys(CHOICES) as (keyof typeof CHOICES)[]).map((part) => (
          <SelectInput
            key={part}
            aria-label={t(`queue.${part}`)}
            className={cn(
              'col-span-2 w-full [&:nth-child(n+4)]:col-span-3 [&_select]:pr-6 [&_select]:pl-2.5 [&_select]:text-sm [&_svg]:right-1.5',
              value[part] && '[&_select]:border-primary [&_select]:bg-secondary',
            )}
            options={[
              // Unfiltered, the control reads as its own name.
              { value: '', label: t(`queue.${part}`) },
              ...Object.keys(en[CHOICES[part]]).map((code) => ({
                value: code,
                label: t(`${CHOICES[part]}.${code}`),
              })),
            ]}
            value={value[part] ?? ''}
            onChange={(event) => onChange({ ...value, [part]: event.currentTarget.value || null })}
          />
        ))}
      </div>
    </div>
  );
}
