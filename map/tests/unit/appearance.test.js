import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  criteriaFor,
  hasAppearance,
  isSelectable,
  isSimilar,
  keepForSpecies,
  NO_APPEARANCE,
  similarity,
} from '../../site/static/js/domain/appearance.js';
import { createCatalog, createRecord } from './support/fixtures.js';

const createNotice = (overrides) =>
  createCatalog([createRecord(overrides)]).notices[0];
const wanted = (changes) => ({ ...NO_APPEARANCE, ...changes });

/** 한 조건만 골랐을 때의 유사도 점수 */
const scoreOf = (overrides, changes) =>
  similarity(createNotice(overrides), wanted(changes));

test('조건을 고르지 않으면 모든 공고가 비슷하고 점수는 0이다', () => {
  assert.equal(hasAppearance(NO_APPEARANCE), false);
  assert.equal(isSimilar(createNotice(), NO_APPEARANCE), true);
  assert.equal(similarity(createNotice(), NO_APPEARANCE), 0);
});

test('비슷한 공고에는 고른 값과 어긋나는 공고만 빼고, 값이 없는 공고는 넣는다', () => {
  const isListed = (overrides, changes) =>
    isSimilar(createNotice(overrides), wanted(changes));
  assert.equal(isListed({ weightKg: 22 }, { size: 'large' }), true);
  assert.equal(isListed({ weightKg: 8 }, { size: 'large' }), false);
  assert.equal(isListed({ weightKg: null }, { size: 'large' }), true);
  assert.equal(isListed({ sex: 'female' }, { sex: 'male' }), false);
  assert.equal(isListed({ sex: 'unknown' }, { sex: 'male' }), true);
  assert.equal(isListed({ colorGroups: [] }, { color: 'white' }), true);
});

test('삼색은 흰색, 검정, 갈색이 모두 있어야 한다', () => {
  const calico = createNotice({ colorGroups: ['white', 'black', 'brown'] });
  const twoColors = createNotice({ colorGroups: ['white', 'black'] });
  assert.equal(isSimilar(calico, wanted({ color: 'calico' })), true);
  assert.equal(isSimilar(twoColors, wanted({ color: 'calico' })), false);
});

test('일치하면 2점, 비슷하거나 모르면 1점, 다르면 0점이다', () => {
  const sizeScoreOf = (weightKg) => scoreOf({ weightKg }, { size: 'medium' });
  assert.deepEqual([12, 8, null, 3].map(sizeScoreOf), [2, 1, 1, 0]);
});

test('성별은 일치해도 다른 조건보다 점수가 낮다', () => {
  const sexScoreOf = (sex) => scoreOf({ sex }, { sex: 'male' });
  assert.deepEqual(['male', 'unknown', 'female'].map(sexScoreOf), [1.5, 1, 0]);
});

test('유사도는 고른 조건의 점수를 더한 값이다', () => {
  const changes = { color: 'brown', size: 'small', sex: 'female' };
  assert.equal(scoreOf({}, changes), 2 + 2 + 0);
});

test('고양이에게만 크기를 묻지 않는다', () => {
  const namesFor = (species) => criteriaFor(species).map(({ name }) => name);
  const all = ['color', 'size', 'sex'];
  [null, 'dog'].forEach((species) => assert.deepEqual(namesFor(species), all));
  assert.deepEqual(namesFor('cat'), ['color', 'sex']);
});

test('종류를 바꾸면 바꾼 종류에게 묻지 않는 조건을 지운다', () => {
  const appearance = { color: 'white', size: 'small', sex: 'male' };
  assert.deepEqual(keepForSpecies(appearance, 'dog'), appearance);
  assert.deepEqual(keepForSpecies(appearance, 'cat'), {
    ...appearance,
    size: '',
  });
});

test('정해진 선택지에 없는 값은 고를 수 없다', () => {
  const canSelect = (name, value) =>
    isSelectable(
      criteriaFor(null).find((criterion) => criterion.name === name),
      value,
    );
  assert.equal(canSelect('color', 'calico'), true);
  assert.equal(canSelect('size', 'middle'), false);
});
