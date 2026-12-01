import type { Reason } from '../contracts/types/evaluation';
import type { Facts, FactStatus } from '../contracts/types/fact';
import type { NextAction } from '../contracts/types/prospect';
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

export const factStatusText = (fact: { status: FactStatus } | null | undefined): string =>
  i18n.t(`factStatus.${fact?.status ?? 'not_asked'}`);

/** The words as stated when the window is known. Never a date or a number when it is not. */
export const windowText = (fact: Facts['decision_window'] | null | undefined): string =>
  fact?.status === 'known' ? fact.value.asStated : factStatusText(fact);

/** A fact's status and, only when it is known, its value in words. */
export const factText = (fact: Facts[keyof Facts] | null | undefined): string => {
  if (fact?.status !== 'known') return factStatusText(fact);
  const { value } = fact;
  const words =
    typeof value === 'string'
      ? value
      : 'days' in value
        ? i18n.t('factValue.window', { asStated: value.asStated, count: value.days })
        : i18n.t('factValue.request', { ...value });
  return `${factStatusText(fact)}: ${words}`;
};

export const actionText = (action: NextAction | null | undefined): string =>
  action ? i18n.t('prospect.actionText', { ...action }) : i18n.t('prospect.noAction');

export const formatUsd = (amount: number): string =>
  amount.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
