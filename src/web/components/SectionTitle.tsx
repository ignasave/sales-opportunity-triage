import type { LucideIcon } from 'lucide-react';

/** A section's heading with its icon. The icon is decoration: the words carry the meaning. */
export function SectionTitle({ icon: Icon, children }: { icon: LucideIcon; children: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
        <Icon aria-hidden className="size-5" />
      </span>
      <h3 className="text-xl">{children}</h3>
    </div>
  );
}
