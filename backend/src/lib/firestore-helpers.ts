import { DocumentData, DocumentSnapshot, Timestamp } from 'firebase-admin/firestore';
import { getDb } from './firebase';

export function toDate(value: unknown): Date {
  if (value instanceof Date) return value;
  if (value instanceof Timestamp) return value.toDate();
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return new Date(value);
  }
  return new Date();
}

export function toNullableDate(value: unknown): Date | null {
  if (value === null || value === undefined) return null;
  return toDate(value);
}

/**
 * Recursively converts Firestore Timestamp fields in a document to JS Date objects.
 */
export function convertTimestamps<T>(data: DocumentData): T {
  if (data === null || data === undefined) return data as T;
  if (data instanceof Timestamp) return data.toDate() as unknown as T;
  if (Array.isArray(data)) {
    return data.map((item) => convertTimestamps(item)) as unknown as T;
  }
  if (typeof data === 'object' && !(data instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(data)) {
      out[k] = convertTimestamps(v);
    }
    return out as T;
  }
  return data as T;
}

export function docToData<T extends { id: string }>(snap: DocumentSnapshot): T | null {
  if (!snap.exists) return null;
  const raw = snap.data();
  if (!raw) return null;
  return convertTimestamps<T>({ ...raw, id: snap.id });
}

export function snapToList<T extends { id: string }>(
  docs: FirebaseFirestore.QueryDocumentSnapshot[]
): T[] {
  return docs.map((d) => convertTimestamps<T>({ ...d.data(), id: d.id }));
}

export function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

/**
 * Fetch multiple documents by ID in batches using db.getAll().
 */
export async function getDocsMapByIds<T extends { id: string }>(
  collectionName: string,
  ids: string[]
): Promise<Map<string, T>> {
  const map = new Map<string, T>();
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  if (uniqueIds.length === 0) return map;

  const db = getDb();
  const col = db.collection(collectionName);

  for (const chunk of chunkArray(uniqueIds, 100)) {
    const refs = chunk.map((id) => col.doc(id));
    const snaps = await db.getAll(...refs);
    for (const snap of snaps) {
      const data = docToData<T>(snap);
      if (data) {
        map.set(data.id, data);
      }
    }
  }

  return map;
}

/**
 * Query documents where a field is in a list of values (handles Firestore's 30-item `in` limit).
 */
export async function queryWhereIn<T extends { id: string }>(
  collectionName: string,
  field: string,
  values: string[]
): Promise<T[]> {
  const uniqueValues = Array.from(new Set(values.filter(Boolean)));
  if (uniqueValues.length === 0) return [];

  const db = getDb();
  const col = db.collection(collectionName);
  const results: T[] = [];

  for (const chunk of chunkArray(uniqueValues, 30)) {
    const snap = await col.where(field, 'in', chunk).get();
    results.push(...snapToList<T>(snap.docs));
  }

  return results;
}

export function seatHoldDocId(showtimeId: string, seatId: string): string {
  return `${showtimeId}_${seatId}`;
}
