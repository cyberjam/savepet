import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  follow,
  settle,
  toggle,
  velocityOf,
  WHOLE,
} from '../../site/static/js/ui/sheet/photoPlacement.js';

/** 휴대폰 화면의 폭에 맞춘 가로 사진. 원래 크기에서는 400 × 300 으로 보인다 */
const SIZES = {
  photo: { width: 720, height: 540 },
  screen: { width: 400, height: 800 },
};
/** 휴대폰 화면의 높이에 맞춘 세로 사진. 원래 크기에서는 300 × 800 으로 보인다 */
const TALL_SIZES = {
  photo: { width: 270, height: 720 },
  screen: { width: 400, height: 800 },
};
const CENTER = { x: 0, y: 0 };
const STILL = { x: 0, y: 0 };

/** 화면의 이 자리에 보이는 사진의 부분. 사진의 가운데에서 원래 크기로 잰다 */
const partAt = ({ x, y }, placement) => ({
  x: (x - placement.x) / placement.scale,
  y: (y - placement.y) / placement.scale,
});

test('손가락을 벌린 만큼 커지고, 손가락 사이에 있던 부분이 손가락을 따라간다', () => {
  const from = { x: 50, y: 20 };
  const to = { x: 80, y: 90 };
  const placement = follow(WHOLE, { from, to, ratio: 3 }, TALL_SIZES);
  assert.equal(placement.scale, 3);
  assert.deepEqual(partAt(to, placement), partAt(from, WHOLE));
});

test('사진이 화면을 벗어나게 밀지 않고, 화면보다 낮은 사진은 가운데에 둔다', () => {
  const zoomed = { scale: 2, x: 0, y: 0 };
  const fingers = { from: CENTER, to: { x: 900, y: 900 }, ratio: 1 };
  assert.deepEqual(follow(zoomed, fingers, SIZES), { scale: 2, x: 200, y: 0 });
});

test('원래보다 작아지거나 4배보다 커지지 않는다', () => {
  const pinch = (ratio) =>
    follow(WHOLE, { from: CENTER, to: CENTER, ratio }, SIZES).scale;
  assert.equal(pinch(0.3), 1);
  assert.equal(pinch(9), 4);
  // 가장 크게 확대한 뒤에는 더 벌려도 보던 자리가 그대로다
  const largest = { scale: 4, x: 0, y: 0 };
  const point = { x: 50, y: 0 };
  const fingers = { from: point, to: point, ratio: 2 };
  assert.deepEqual(follow(largest, fingers, SIZES), largest);
});

test('더블 탭하면 탭한 부분이 제자리에서 커지고, 확대한 사진은 원래대로 돌아온다', () => {
  const point = { x: 100, y: 0 };
  const zoomed = toggle(WHOLE, point, SIZES);
  assert.equal(zoomed.scale, 2.5);
  assert.deepEqual(partAt(point, zoomed), point);
  assert.deepEqual(toggle(zoomed, point, SIZES), WHOLE);
  assert.deepEqual(toggle({ ...WHOLE, scale: 1.3 }, point, SIZES), WHOLE);
});

test('조금만 커진 사진은 손을 떼면 원래 크기로 돌아온다', () => {
  assert.deepEqual(settle({ scale: 1.1, x: 10, y: 0 }, STILL, SIZES), WHOLE);
  const zoomed = { scale: 1.3, x: 10, y: 0 };
  assert.deepEqual(settle(zoomed, STILL, SIZES), zoomed);
});

test('빠르게 밀었다 놓으면 밀던 쪽으로 더 가되 사진의 끝에서 멈춘다', () => {
  const zoomed = { scale: 3, x: 0, y: 0 };
  const settleAfter = (speed) =>
    settle(zoomed, { x: speed, y: speed }, TALL_SIZES);
  const { x, y } = settleAfter(-1);
  assert.ok(x < -100 && y < -100);
  assert.deepEqual(settleAfter(-9), { scale: 3, x: -250, y: -800 });
});

test('손을 떼기 직전의 움직임으로 속도를 잰다', () => {
  const moves = [0, 950, 1000].map((time) => ({ x: time / 2, y: -time, time }));
  assert.deepEqual(velocityOf(moves, 1000), { x: 0.5, y: -1 });
  // 밀다가 멈춘 뒤에 손을 떼면 더 움직이지 않는다
  assert.deepEqual(velocityOf(moves, 1200), STILL);
  assert.deepEqual(velocityOf([], 1000), STILL);
});

test('손을 떼며 잠깐 흔들린 것은 빠르게 민 것으로 보지 않는다', () => {
  const jitter = [
    { x: 0, y: 0, time: 990 },
    { x: 5, y: 0, time: 995 },
  ];
  assert.deepEqual(velocityOf(jitter, 1000), { x: 0.1, y: 0 });
});
