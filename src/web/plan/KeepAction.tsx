import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { NextAction } from '../../contracts/types/prospect';
import type { ProspectView } from '../../contracts/types/workspace';
import { Button } from '@/components/ui/button';
import { saveUpdate, workspaceQuery } from '../api';
import { useRole } from '../RoleSwitch';
import { actionState } from './readiness';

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
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>{t(keep.isError ? 'plan.keepFailed' : 'plan.earlier')}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="text-foreground"
        disabled={keep.isPending}
        aria-label={`${t('plan.keep')}: ${name}`}
        onClick={() => keep.mutate(nextAction)}
      >
        {t('plan.keep')}
      </Button>
    </div>
  );
}
