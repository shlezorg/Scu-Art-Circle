import { gallerySeed, boardSeed } from '../../functions/showcaseSeed.js';
import { selectPhotos, selectBoard } from '../../functions/showcase.js';

export function getBundledShowcase() {
  return { photos: selectPhotos(gallerySeed), board: selectBoard(boardSeed) };
}
