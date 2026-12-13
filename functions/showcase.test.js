import assert from 'node:assert/strict';
import test from 'node:test';
import { selectBoard, selectPhoto } from './showcase.js';

const first = { id: 'a', src: '/ASSETS/images/first.jpg', title: 'First', featured: true };
const second = { id: 'b', src: 'https://example.test/second.webp', title: 'Second' };

test('selects exactly the chosen photo, with a stable legacy fallback', () => {
  assert.equal(selectPhoto([first, second], 'b')?.id, 'b');
  assert.equal(selectPhoto([second, first], 'missing')?.id, 'a');
  assert.equal(selectPhoto([]), null);
});

test('excludes video and unsafe media, even when selected', () => {
  const video = { id: 'v', src: 'https://example.test/o/media%2Fshow.MP4?alt=media' };
  const unsafe = { id: 'x', src: 'javascript:alert(1)' };
  assert.equal(selectPhoto([video, unsafe], 'v'), null);
  assert.equal(selectPhoto([video, unsafe, first], 'v')?.id, 'a');
});

test('shows one active president and one active vice president without contact details', () => {
  const members = [
    { id: 'vp', name: 'Vice', active: true, role: 'Vice-President', displayOrder: 1, phone: 'private' },
    { id: 'p2', name: 'Second', active: true, role: 'President', displayOrder: 3 },
    { id: 'p1', name: 'First', active: true, role: 'President', displayOrder: 2, email: 'private@example.test' },
    { id: 'p0', name: 'Inactive', active: false, role: 'President', displayOrder: 0 },
    { id: 's', name: 'Secretary', active: true, role: 'Secretary', displayOrder: 0 }
  ];
  const board = selectBoard(members);
  assert.deepEqual(board.map(member => [member.id, member.role]), [['p1', 'President'], ['vp', 'Vice President']]);
  assert.equal(Object.hasOwn(board[0], 'email'), false);
  assert.equal(Object.hasOwn(board[1], 'phone'), false);
});
