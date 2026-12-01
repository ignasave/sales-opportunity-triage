import { Sparkles } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { MAX_NOTE_LENGTH } from '../../contracts/schemas';
import type { NoteClaim } from '../../contracts/types/note';
import { LabeledField } from '@/components/LabeledField';
import { Panel } from '@/components/Panel';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ApiError, readNote } from '../api';
import { withAnswer, withNoteText, type NoteDraft } from './drafts';

/** Suggests facts from a call note. A person puts each one in the form, then saves the form. */
export function NotePanel({
  prospectId,
  available,
  draft,
  onDraft,
  onAccept,
}: {
  prospectId: string;
  available: boolean;
  draft: NoteDraft;
  onDraft: (change: (now: NoteDraft) => NoteDraft) => void;
  onAccept: (claim: NoteClaim) => void;
}) {
  const { t } = useTranslation();
  const { text: note, result, accepted } = draft;
  const suggest = useMutation({
    mutationFn: (read: string) => readNote(prospectId, read),
    onMutate: () => onDraft((now) => withNoteText(now.text)),
    // Also after another prospect was opened: the answer belongs to this one.
    onSuccess: (answer, read) => onDraft((now) => withAnswer(now, read, answer)),
  });
  const changeText = (text: string) => {
    // Stops waiting for the old note, and drops its error.
    suggest.reset();
    onDraft(() => withNoteText(text));
  };
  const code = suggest.error instanceof ApiError ? suggest.error.code : 'other';
  const words = (claim: NoteClaim) => {
    const detail =
      claim.status !== 'known'
        ? null
        : claim.key === 'decision_window'
          ? t('note.days', { count: claim.days })
          : claim.key === 'special_request'
            ? `${claim.text} (${t(`support.${claim.support}`)})`
            : claim.value;
    const status = `${t(`fact.${claim.key}`)}: ${t(`factStatus.${claim.status}`)}`;
    return detail ? `${status}, ${detail}` : status;
  };

  return (
    <Panel name={t('note.title')} title={t('note.title')} icon={Sparkles}>
      <p className="text-muted-foreground">{t(available ? 'note.help' : 'note.unavailable')}</p>
      <LabeledField label={t('note.label')}>
        {(control) => (
          <Textarea
            {...control}
            rows={4}
            disabled={!available}
            maxLength={MAX_NOTE_LENGTH}
            value={note}
            onChange={(event) => changeText(event.currentTarget.value)}
          />
        )}
      </LabeledField>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={!available || suggest.isPending}
          onClick={() => suggest.mutate(note)}
        >
          <Sparkles aria-hidden /> {t(suggest.isPending ? 'note.reading' : 'note.suggest')}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={!available}
          onClick={() => changeText(t('note.sampleText'))}
        >
          {t('note.sample')}
        </Button>
      </div>
      {suggest.isError && (
        <Alert>
          <AlertDescription>{t([`note.problem.${code}`, 'note.problem.other'])}</AlertDescription>
        </Alert>
      )}
      {result && (
        <div role="status" className="flex flex-col gap-2">
          {result.accepted.length === 0 && <p>{t('note.none')}</p>}
          {result.accepted.map((claim) => {
            const done = accepted.includes(claim.key);
            const label = t(done ? 'note.accepted' : 'note.accept');
            return (
              <div
                key={claim.key}
                className="flex flex-col items-start gap-2 rounded-lg border p-3"
              >
                <p className="font-medium">{words(claim)}</p>
                <blockquote className="border-l-2 pl-2 text-muted-foreground">
                  {t('note.quote', { quote: claim.quote })}
                </blockquote>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={done}
                  aria-label={`${label}: ${t(`fact.${claim.key}`)}`}
                  onClick={() => {
                    onAccept(claim);
                    onDraft((now) => ({ ...now, accepted: [...now.accepted, claim.key] }));
                  }}
                >
                  {label}
                </Button>
              </div>
            );
          })}
          {result.rejected.length > 0 && (
            <>
              <p className="font-medium">{t('note.rejectedTitle')}</p>
              <ul className="list-disc pl-5">
                {result.rejected.map(({ claim, why }, index) => (
                  <li key={index}>
                    {words(claim)}: {t(`note.why.${why}`)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </Panel>
  );
}
