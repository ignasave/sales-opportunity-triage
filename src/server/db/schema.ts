import { sql } from 'drizzle-orm';
import { check, date, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import type { Facts } from '../../contracts/types/fact.js';
import type { Fit, NextAction } from '../../contracts/types/prospect.js';
import type { HistoryEntry, Plan } from '../../contracts/types/workspace.js';

/** One row, id 1: the sample day, the revision and the confirmed plan. */
export const workspace = pgTable(
  'workspace',
  {
    id: integer('id').primaryKey().default(1),
    sampleDay: date('sample_day').notNull(),
    seededAt: timestamp('seeded_at', { withTimezone: true }).notNull(),
    revision: integer('revision').notNull(),
    plan: jsonb('plan').$type<Plan>(),
  },
  (table) => [check('workspace_single_row', sql`${table.id} = 1`)],
);

/** Lane, reasons and order are computed on read and never stored here (FR-5). */
export const prospects = pgTable(
  'prospects',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    potentialAcvUsd: integer('potential_acv_usd').notNull(),
    fit: text('fit').$type<Fit>().notNull(),
    fitReason: text('fit_reason'),
    facts: jsonb('facts').$type<Facts>().notNull(),
    nextAction: jsonb('next_action').$type<NextAction>(),
    version: integer('version').notNull(),
  },
  (table) => [check('prospects_potential_acv_usd_positive', sql`${table.potentialAcvUsd} > 0`)],
);

/** Append-only between Resets. */
export const changes = pgTable('changes', {
  id: uuid('id').primaryKey().defaultRandom(),
  prospectId: text('prospect_id'),
  kind: text('kind').$type<HistoryEntry['kind']>().notNull(),
  role: text('role').$type<HistoryEntry['role']>().notNull(),
  summary: text('summary').notNull(),
  before: jsonb('before').notNull(),
  after: jsonb('after').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
