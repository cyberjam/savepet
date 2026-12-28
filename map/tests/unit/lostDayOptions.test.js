import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import {
  describeElapsed,
  listLostDayOptions,
  lostDayLabel,
} from '../../site/static/js/ui/panel/lostDayOptions.js';
import { createState, freezeToday, TODAY } from './support/fixtures.js';

beforeEach(freezeToday);
afterEach(() => mock.timers.reset());

const COLLECTED = { firstDay: '20261125', lastDay: TODAY };

const listOptions = (conditions, collected = COLLECTED) =>
  listLostDayOptions(collected, createState(conditions));

const labelsOf = (options) => options.map(({ label }) => label);

test('수집 범위 일주일 전부터 오늘까지 하루씩, 그 이전은 하나로 묶어 나열한다', () => {
  const { days, linkedDay, others } = listOptions();
  const labels = labelsOf(days);
  assert.equal(labels.length, 38);
  assert.equal(labels[0], '11월 18일 수요일');
  assert.deepEqual(labels.slice(-4), [
    '12월 22일 화요일',
    '12월 23일 그저께',
    '12월 24일 어제',
    '12월 25일 오늘',
  ]);
  assert.equal(linkedDay, null);
  assert.deepEqual(labelsOf(others), ['11월 17일 이전', '날짜 모름']);
});

test('마지막 수집 뒤에 날짜가 바뀌어도 오늘을 고를 수 있다', () => {
  const { days } = listOptions({}, { ...COLLECTED, lastDay: '20261224' });
  assert.equal(days.at(-1).lostDay, TODAY);
});

test('지정한 날짜를 선택된 것으로, 그날부터 오늘까지를 찾는 기간으로 표시한다', () => {
  const { days, others } = listOptions({ lostDay: '20261223' });
  const readDays = (isMarked) =>
    days.filter(isMarked).map(({ lostDay }) => lostDay);
  assert.deepEqual(
    readDays(({ isSelected }) => isSelected),
    ['20261223'],
  );
  assert.deepEqual(
    readDays(({ isSinceLost }) => isSinceLost),
    ['20261223', '20261224', '20261225'],
  );
  assert.equal(
    others.some(({ isSelected }) => isSelected),
    false,
  );
});

test('링크로 받은 실종일이 목록보다 오래됐으면 그 날짜를 따로 담는다', () => {
  const { linkedDay } = listOptions({ lostDay: '20261101' });
  assert.equal(linkedDay.label, '11월 1일 일요일');
  assert.equal(linkedDay.isSelected, true);
  assert.equal(listOptions({ lostDay: '20261118' }).linkedDay, null);
});

test('이전으로 지정한 날짜는 목록의 첫날이 바뀌어도 유지한다', () => {
  const state = { lostDay: '20261110', isLostEarlier: true };
  const { days, linkedDay, others } = listOptions(state);
  const [earlier] = others;
  assert.equal(earlier.label, '11월 10일 이전');
  assert.equal(earlier.isSelected, true);
  assert.equal(linkedDay, null);
  assert.equal(
    days.every(({ isSinceLost }) => isSinceLost),
    true,
  );
});

test('같은 날짜여도 그날 하루와 그날 이전은 다른 선택지다', () => {
  const { linkedDay, others } = listOptions({ lostDay: '20261117' });
  const [earlier] = others;
  assert.equal(linkedDay.isSelected, true);
  assert.equal(earlier.isSelected, false);
  assert.deepEqual(
    [earlier.lostDay, earlier.isLostEarlier],
    ['20261117', true],
  );
});

test('버튼에는 지정한 실종일을 짧게 적는다', () => {
  const labelFor = (conditions) => lostDayLabel(createState(conditions));
  assert.equal(labelFor(), '실종일');
  assert.equal(labelFor({ lostDay: '20261118' }), '11/18 실종');
  assert.equal(
    labelFor({ lostDay: '20261117', isLostEarlier: true }),
    '11/17 이전 실종',
  );
});

test('선택지 위에는 요일과 지난 일수를 적는다', () => {
  const elapsed = (conditions) => describeElapsed(createState(conditions));
  assert.equal(elapsed(), '');
  assert.equal(elapsed({ lostDay: TODAY }), '12월 25일 (금) · 오늘');
  assert.equal(elapsed({ lostDay: '20261220' }), '12월 20일 (일) · 5일 전');
  assert.equal(elapsed({ lostDay: '20270101' }), '1월 1일 (금)');
  assert.equal(
    elapsed({ lostDay: '20261117', isLostEarlier: true }),
    '11월 17일 이전',
  );
});
