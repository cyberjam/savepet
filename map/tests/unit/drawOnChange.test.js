import assert from 'node:assert/strict';
import { test } from 'node:test';

import { drawOnChange } from '../../site/static/js/ui/drawOnChange.js';

/** 그리기를 요청한 내용 가운데 실제로 그린 것만 모은다 */
const drawAll = (contents) => {
  const drawn = [];
  const draw = drawOnChange((content) => drawn.push(content));
  contents.forEach((content) => draw(content));
  return drawn;
};

test('직전과 내용이 같으면 다시 그리지 않는다', () => {
  const play = { label: '2주' };
  const stop = { label: '정지' };
  assert.deepEqual(drawAll([play, { ...play }, stop, stop, play]), [
    play,
    stop,
    play,
  ]);
});
