import assert from 'node:assert/strict';
import { test } from 'node:test';

import { listSpeciesFilters } from '../../site/static/js/ui/panel/speciesFilters.js';
import {
  createCatalog,
  createRecord,
  createState,
} from './support/fixtures.js';

const catalog = createCatalog([
  createRecord(),
  createRecord(),
  createRecord({ species: 'cat' }),
]);

const speciesFilters = (state) =>
  listSpeciesFilters({ catalog, state: createState(state) });

test('종류마다 공고 수를 센다', () => {
  assert.deepEqual(
    speciesFilters().map(({ label, count }) => [label, count]),
    [
      ['전체', 3],
      ['강아지', 2],
      ['고양이', 1],
    ],
  );
});

test('종류를 고르지 않았으면 전체를 선택된 것으로 본다', () => {
  const selectedLabels = (state) =>
    speciesFilters(state)
      .filter(({ isSelected }) => isSelected)
      .map(({ label }) => label);
  assert.deepEqual(selectedLabels(), ['전체']);
  assert.deepEqual(selectedLabels({ species: 'cat' }), ['고양이']);
});
