import { BookOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { en } from '../locales/en';

/** The ordering rules in words, so a manager can check a position against them. */
export function HowThisWorks() {
  const { t } = useTranslation();
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <BookOpen aria-hidden /> {t('how.title')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" tabIndex={0}>
        <DialogHeader>
          <DialogTitle>{t('how.title')}</DialogTitle>
          <DialogDescription>{t('how.intro')}</DialogDescription>
        </DialogHeader>
        <p className="font-medium">{t('how.groupsTitle')}</p>
        <ol className="flex list-decimal flex-col gap-1.5 pl-5">
          {en.how.groups.map((_, index) => (
            <li key={index}>{t(`how.groups.${index}`)}</li>
          ))}
        </ol>
        {(['boundary', 'value', 'unknowns', 'challenge'] as const).map((part) => (
          <p key={part}>{t(`how.${part}`)}</p>
        ))}
      </DialogContent>
    </Dialog>
  );
}
