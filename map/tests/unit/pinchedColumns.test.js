import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  afterPinch,
  clampColumns,
  whilePinching,
} from '../../site/static/js/ui/noticeList/pinchedColumns.js';

const isClose = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 0.001, `${actual} ≠ ${expected}`);

/** 화면의 폭을 1 로 볼 때 사진 한 장의 폭 */
const widthOf = ({ columns, scale }) => scale / columns;

test('손가락을 벌리면 열이 줄고, 오므리면 는다', () => {
  assert.equal(afterPinch(3, 1.5).columns, 2);
  assert.equal(afterPinch(3, 3).columns, 1);
  assert.equal(afterPinch(3, 0.6).columns, 5);
  assert.equal(afterPinch(3, 1.1).columns, 3);
});

test('열이 바뀌는 순간에도 사진의 크기는 손가락이 벌어진 만큼이다', () => {
  [0.7, 0.99, 1, 1.01, 1.4, 1.49, 1.51, 2.5].forEach((ratio) => {
    isClose(widthOf(whilePinching(3, ratio)), ratio / 3);
    isClose(widthOf(afterPinch(3, ratio)), ratio / 3);
  });
});

test('손가락을 대기만 하면 열을 바꾸지 않는다', () => {
  [0.98, 1, 1.02].forEach((ratio) =>
    assert.equal(whilePinching(3, ratio).columns, 3),
  );
});

test('1열과 5열을 넘지 않고, 더 벌리거나 오므려도 조금만 따라간다', () => {
  const largest = whilePinching(1, 10);
  assert.equal(largest.columns, 1);
  assert.ok(largest.scale > 1 && largest.scale < 1.2);
  const smallest = whilePinching(5, 0.1);
  assert.equal(smallest.columns, 5);
  assert.ok(smallest.scale < 1 && smallest.scale > 0.85);
  assert.deepEqual([0, 6].map(clampColumns), [1, 5]);
});
