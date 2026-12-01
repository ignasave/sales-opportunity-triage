import { z } from 'zod';
import { parseCalendarDate } from './calendar-date.js';
import type { Facts } from './types/fact.js';
import type { Fit, NextAction, OwnerId, Prospect } from './types/prospect.js';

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

const noAccessSchema = z.strictObject({
  status: z.literal('no_access'),
  value: z.null(),
  sourceNote: filledText,
  recordedBy: recorder,
  recordedAt: z.string(),
});

export const decisionWindowSchema = z.strictObject({
  days: z.number().int().min(0).max(730),
  asStated: filledText,
});

export const specialRequestSchema = z.strictObject({
  text: filledText,
  support: z.enum(['supported', 'unsupported', 'unclear']),
});

export const factsSchema = z.strictObject({
  decision_maker: z.union([factSchema(filledText), noAccessSchema]),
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

const roleSchema = z.enum(['manager', 'rep']);

/** What a rep sends for one fact. The rules check that only `known` carries a value. */
const factInputSchema = z.strictObject({
  status: z.enum(['known', 'known_missing', 'not_asked', 'no_access']),
  value: z.unknown().optional(),
  sourceNote: z.string().nullish(),
});

/**
 * One update: an absent part is unchanged, and a null action removes the action.
 * The action may be partly filled here, so the rules can name every missing field.
 */
export const updateInputSchema = z.strictObject({
  version: z.number().int().min(1),
  role: roleSchema,
  facts: z
    .strictObject({
      decision_maker: factInputSchema,
      budget: factInputSchema,
      decision_window: factInputSchema,
      special_request: factInputSchema,
    })
    .partial()
    .optional(),
  fit: z.strictObject({ value: fitSchema, reason: z.string().nullish() }).optional(),
  action: z
    .strictObject({
      text: z.string().nullish(),
      owner: ownerSchema.nullish(),
      followUpDate: z.string().nullish(),
    })
    .nullable()
    .optional(),
});

export type UpdateInput = z.infer<typeof updateInputSchema>;

/** The manager's choice: up to three prospects, with a reason for each one not suggested. */
export const planInputSchema = z.strictObject({
  revision: z.number().int().min(1),
  role: roleSchema,
  slots: z.array(z.strictObject({ prospectId: filledText, reason: z.string().nullish() })).max(3),
});

export type PlanInput = z.infer<typeof planInputSchema>;

/** Longest call note sent to the model. */
export const MAX_NOTE_LENGTH = 2000;
export const noteInputSchema = z.strictObject({
  note: z.string().trim().min(MIN_TEXT_LENGTH).max(MAX_NOTE_LENGTH),
});
export const compareInputSchema = z
  .array(filledText)
  .min(2)
  .max(3)
  .refine((ids) => new Set(ids).size === ids.length);
