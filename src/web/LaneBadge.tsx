import { useTranslation } from 'react-i18next';
import type { Lane } from '../contracts/types/evaluation';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { LANE } from './theme';

/** The lane as a word on its color, never color alone. */
export function LaneBadge({ lane }: { lane: Lane }) {
  const { t } = useTranslation();
  return (
    <Badge className={cn('h-6 shrink-0 px-2.5 text-[10.4px] font-semibold', LANE[lane].badge)}>
      {t(`lane.${lane}`)}
    </Badge>
  );
}
