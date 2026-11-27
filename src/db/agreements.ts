import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { agreements, payments } from './schema.ts';

export interface AgreementUpsertInput {
  externalId: string;
  agreementCode: string;
  ownerUid: string;
  workerName: string;
  employerName: string;
  workCategory: string;
  workDescription: string;
  wageAmount: number;
  wageType: string;
  workingUnits: number;
  startDate: string;
  endDate: string;
  paymentFrequency: string;
  paymentDueDate: string;
  paymentMethod: string;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  additionalConditions?: string | null;
  status: string;
  workerConfirmedAt?: string | null;
  employerConfirmedAt?: string | null;
  modificationNote?: string | null;
  cancelledAt?: string | null;
  voiceTranscript?: string | null;
  createdByRole: string;
}

export async function listUserAgreements(ownerUid: string) {
  try {
    const agRows = await db
      .select()
      .from(agreements)
      .where(eq(agreements.ownerUid, ownerUid))
      .orderBy(desc(agreements.updatedAt));

    const payRows = await db
      .select()
      .from(payments)
      .where(eq(payments.ownerUid, ownerUid))
      .orderBy(desc(payments.recordedAt));

    const paymentsByAgreement: Record<string, typeof payRows> = {};
    for (const row of payRows) {
      if (!paymentsByAgreement[row.agreementExternalId]) {
        paymentsByAgreement[row.agreementExternalId] = [];
      }
      paymentsByAgreement[row.agreementExternalId].push(row);
    }

    return agRows.map((ag) => ({
      ...ag,
      payments: paymentsByAgreement[ag.externalId] || [],
    }));
  } catch (error) {
    console.error('Failed to list SQL agreements:', error);
    throw new Error('Unable to load wage agreements right now.', { cause: error });
  }
}

export async function upsertUserAgreement(input: AgreementUpsertInput) {
  try {
    const existing = await db
      .select({ ownerUid: agreements.ownerUid })
      .from(agreements)
      .where(eq(agreements.externalId, input.externalId))
      .limit(1);

    if (existing.length > 0 && existing[0].ownerUid !== input.ownerUid) {
      throw new Error('Forbidden: agreement belongs to another account.');
    }

    const now = new Date();
    const result = await db
      .insert(agreements)
      .values({
        externalId: input.externalId,
        agreementCode: input.agreementCode,
        ownerUid: input.ownerUid,
        workerName: input.workerName,
        employerName: input.employerName,
        workCategory: input.workCategory,
        workDescription: input.workDescription,
        wageAmount: input.wageAmount,
        wageType: input.wageType,
        workingUnits: input.workingUnits,
        startDate: input.startDate,
        endDate: input.endDate,
        paymentFrequency: input.paymentFrequency,
        paymentDueDate: input.paymentDueDate,
        paymentMethod: input.paymentMethod,
        location: input.location ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        additionalConditions: input.additionalConditions ?? null,
        status: input.status,
        workerConfirmedAt: input.workerConfirmedAt ?? null,
        employerConfirmedAt: input.employerConfirmedAt ?? null,
        modificationNote: input.modificationNote ?? null,
        cancelledAt: input.cancelledAt ?? null,
        voiceTranscript: input.voiceTranscript ?? null,
        createdByRole: input.createdByRole,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: agreements.externalId,
        set: {
          workerName: input.workerName,
          employerName: input.employerName,
          workCategory: input.workCategory,
          workDescription: input.workDescription,
          wageAmount: input.wageAmount,
          wageType: input.wageType,
          workingUnits: input.workingUnits,
          startDate: input.startDate,
          endDate: input.endDate,
          paymentFrequency: input.paymentFrequency,
          paymentDueDate: input.paymentDueDate,
          paymentMethod: input.paymentMethod,
          location: input.location ?? null,
          latitude: input.latitude ?? null,
          longitude: input.longitude ?? null,
          additionalConditions: input.additionalConditions ?? null,
          status: input.status,
          workerConfirmedAt: input.workerConfirmedAt ?? null,
          employerConfirmedAt: input.employerConfirmedAt ?? null,
          modificationNote: input.modificationNote ?? null,
          cancelledAt: input.cancelledAt ?? null,
          voiceTranscript: input.voiceTranscript ?? null,
          updatedAt: now,
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Forbidden:')) {
      throw error;
    }
    console.error('Failed to upsert SQL agreement:', error);
    throw new Error('Unable to save wage agreement.', { cause: error });
  }
}

export async function recordSqlPayment(params: {
  externalId: string;
  agreementExternalId: string;
  ownerUid: string;
  amount: number;
  date: string;
  method: string;
  notes: string;
  recordedBy: string;
}) {
  try {
    const ag = await db
      .select({ externalId: agreements.externalId })
      .from(agreements)
      .where(
        and(
          eq(agreements.externalId, params.agreementExternalId),
          eq(agreements.ownerUid, params.ownerUid)
        )
      )
      .limit(1);

    if (ag.length === 0) {
      throw new Error('Agreement not found or access denied.');
    }

    const result = await db
      .insert(payments)
      .values({
        externalId: params.externalId,
        agreementExternalId: params.agreementExternalId,
        ownerUid: params.ownerUid,
        amount: params.amount,
        date: params.date,
        method: params.method,
        notes: params.notes,
        recordedBy: params.recordedBy,
      })
      .onConflictDoNothing({ target: payments.externalId })
      .returning();

    return result[0] || null;
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === 'Agreement not found or access denied.'
    ) {
      throw error;
    }
    console.error('Failed to record SQL payment:', error);
    throw new Error('Unable to record payment.', { cause: error });
  }
}

export async function deleteUserAgreement(externalId: string, ownerUid: string) {
  try {
    const deleted = await db
      .delete(agreements)
      .where(
        and(
          eq(agreements.externalId, externalId),
          eq(agreements.ownerUid, ownerUid)
        )
      )
      .returning({ externalId: agreements.externalId });
    return deleted.length > 0;
  } catch (error) {
    console.error('Failed to delete SQL agreement:', error);
    throw new Error('Unable to delete wage agreement.', { cause: error });
  }
}
