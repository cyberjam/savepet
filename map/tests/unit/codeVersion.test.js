import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isOldCode } from '../../site/static/js/data/codeVersion.js';

test('실행 중인 코드의 폴더가 배포된 폴더와 다르면 이전 코드로 본다', () => {
  const base = 'https://example.com/service/';
  const latest = { staticPath: 'static-22222222' };
  assert.equal(isOldCode(latest, `${base}static-22222222/`, base), false);
  assert.equal(isOldCode(latest, `${base}static-11111111/`, base), true);
});
