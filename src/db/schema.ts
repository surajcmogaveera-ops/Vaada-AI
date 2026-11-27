import { relations } from 'drizzle-orm';
import {
  doublePrecision,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  preferredRole: text('preferred_role').notNull().default('worker'),
  preferredLang: text('preferred_lang').notNull().default('en'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const agreements = pgTable('agreements', {
  id: serial('id').primaryKey(),
  externalId: text('external_id').notNull().unique(),
  agreementCode: text('agreement_code').notNull().unique(),
  ownerUid: text('owner_uid')
    .references(() => users.uid)
    .notNull(),
  workerName: text('worker_name').notNull(),
  employerName: text('employer_name').notNull(),
  workCategory: text('work_category').notNull(),
  workDescription: text('work_description').notNull(),
  wageAmount: integer('wage_amount').notNull(),
  wageType: text('wage_type').notNull(),
  workingUnits: integer('working_units').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  paymentFrequency: text('payment_frequency').notNull(),
  paymentDueDate: text('payment_due_date').notNull(),
  paymentMethod: text('payment_method').notNull(),
  location: text('location'),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  additionalConditions: text('additional_conditions'),
  status: text('status').notNull(),
  workerConfirmedAt: text('worker_confirmed_at'),
  employerConfirmedAt: text('employer_confirmed_at'),
  modificationNote: text('modification_note'),
  cancelledAt: text('cancelled_at'),
  voiceTranscript: text('voice_transcript'),
  createdByRole: text('created_by_role').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  externalId: text('external_id').notNull().unique(),
  agreementExternalId: text('agreement_external_id')
    .references(() => agreements.externalId, { onDelete: 'cascade' })
    .notNull(),
  ownerUid: text('owner_uid')
    .references(() => users.uid)
    .notNull(),
  amount: integer('amount').notNull(),
  date: text('date').notNull(),
  method: text('method').notNull(),
  notes: text('notes').notNull().default(''),
  recordedBy: text('recorded_by').notNull(),
  recordedAt: timestamp('recorded_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  agreements: many(agreements),
  payments: many(payments),
}));

export const agreementsRelations = relations(agreements, ({ one, many }) => ({
  owner: one(users, {
    fields: [agreements.ownerUid],
    references: [users.uid],
  }),
  payments: many(payments),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  agreement: one(agreements, {
    fields: [payments.agreementExternalId],
    references: [agreements.externalId],
  }),
  owner: one(users, {
    fields: [payments.ownerUid],
    references: [users.uid],
  }),
}));
