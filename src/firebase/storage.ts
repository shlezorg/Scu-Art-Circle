import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from './config';

const mediaTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime']);

export async function uploadMediaAsset(file: File, folder: string) {
  if (!mediaTypes.has(file.type)) throw new Error('Choose a JPEG, PNG, WebP, GIF, AVIF, MP4, WebM or MOV file.');
  if (!file.size || file.size > 25 * 1024 * 1024) throw new Error('Choose a file up to 25 MB.');
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120);
  const path = 'media/' + folder + '/' + crypto.randomUUID() + '-' + safeName;
  const upload = await uploadBytes(ref(storage, path), file, { contentType: file.type });
  try {
    return { url: await getDownloadURL(upload.ref), path };
  } catch (error) {
    await deleteObject(upload.ref).catch(() => {});
    throw error;
  }
}

export async function deleteMediaAsset(path: string) {
  if (!path.startsWith('media/')) return;
  try {
    await deleteObject(ref(storage, path));
  } catch (error) {
    if ((error as { code?: string }).code !== 'storage/object-not-found') throw error;
  }
}
