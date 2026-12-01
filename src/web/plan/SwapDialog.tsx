import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WorkspaceView } from '../../contracts/types/workspace';
import { LabeledField } from '@/components/LabeledField';
import { SelectInput } from '@/components/SelectInput';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { usePlan, type Swap } from './usePlan';

/** Replaces one slot, with a reason, and confirms the plan in the same step (D48). */
export function SwapDialog({
  workspace,
  swap,
  onSwap,
}: {
  workspace: WorkspaceView;
  swap: Swap;
  onSwap: (swap: Swap | null) => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState('');
  const { view, others, confirm, problem, problemText, name } = usePlan(workspace, () =>
    onSwap(null),
  );
  return (
    <Dialog open onOpenChange={(open) => !open && onSwap(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('plan.replaceTitle', { name: name(swap.out) })}</DialogTitle>
          <DialogDescription>{t('plan.replaceHelp')}</DialogDescription>
        </DialogHeader>
        <LabeledField label={t('plan.slotToReplace')}>
          {(control) => (
            <SelectInput
              {...control}
              className="w-full"
              options={view.slots.map(({ prospect }) => ({
                value: prospect.id,
                label: prospect.name,
              }))}
              value={swap.out}
              onChange={(event) => onSwap({ ...swap, out: event.currentTarget.value })}
            />
          )}
        </LabeledField>
        <LabeledField label={t('plan.replaceWith')}>
          {(control) => (
            <SelectInput
              {...control}
              className="w-full"
              options={[
                { value: '', label: t('update.choose') },
                ...others.map((p) => ({ value: p.id, label: p.name })),
              ]}
              value={swap.in}
              onChange={(event) => onSwap({ ...swap, in: event.currentTarget.value })}
            />
          )}
        </LabeledField>
        <LabeledField
          label={t('plan.reason')}
          help={t('plan.reasonHelp')}
          error={problem === 'REASON_REQUIRED' && problemText}
        >
          {(control) => (
            <Textarea
              {...control}
              value={reason}
              onChange={(event) => setReason(event.currentTarget.value)}
            />
          )}
        </LabeledField>
        {problemText && problem !== 'REASON_REQUIRED' && (
          <Alert>
            <AlertDescription>{problemText}</AlertDescription>
          </Alert>
        )}
        <DialogFooter>
          <Button disabled={confirm.isPending} onClick={() => confirm.mutate({ ...swap, reason })}>
            {t('plan.replaceConfirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
