import type { LucideIcon } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/utils';
import { SectionTitle } from '@/components/SectionTitle';

/** A card that is a named region. */
export function Panel({
  name,
  title,
  icon,
  className,
  children,
  ...props
}: ComponentProps<'section'> & { name: string; title: string; icon: LucideIcon }) {
  return (
    <section
      aria-label={name}
      className={cn('flex flex-col gap-4 rounded-2xl border bg-card p-6', className)}
      {...props}
    >
      <SectionTitle icon={icon}>{title}</SectionTitle>
      {children}
    </section>
  );
}
