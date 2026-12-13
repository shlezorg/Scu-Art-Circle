import type { BoardMember, ShowcasePhoto } from './adminApi';

export function getBundledShowcase(): { photos: ShowcasePhoto[]; board: BoardMember[] };
