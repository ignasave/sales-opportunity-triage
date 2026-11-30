import { z } from 'zod';
import { parseCalendarDate } from './calendar-date';
import type { Facts } from './types/fact';
import type { Fit, NextAction, OwnerId, Prospect } from './types/prospect';

/** Shortest action text or reason, after trimming (A7). */
export const MIN_TEXT_LENGTH = 10;

const filledText = z.string().trim().min(1);
const recorder = z.enum(['manager', 'rep', 'seed']);

export const calendarDateSchema = z
  .string()
  .refine((text) => parseCalendarDate(text) !== null, { message: 'Not a calendar date' });

/** A fact has a value only when its status is `known`, which also needs a source note (D20). */
export function factSchema<V extends z.ZodType>(value: V) {
  return z.discriminatedUnion('status', [
    z.strictObject({
      status: z.literal('known'),
      value,
      sourceNote: filledText,
      recordedBy: recorder,
      recordedAt: z.string(),
    }),
    z.strictObject({
      status: z.enum(['known_missing', 'not_asked']),
      value: z.null(),
      sourceNote: z.string().nullable(),
      recordedBy: recorder.nullable(),
      recordedAt: z.string().nullable(),
    }),
  ]);
}

export const decisionWindowSchema = z.strictObject({
  days: z.number().int().min(0).max(730),
  asStated: filledText,
});

export const specialRequestSchema = z.strictObject({
  text: filledText,
  support: z.enum(['supported', 'unsupported', 'unclear']),
});

export const factsSchema = z.strictObject({
  decision_maker: factSchema(filledText),
  budget: factSchema(filledText),
  decision_window: factSchema(decisionWindowSchema),
  special_request: factSchema(specialRequestSchema),
}) satisfies z.ZodType<Facts>;

export const fitSchema = z.enum(['strong', 'apparent', 'mixed', 'poor']) satisfies z.ZodType<Fit>;

export const ownerSchema = z.enum(['manager', 'rep_1', 'rep_2']) satisfies z.ZodType<OwnerId>;

export const nextActionSchema = z.strictObject({
  text: z.string().trim().min(MIN_TEXT_LENGTH),
  owner: ownerSchema,
  followUpDate: calendarDateSchema,
  savedForLane: z.enum(['advance', 'qualify', 'hold']),
  savedForQuestion: z
    .enum([
      'request_unclear',
      'window_missing',
      'who_and_when',
      'buyer_and_budget',
      'fit_apparent',
      'fit_mixed',
    ])
    .nullable(),
}) satisfies z.ZodType<NextAction>;

export const prospectSchema = z.strictObject({
  id: filledText,
  name: filledText,
  potentialAcvUsd: z.number().int().positive(),
  fit: fitSchema,
  fitReason: z.string().nullable(),
  facts: factsSchema,
  nextAction: nextActionSchema.nullable(),
  version: z.number().int().min(1),
}) satisfies z.ZodType<Prospect>;
