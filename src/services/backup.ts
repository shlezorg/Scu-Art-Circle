import { doc, writeBatch } from 'firebase/firestore';
import { db } from '../firebase/config';
import { getCollectionData, getDocument } from '../firebase/firestore';

const singletons = ['settings', 'hero', 'about', 'showcase'];
const collections = ['categories', 'events', 'gallery', 'team', 'announcements'];

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export async function exportSiteContent() {
  const content = await Promise.all([
    ...singletons.map(async name => [name, await getDocument(name, 'singleton')]),
    ...collections.map(async name => [name, await getCollectionData(name)])
  ]);
  return { version: 1, ...Object.fromEntries(content) };
}

export async function restoreSiteContent(backup: unknown) {
  if (!record(backup) || (backup.version !== undefined && backup.version !== 1)) {
    throw new Error('Select a supported Art Circle content backup.');
  }

  const writes: { name: string; id: string; fields: Record<string, unknown> }[] = [];
  for (const name of singletons) {
    const value = backup[name];
    if (value === null || value === undefined) continue;
    if (!record(value)) throw new Error('Invalid content for ' + name + '.');
    const fields = { ...value };
    delete fields.id;
    if (Object.keys(fields).length) writes.push({ name, id: 'singleton', fields });
  }
  for (const name of collections) {
    if (backup[name] === undefined) continue;
    const entries = backup[name];
    if (!Array.isArray(entries)) throw new Error('Invalid content for ' + name + '.');
    const seen = new Set<string>();
    for (const entry of entries) {
      if (!record(entry) || typeof entry.id !== 'string' || !entry.id || entry.id.includes('/') || seen.has(entry.id)) {
        throw new Error('Invalid or duplicate document ID in ' + name + '.');
      }
      const { id, ...fields } = entry;
      seen.add(id);
      writes.push({ name, id, fields });
    }
  }

  if (!writes.length) throw new Error('The file contains no website content.');
  if (writes.length > 500) throw new Error('This file exceeds Firestore’s limit of 500 restores per batch.');
  const batch = writeBatch(db);
  for (const { name, id, fields } of writes) batch.set(doc(db, name, id), fields, { merge: true });
  await batch.commit();
}
