import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkspaceView } from '../../contracts/types/workspace';
import { ApiError, confirmPlan, workspaceQuery } from '../api';
import { useRole } from '../RoleSwitch';
import { planView } from './readiness';

/** One slot's prospect taken out and another put in. */
export interface Swap {
  out: string;
  in: string;
}

/** Today's slots, and confirming them as they are or with one swapped. */
export function usePlan(workspace: WorkspaceView, onConfirmed?: () => void) {
  const { t } = useTranslation();
  const role = useRole();
  const queryClient = useQueryClient();
  const view = planView(workspace);
  const [problem, setProblem] = useState<string | null>(null);
  const confirm = useMutation({
    mutationFn: (change: (Swap & { reason: string }) | null) => {
      setProblem(null);
      const slots = view.slots.map(({ prospect, overrideReason }) =>
        prospect.id === change?.out
          ? { prospectId: change.in, reason: change.reason }
          : { prospectId: prospect.id, reason: overrideReason },
      );
      return confirmPlan({ revision: workspace.revision, role, slots });
    },
    onSuccess: onConfirmed,
    onError: (error) => setProblem(error instanceof ApiError ? error.code : 'network'),
    // After a refusal too: a stale revision is replaced by the latest suggestion.
    onSettled: () => queryClient.invalidateQueries(workspaceQuery),
  });
  const others = workspace.prospects.filter((p) => !view.slots.some((s) => s.prospect === p));
  return {
    view,
    confirm,
    problem,
    problemText: problem && t([`plan.problem.${problem}`, 'plan.problem.other'], { problem }),
    others,
    /** Deferring proposes the next prospect in line that is not on Hold. */
    nextInLine: others.find((p) => p.evaluation?.lane !== 'hold')?.id ?? '',
    name: (id: string) => workspace.prospects.find((p) => p.id === id)?.name ?? '',
  };
}
