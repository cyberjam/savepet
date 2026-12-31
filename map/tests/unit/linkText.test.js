import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  describeAppliedLink,
  describeKeptSearch,
} from '../../site/static/js/ui/linkText.js';
import { createState, YEONNAM } from './support/fixtures.js';

const LINKED = createState({
  place: YEONNAM,
  lostDay: '20261220',
  species: 'dog',
});

test('북마크와 다른 조건으로 열었을 때만 알린다', () => {
  const keep = (changes) =>
    describeKeptSearch({ ...LINKED, ...changes }, LINKED);
  const elsewhere = { ...YEONNAM, name: '서울 마포구 망원동', lat: 37.55 };
  [
    { place: elsewhere },
    { species: 'cat' },
    { lostDay: '20261218' },
    // 날짜가 같아도 하루를 지정한 것과 이전으로 지정한 것은 다른 조건이다
    { isLostEarlier: true },
    { preferredRadiusKm: 5, radiusKm: 5 },
  ].forEach((changes) =>
    assert.equal(
      keep(changes),
      '최근 검색 조건으로 열었어요',
      JSON.stringify(changes),
    ),
  );
  assert.equal(keep({}), '');
  // 화면에 적지 않는 조건만 다르면 알리지 않는다
  assert.equal(keep({ place: { ...YEONNAM, name: '연남동' } }), '');
});

test('공고가 없어도 직접 선택한 반경은 북마크와 다른 조건이 아니다', () => {
  const chosen = { ...LINKED, preferredRadiusKm: 3, radiusKm: 3 };
  const expanded = { ...chosen, radiusKm: 10, expandedFromKm: 3 };
  assert.equal(describeKeptSearch(chosen, expanded), '');
});

test('링크로 바뀐 내용을 알리고, 바뀐 것이 없으면 알리지 않는다', () => {
  const previous = createState({ place: YEONNAM, verdicts: { 1: 'held' } });
  const verdicts = { ...previous.verdicts, 2: 'candidate', 3: 'candidate' };
  assert.equal(
    describeAppliedLink(previous, { ...LINKED, verdicts }),
    '링크의 실종 조건을 적용했어요',
  );
  assert.equal(
    describeAppliedLink(previous, { ...previous, verdicts }),
    '링크의 ‘같아요’ 공고 2마리를 추가했어요',
  );
  assert.equal(describeAppliedLink(previous, previous), '');
});
