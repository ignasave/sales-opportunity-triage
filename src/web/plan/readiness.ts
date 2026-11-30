import type { ProspectView, WorkspaceView } from '../../contracts/types/workspace';
import { SLOT_COUNT } from '../../domain/constants';

/**
 * Whether a prospect's saved action still answers its current lane and question (D41).
 * `earlier` means it was written for another lane or question and is not ready until kept.
 */
export const actionState = ({ nextAction, evaluation }: ProspectView) => {
  if (!nextAction) return 'none';
  const current =
    nextAction.savedForLane === evaluation?.lane &&
    nextAction.savedForQuestion === (evaluation?.question ?? null);
  return current ? 'current' : 'earlier';
};

/**
 * The slots to show: the confirmed plan if there is one, else the suggestion.
 * A confirmed slot keeps its lane and reasons as confirmed, and `newLane` when the lane has changed.
 */
export const planView = ({ plan, suggestion, prospects }: WorkspaceView) => {
  const planned = plan?.slots.map((slot) => slot.prospectId) ?? suggestion;
  const slots = planned.flatMap((id) => {
    const prospect = prospects.find((candidate) => candidate.id === id);
    if (!prospect) return [];
    const now = prospect.evaluation;
    const confirmed = plan?.slots.find((slot) => slot.prospectId === id) ?? null;
    return {
      prospect,
      status: confirmed ? ('confirmed' as const) : ('suggested' as const),
      ready: actionState(prospect) === 'current',
      lane: confirmed?.lane ?? now?.lane ?? null,
      newLane: confirmed && now && now.lane !== confirmed.lane ? now.lane : null,
      reasons: confirmed?.reasons ?? now?.reasons ?? [],
      overrideReason: confirmed?.overrideReason ?? null,
    };
  });
  return {
    slots,
    slotCount: SLOT_COUNT,
    readyCount: slots.filter((slot) => slot.ready).length,
    /** Why a slot is empty, as a text key. Null when every slot is filled. */
    emptyCode: slots.length < SLOT_COUNT ? 'plan.fewerCandidates' : null,
    /** A confirmed plan never changes by itself. This says the rules would now choose others. */
    suggestionDiffers:
      planned.length !== suggestion.length || planned.some((id) => !suggestion.includes(id)),
  };
};
