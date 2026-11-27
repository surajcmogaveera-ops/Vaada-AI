import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { ActivityEvent, Language, UserRole, WageAgreement } from '../types/vaada';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

const safeId = (raw: string): string =>
  raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'doc_default';

export async function syncUserProfileToFirestore(params: {
  uid: string;
  email: string;
  displayName: string;
  preferredRole: UserRole;
  preferredLanguage: Language;
}) {
  const path = `users/${safeId(params.uid)}/private/profile`;
  try {
    await setDoc(
      doc(db, 'users', safeId(params.uid), 'private', 'profile'),
      {
        uid: safeId(params.uid),
        email: params.email.slice(0, 254),
        displayName: (params.displayName || 'VAADA Member').slice(0, 120),
        preferredRole: params.preferredRole,
        preferredLanguage: params.preferredLanguage,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: false }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncAgreementToFirestore(
  agreement: WageAgreement,
  ownerUid: string
) {
  const id = safeId(agreement.id);
  const path = `agreements/${id}`;
  const totalPaid = agreement.payments.reduce((acc, p) => acc + p.amount, 0);

  const payload: Record<string, unknown> = {
    id,
    agreementCode: agreement.agreementCode
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '-')
      .slice(0, 32),
    ownerUid: safeId(ownerUid),
    workerName: agreement.workerName.trim().slice(0, 120) || 'Worker',
    employerName: agreement.employerName.trim().slice(0, 120) || 'Employer',
    workCategory: agreement.workCategory,
    workDescription: agreement.workDescription.trim().slice(0, 500) || 'Daily wage work',
    wageAmount: Math.max(1, Math.min(1000000, Math.round(agreement.wageAmount))),
    wageType: agreement.wageType,
    workingUnits: Math.max(1, Math.min(3650, Math.round(agreement.workingUnits))),
    startDate: agreement.startDate.slice(0, 10),
    endDate: agreement.endDate.slice(0, 10),
    paymentFrequency: agreement.paymentFrequency,
    paymentDueDate: agreement.paymentDueDate.slice(0, 10),
    paymentMethod: agreement.paymentMethod,
    status: agreement.status,
    totalPaid: Math.max(0, Math.min(100000000, Math.round(totalPaid))),
    createdByRole: agreement.createdByRole,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (agreement.location && agreement.location.trim()) {
    payload.location = agreement.location.trim().slice(0, 200);
  }
  if (agreement.additionalConditions && agreement.additionalConditions.trim()) {
    payload.additionalConditions = agreement.additionalConditions.trim().slice(0, 500);
  }

  try {
    await setDoc(doc(db, 'agreements', id), payload, { merge: false });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAgreementFromFirestore(agreementId: string) {
  const id = safeId(agreementId);
  const path = `agreements/${id}`;
  try {
    await deleteDoc(doc(db, 'agreements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncActivityToFirestore(
  activity: ActivityEvent,
  ownerUid: string
) {
  const id = safeId(activity.id);
  const path = `activities/${id}`;
  try {
    await setDoc(doc(db, 'activities', id), {
      id,
      ownerUid: safeId(ownerUid),
      agreementId: safeId(activity.agreementId),
      agreementCode: activity.agreementCode.slice(0, 32) || 'VDA-LOG',
      type: activity.type.slice(0, 64),
      actor: activity.actor,
      summary: activity.summary.slice(0, 400),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listFirestoreAgreements(ownerUid: string) {
  const path = 'agreements';
  try {
    const q = query(
      collection(db, 'agreements'),
      where('ownerUid', '==', safeId(ownerUid))
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data());
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
