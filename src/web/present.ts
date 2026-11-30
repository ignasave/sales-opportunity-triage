import type { Reason } from '../contracts/types/evaluation';
import type { Fact, Facts } from '../contracts/types/fact';
import i18n from './i18n';

/** The text for a key, or `fallback` when the translation file has no sentence for it. */
const lookup = (key: string, params: Record<string, unknown>, fallback: string): string => {
  const text: unknown = i18n.t(key, { ...params, defaultValue: '', returnObjects: true });
  return typeof text === 'string' && text !== '' ? text : fallback;
};

/** A rule's reason code as a sentence. An unknown code still gives a visible text. */
export const reasonText = (reason: Reason): string =>
  lookup(
    `reason.${reason.code}`,
    { ...reason.params, count: reason.params.days },
    i18n.t('reason.unknown', { code: reason.code }),
  );

export const questionText = (code: string | null): string =>
  lookup(`question.${code ?? 'none'}`, {}, i18n.t('question.none'));

export const factStatusText = (fact: Fact<unknown> | null | undefined): string =>
  i18n.t(`factStatus.${fact?.status ?? 'not_asked'}`);

/** The words as stated when the window is known. Never a date or a number when it is not. */
export const windowText = (fact: Facts['decision_window'] | null | undefined): string =>
  fact?.status === 'known' ? fact.value.asStated : factStatusText(fact);

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

export const formatUsd = (amount: number): string => usd.format(amount);
