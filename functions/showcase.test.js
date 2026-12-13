import assert from 'node:assert/strict';
import { access } from 'node:fs/promises';
import test from 'node:test';
import { selectBoard, selectPhotos } from './showcase.js';
import { boardSeed, gallerySeed } from './showcaseSeed.js';

const first = { id: 'a', src: '/ASSETS/images/first.jpg', title: 'First', featured: true };
const second = { id: 'b', src: 'https://example.test/second.webp', title: 'Second', displayOrder: 1 };

test('returns every valid photo in display order, regardless of the legacy featured flag', () => {
  assert.deepEqual(selectPhotos([first, second]).map(photo => photo.id), ['b', 'a']);
  assert.deepEqual(selectPhotos([]), []);
});

test('excludes video and unsafe media while retaining valid photos', () => {
  const video = { id: 'v', src: 'https://example.test/o/media%2Fshow.MP4?alt=media' };
  const unsafe = { id: 'x', src: 'javascript:alert(1)' };
  assert.deepEqual(selectPhotos([video, unsafe]), []);
  assert.deepEqual(selectPhotos([video, unsafe, first, second]).map(photo => photo.id), ['b', 'a']);
});

test('shows all current board members and their public profiles in display order', () => {
  const members = [
    { id: 'vp', name: 'Vice', active: true, role: 'Vice President', displayOrder: 2, phone: 'private' },
    { id: 'p2', name: 'Second', active: true, role: 'President', displayOrder: 4 },
    { id: 'p1', name: 'First', active: true, role: 'President', displayOrder: 1, email: 'private@example.test' },
    { id: 'p0', name: 'Inactive', active: false, role: 'President', displayOrder: 0 },
    { id: 's', name: 'Secretary', active: true, role: 'Secretary', displayOrder: 3, bio: 'Coordinates meetings.', image: '/ASSETS/profile.jpg' },
    { id: 'legacy', name: 'Legacy coordinator', role: 'Event Coordinates' }
  ];
  const board = selectBoard(members);
  assert.deepEqual(board.map(member => member.id), ['p1', 'vp', 's', 'p2', 'legacy']);
  assert.equal(Object.hasOwn(board[0], 'email'), false);
  assert.equal(Object.hasOwn(board[1], 'phone'), false);
  assert.equal(board[2].bio, 'Coordinates meetings.');
  assert.equal(board[2].image, '/ASSETS/profile.jpg');
  assert.equal(board[4].role, 'Event Coordinator');
});

test('all 25 original gallery photos and 11 board portraits are bundled', async () => {
  assert.equal(selectPhotos(gallerySeed).length, 25);
  assert.equal(selectBoard(boardSeed).length, 11);
  await Promise.all([...gallerySeed.map(photo => photo.src), ...boardSeed.map(member => member.image)]
    .map(path => access(new URL('../public' + path, import.meta.url))));
});
