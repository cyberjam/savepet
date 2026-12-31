import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { describeUnlisted } from '../../site/static/js/ui/lostDayText.js';
import {
  describeElapsed,
  listLostDayOptions,
  lostDayLabel,
} from '../../site/static/js/ui/panel/lostDayOptions.js';
import { createState, freezeToday, TODAY } from './support/fixtures.js';

beforeEach(freezeToday);
afterEach(() => mock.timers.reset());

const COLLECTED = { firstDay: '20260926', lastDay: TODAY };

const listOptions = (conditions, collected = COLLECTED) =>
  listLostDayOptions(collected, createState(conditions));

const labelsOf = (options) => options.map(({ label }) => label);

test('수집 범위 일주일 전부터 오늘까지 하루씩, 그 이전은 하나로 묶어 나열한다', () => {
  const { days, linkedDay, others } = listOptions();
  const labels = labelsOf(days);
  assert.equal(labels.length, 98);
  assert.equal(labels[0], '9월 19일 토요일');
  assert.deepEqual(labels.slice(-4), [
    '12월 22일 화요일',
    '12월 23일 그저께',
    '12월 24일 어제',
    '12월 25일 오늘',
  ]);
  assert.equal(linkedDay, null);
  assert.deepEqual(labelsOf(others), ['9월 18일 이전', '날짜 모름']);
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
  const { linkedDay } = listOptions({ lostDay: '20260901' });
  assert.equal(linkedDay.label, '9월 1일 화요일');
  assert.equal(linkedDay.isSelected, true);
  assert.equal(listOptions({ lostDay: '20260919' }).linkedDay, null);
});

test('이전으로 지정한 날짜는 목록의 첫날이 바뀌어도 유지한다', () => {
  const state = { lostDay: '20260910', isLostEarlier: true };
  const { days, linkedDay, others } = listOptions(state);
  const [earlier] = others;
  assert.equal(earlier.label, '9월 10일 이전');
  assert.equal(earlier.isSelected, true);
  assert.equal(linkedDay, null);
  assert.equal(
    days.every(({ isSinceLost }) => isSinceLost),
    true,
  );
});

test('같은 날짜여도 그날 하루와 그날 이전은 다른 선택지다', () => {
  const { linkedDay, others } = listOptions({ lostDay: '20260918' });
  const [earlier] = others;
  assert.equal(linkedDay.isSelected, true);
  assert.equal(earlier.isSelected, false);
  assert.deepEqual(
    [earlier.lostDay, earlier.isLostEarlier],
    ['20260918', true],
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

test('실종일이 일러 표시하지 못하는 공고가 있으면 무엇이 빠졌는지 알린다', () => {
  const collected = { ...COLLECTED, closedFirstDay: '20261125' };
  const textFor = (lostDay) => describeUnlisted(lostDay, collected);
  assert.equal(textFor(''), '');
  assert.equal(textFor('20261125'), '');
  const onlyProtected =
    '11월 25일 전에 발견된 동물은 보호 중인 경우만 표시해요';
  assert.equal(textFor('20261124'), onlyProtected);
  assert.equal(textFor('20260926'), onlyProtected);
  assert.equal(textFor('20260925'), '9월 26일 이후에 발견된 동물만 있어요');
});
