import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format, parseISO } from 'date-fns';
import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Route, Routes, useNavigate } from 'react-router-dom';
import type { WorkspaceView } from '../contracts/types/workspace';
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
import { Skeleton } from '@/components/ui/skeleton';
import { RoleSwitch } from './RoleSwitch';
import { ApiError, resetWorkspace, workspaceQuery } from './api';
import { ProspectPage } from './prospect/ProspectPage';
import { HowThisWorks } from './queue/HowThisWorks';

const dayText = (day: string) => format(parseISO(day), 'EEE MMM d');

/** The layout: the sample day and Reset above every page, and the loading and failed states. */
export function App() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const workspace = useQuery(workspaceQuery);
  // Raised by Reset, so no form keeps a value from before it.
  const [epoch, setEpoch] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const reset = useMutation({
    // Reset starts a new sample day from the browser's calendar date (FR-8).
    mutationFn: () => resetWorkspace(format(new Date(), 'yyyy-MM-dd')),
    onSuccess: (view) => {
      queryClient.setQueryData<WorkspaceView>(workspaceQuery.queryKey, (old) => ({
        ...view,
        aiAvailable: old?.aiAvailable,
      }));
      setConfirming(false);
      setEpoch((count) => count + 1);
      navigate('/');
      toast(t('app.resetDone', { day: dayText(view.sampleDay) }));
    },
  });

  const controls = workspace.data && (
    <>
      <RoleSwitch />
      <HowThisWorks />
      <Button variant="outline" onClick={() => setConfirming(true)}>
        <RotateCcw aria-hidden /> {t('app.reset')}
      </Button>
      <span className="sr-only">
        {t('app.revision')} <span data-testid="revision">{workspace.data.revision}</span>
      </span>
    </>
  );

  return (
    <>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('app.resetTitle')}</DialogTitle>
            <DialogDescription>{t('app.resetHelp')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              {t('app.cancel')}
            </Button>
            <Button disabled={reset.isPending} onClick={() => reset.mutate()}>
              {t('app.resetConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {workspace.isPending && (
        <div role="status" className="grid gap-6 p-6 md:grid-cols-[290px_1fr]">
          <Skeleton className="h-96 rounded-2xl" />
          <div className="flex flex-col gap-4">
            <p className="text-muted-foreground">{t('app.loading')}</p>
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-72 rounded-2xl" />
          </div>
        </div>
      )}
      {workspace.isError && (
        <div className="mx-auto max-w-xl p-6 pt-24">
          <Alert>
            <AlertDescription>
              <p>
                {workspace.error instanceof ApiError && workspace.error.status === 401
                  ? t('app.loginNeeded')
                  : t('app.loadFailed')}
              </p>
              <Button variant="outline" className="mt-3" onClick={() => workspace.refetch()}>
                {t('app.tryAgain')}
              </Button>
            </AlertDescription>
          </Alert>
        </div>
      )}
      {workspace.data && (
        <Routes key={epoch}>
          {/* One element for both addresses, so filters and drafts outlive a change of prospect. */}
          <Route path="/" element={<ProspectPage controls={controls} />}>
            <Route index element={null} />
            <Route path="prospects/:id" element={null} />
          </Route>
        </Routes>
      )}
    </>
  );
}
