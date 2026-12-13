import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot,
  query, setDoc, updateDoc, where, serverTimestamp, Timestamp, writeBatch, runTransaction
} from 'firebase/firestore';
import type { DocumentData, DocumentSnapshot } from 'firebase/firestore';
import { db } from './config';

function record(snapshot: DocumentSnapshot) {
  const data = snapshot.data();
  if (!data) return null;
  return {
    ...Object.fromEntries(Object.entries(data).map(([key, value]) => [
      key, value instanceof Timestamp ? value.toDate().toISOString() : value
    ])),
    id: snapshot.id
  } as DocumentData;
}

export async function getDocument(name: string, id: string) {
  return record(await getDoc(doc(db, name, id)));
}

export async function getCollectionData(name: string) {
  return (await getDocs(collection(db, name))).docs.map(record);
}

export async function setDocument(name: string, id: string, data: DocumentData) {
  const fields = { ...data };
  delete fields.id;
  await setDoc(doc(db, name, id), fields, { merge: true });
}

export async function addDocument(name: string, data: DocumentData) {
  return (await addDoc(collection(db, name), data)).id;
}

export async function updateDocument(name: string, id: string, data: DocumentData) {
  await updateDoc(doc(db, name, id), data);
}

export async function deleteDocument(name: string, id: string) {
  await deleteDoc(doc(db, name, id));
}

export function subscribeToCollection(
  name: string,
  receive: (data: DocumentData[]) => void,
  onError: (error: Error) => void,
  visibility?: { field: string; value: string | boolean }
) {
  const ref = collection(db, name);
  const source = visibility ? query(ref, where(visibility.field, '==', visibility.value)) : ref;
  return onSnapshot(source, snapshot => receive(snapshot.docs.flatMap(item => record(item) ?? [])), onError);
}

export function subscribeToDocument(
  name: string,
  id: string,
  receive: (data: DocumentData | null) => void,
  onError: (error: Error) => void
) {
  return onSnapshot(doc(db, name, id), snapshot => receive(record(snapshot)), onError);
}

export { serverTimestamp };

export async function updateTeamOrder(firstId: string, firstOrder: number, secondId: string, secondOrder: number) {
  const batch = writeBatch(db);
  batch.update(doc(db, 'team', firstId), { displayOrder: firstOrder });
  batch.update(doc(db, 'team', secondId), { displayOrder: secondOrder });
  await batch.commit();
}

export async function createDocument(name: string, id: string, data: DocumentData) {
  const reference = doc(db, name, id);
  await runTransaction(db, async transaction => {
    if ((await transaction.get(reference)).exists()) throw new Error('An item already uses this identifier.');
    const fields = { ...data };
    delete fields.id;
    transaction.set(reference, fields);
  });
}
