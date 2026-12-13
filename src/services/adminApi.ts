import { httpsCallable } from 'firebase/functions';
import { functions, useEmulators } from '../firebase/config';

export interface ShowcasePhoto {
  id: string;
  src: string;
  title: string;
  category: string;
  desc: string;
  size: 'size-tall' | 'size-wide' | '';
}

export interface BoardMember {
  id: string;
  name: string;
  role: string;
  image: string;
  bio: string;
  linkedin: string;
  instagram: string;
  twitter: string;
}

interface HomepageShowcase {
  photos: ShowcasePhoto[];
  board: BoardMember[];
  preview?: true;
}

export async function getShowcase(): Promise<HomepageShowcase> {
  if (import.meta.env.DEV) {
    if (useEmulators) {
      try {
        const request = httpsCallable<void, HomepageShowcase>(functions, 'homepageShowcase', { timeout: 4000 });
        return (await request()).data;
      } catch {
        // The emulator may be stopped while the frontend is running.
      }
    }
    const { getBundledShowcase } = await import('./showcasePreview.js');
    return { ...getBundledShowcase(), preview: true };
  }

  return (await httpsCallable<void, HomepageShowcase>(functions, 'homepageShowcase')()).data;
}

export async function manageAdmin(data: Record<string, unknown>) {
  await httpsCallable(functions, 'manageAdmin')(data);
}

export async function submitRsvp(eventId: string, name: string, email: string) {
  await httpsCallable(functions, 'submitRsvp')({ eventId, name, email });
}
