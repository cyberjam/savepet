import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextSpecies } from '../../site/static/js/ui/panel/speciesChoices.js';

test('종류 버튼은 누를 때마다 강아지, 고양이, 전체로 바뀐다', () => {
  assert.equal(nextSpecies(null), 'dog');
  assert.equal(nextSpecies('dog'), 'cat');
  assert.equal(nextSpecies('cat'), null);
});
