import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase/config';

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
  const request = httpsCallable<void, HomepageShowcase>(
    functions, 'homepageShowcase', import.meta.env.DEV ? { timeout: 4000 } : undefined
  );

  if (import.meta.env.DEV) {
    try {
      return (await request()).data;
    } catch {
      const [{ gallerySeed, boardSeed }, { selectPhotos, selectBoard }] = await Promise.all([
        import('../../functions/showcaseSeed.js'),
        import('../../functions/showcase.js')
      ]);
      return { photos: selectPhotos(gallerySeed), board: selectBoard(boardSeed), preview: true };
    }
  }

  return (await request()).data;
}

export async function manageAdmin(data: Record<string, unknown>) {
  await httpsCallable(functions, 'manageAdmin')(data);
}

export async function submitRsvp(eventId: string, name: string, email: string) {
  await httpsCallable(functions, 'submitRsvp')({ eventId, name, email });
}
