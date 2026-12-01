import type { ComponentProps } from 'react';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';

export interface Option {
  value: string;
  label: string;
}

/** A native select, so the keyboard and phones work as people expect. */
export function SelectInput({
  options,
  ...props
}: ComponentProps<typeof NativeSelect> & { options: Option[] }) {
  return (
    <NativeSelect {...props}>
      {options.map(({ value, label }) => (
        <NativeSelectOption key={value} value={value}>
          {label}
        </NativeSelectOption>
      ))}
    </NativeSelect>
  );
}
