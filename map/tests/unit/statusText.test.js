import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { DataCoverage } from '../../site/static/js/domain/dataCoverage.js';
import { NoticeFinder } from '../../site/static/js/domain/noticeFinder.js';
import { FIRST_REFRESH_TEXT } from '../../site/static/js/domain/refreshSchedule.js';
import { VERDICT } from '../../site/static/js/domain/verdict.js';
import {
  ACTION,
  badgeText,
  describeAnswers,
  missingConditionText,
  nearbyStatus,
  nextActions,
  overviewActions,
  summarizeAnswers,
  summarizeNearby,
} from '../../site/static/js/ui/panel/statusText.js';
import {
  createCatalog,
  createRecord,
  createState,
  freezeToday,
  TODAY,
  YEONNAM,
} from './support/fixtures.js';

beforeEach(freezeToday);
afterEach(() => mock.timers.reset());

const META = {
  collectedAt: '2026-12-25 09:17',
  firstDay: '20260926',
  closedFirstDay: '20261125',
  lastDay: TODAY,
};
const LAST_NIGHT = { collectedAt: '2026-12-24 21:17', lastDay: '20261224' };
const DELAYED = { collectedAt: '2026-12-24 08:36', lastDay: '20261224' };

/** 확인할 공고가 12건 있고 따로 알릴 일은 없는 상황에서 시작한다 */
const statusOf = ({ lostDay = '', meta = {}, ...facts } = {}) =>
  nearbyStatus({
    radiusKm: 10,
    expandedFromKm: 0,
    coverage: new DataCoverage({ ...META, ...meta }, lostDay),
    unansweredCount: 12,
    newCount: 0,
    urgentCount: 0,
    answeredCount: 0,
    isTooEarly: false,
    hasNoNews: false,
    ...facts,
  });

test('따로 알릴 일이 없으면 갱신 시각만 적는다', () => {
  assert.equal(statusOf(), '09:17 갱신');
});

test('신규와 공고 종료 임박을 먼저 알린다', () => {
  assert.equal(
    statusOf({ newCount: 3, urgentCount: 2 }),
    '지난 방문 이후 신규 3마리 · 공고 종료 임박 2마리 · 09:17 갱신',
  );
});

test('다시 방문했는데 신규 공고가 없으면 없다고 알린다', () => {
  const status = '지난 방문 이후 신규 없음 · 09:17 갱신';
  assert.equal(statusOf({ hasNoNews: true }), status);
});

test('반경을 자동으로 넓혔으면 이유를 알린다', () => {
  assert.equal(
    statusOf({ expandedFromKm: 5 }),
    '5km 내 공고가 없어 10km로 확대 · 09:17 갱신',
  );
});

test('두 줄을 넘기는 내용은 뺀다', () => {
  const lostDay = '20260920';
  assert.equal(
    statusOf({ lostDay, newCount: 3, urgentCount: 2, expandedFromKm: 5 }),
    '지난 방문 이후 신규 3마리 · 5km 내 공고가 없어 10km로 확대 · 공고 종료 임박 2마리',
  );
});

test('휴대폰의 하단 바에는 한 줄에 들어가는 내용만 적는다', () => {
  const onPhone = (facts) => statusOf({ isPhone: true, ...facts });
  assert.equal(
    onPhone({ newCount: 3, urgentCount: 2 }),
    '지난 방문 이후 신규 3마리 · 공고 종료 임박 2마리',
  );
  assert.equal(
    onPhone({ lostDay: '20261110', urgentCount: 1 }),
    '공고 종료 임박 1마리 · 09:17 갱신',
  );
  // 종료 임박은 핀에도 적혀 있지만, 반경이 바뀐 이유는 여기에만 적는다
  assert.equal(
    onPhone({ expandedFromKm: 5, urgentCount: 1 }),
    '5km 내 공고가 없어 10km로 확대 · 09:17 갱신',
  );
});

test('휴대폰에서도 확인할 공고가 없거나 갱신이 지연됐으면 이유를 빼지 않는다', () => {
  const onPhone = (facts) => statusOf({ isPhone: true, ...facts });
  assert.equal(
    onPhone({ lostDay: '20261110', unansweredCount: 0 }),
    '30km 안에 공고 없음 · 11월 24일 이전 발견은 보호 중만 표시 · 09:17 갱신',
  );
  assert.equal(
    onPhone({ meta: DELAYED, newCount: 3 }),
    '갱신 지연 · 12월 24일 08:36 기준 · 지난 방문 이후 신규 3마리',
  );
});

test('휴대폰에서 보호소 연락처 버튼이 옆에 있으면 상태줄을 더 짧게 적는다', () => {
  const besideButton = (facts) =>
    statusOf({ isPhone: true, isTooEarly: true, ...facts });
  assert.equal(besideButton(), '실종일 이후 발견된 동물 없음');
  assert.equal(
    besideButton({ meta: DELAYED }),
    '갱신 지연 · 12월 24일 08:36 기준',
  );
  assert.equal(
    besideButton({ unansweredCount: 0 }),
    '실종일 이후 발견된 동물 없음 · 09:17 갱신',
  );
});

test('보호 중인 공고만 있는 기간에 실종됐으면 알린다', () => {
  assert.equal(
    statusOf({ lostDay: '20261110', urgentCount: 1 }),
    '공고 종료 임박 1마리 · 11월 24일 이전 발견은 보호 중만 표시 · 09:17 갱신',
  );
});

test('갱신이 지연되면 언제 데이터인지 날짜까지 적는다', () => {
  assert.equal(statusOf({ meta: DELAYED }), '갱신 지연 · 12월 24일 08:36 기준');
});

test('마지막 수집 이후에 실종됐으면 공고가 언제 반영되는지 알린다', () => {
  assert.equal(
    statusOf({ lostDay: TODAY, meta: LAST_NIGHT, urgentCount: 2 }),
    `당일 공고는 ${FIRST_REFRESH_TEXT}부터 반영돼요`,
  );
  assert.equal(
    statusOf({ lostDay: TODAY, meta: DELAYED }),
    '갱신 지연 · 12월 24일 08:36 기준 · 이후 공고는 다음 갱신 때 반영돼요',
  );
});

test('실종 직후에는 실종일 이후에 발견된 동물이 아직 없다고 알린다', () => {
  const status = '실종일 이후 발견된 동물 없음 · 09:17 갱신';
  assert.equal(statusOf({ isTooEarly: true }), status);
  assert.equal(statusOf({ isTooEarly: true, unansweredCount: 0 }), status);
});

test('확인할 공고가 없으면 이유를 먼저 알린다', () => {
  const emptyStatus = (facts) => statusOf({ unansweredCount: 0, ...facts });
  assert.equal(
    emptyStatus({ answeredCount: 7, expandedFromKm: 5 }),
    '7마리 확인 완료 · 09:17 갱신',
  );
  assert.equal(
    emptyStatus({ widerSearch: { radiusKm: 30, count: 3 } }),
    '10km 안에 공고 없음 · 09:17 갱신',
  );
  assert.equal(
    emptyStatus({ widerSearch: null }),
    '30km 안에 공고 없음 · 09:17 갱신',
  );
});

const summarize = (records, overrides) => {
  const catalog = createCatalog(records);
  const state = createState({ place: YEONNAM, ...overrides });
  return summarizeNearby({
    state,
    catalog,
    finder: new NoticeFinder(catalog, state),
    coverage: new DataCoverage(catalog.meta, state.lostDay),
    hasNoNews: false,
  });
};

test('주변 현황은 응답하지 않은 공고를 기준으로 센다', () => {
  const noticeEnd = '20261226';
  const known = createRecord();
  const endingSoon = createRecord({ noticeEnd });
  const rejected = createRecord({ noticeEnd });
  const farAway = createRecord({ northKm: 30 });
  const summary = summarize([known, endingSoon, rejected, farAway], {
    radiusKm: 5,
    verdicts: { [rejected.id]: VERDICT.REJECTED },
    knownNoticeIds: [known.id, rejected.id],
  });
  assert.equal(summary.unansweredCount, 2);
  assert.equal(summary.newCount, 1);
  assert.equal(summary.urgentCount, 1);
  assert.equal(summary.answeredCount, 1);
});

test('실종 직후에 실종 전 발견 공고만 있으면 아직 이른 것으로 본다', () => {
  const beforeLoss = createRecord({ foundDay: '20261224' });
  const afterLoss = createRecord({ foundDay: TODAY });
  const isTooEarly = (records, overrides) =>
    summarize(records, { lostDay: TODAY, ...overrides }).isTooEarly;
  assert.equal(isTooEarly([]), true);
  assert.equal(isTooEarly([beforeLoss]), true);
  assert.equal(isTooEarly([beforeLoss, afterLoss]), false);
  assert.equal(isTooEarly([beforeLoss], { lostDay: '20261220' }), false);
  const verdicts = { [beforeLoss.id]: VERDICT.HELD };
  assert.equal(isTooEarly([beforeLoss], { verdicts }), false);
});

test('아직 고르지 않은 실종 조건만 묻는다', () => {
  const lostDay = '20261220';
  assert.equal(
    missingConditionText({ species: null, lostDay: '' }),
    '동물 종류와 실종일을 선택하세요',
  );
  assert.equal(
    missingConditionText({ species: null, lostDay }),
    '동물 종류를 선택하세요',
  );
  assert.equal(
    missingConditionText({ species: 'dog', lostDay: '' }),
    '실종일을 선택하세요',
  );
  assert.equal(missingConditionText({ species: 'dog', lostDay }), '');
});

/** 버튼에 적은 문구. 두 번째 버튼이 없으면 하나만 */
const buttonsFor = (facts) => {
  const nearby = {
    coverage: { isLostAfterCollection: false },
    candidateCount: 0,
    unansweredCount: 12,
    newCount: 0,
    resumeIndex: 0,
    ...facts,
  };
  const { primary, secondary } = nextActions(nearby);
  return [primary, secondary].filter(Boolean).map((action) => ({
    ...action,
    label: action.label.replaceAll('\u00a0', ' '),
  }));
};

const GUIDE = {
  type: ACTION.GUIDE,
  label: '보호소 연락처',
  shortLabel: '보호소',
};

const REVIEW = {
  type: ACTION.REVIEW,
  label: '공고 목록 보기',
  shortLabel: '공고',
  count: 12,
};

test('확인할 공고가 있으면 공고 확인을 먼저 권한다', () => {
  assert.deepEqual(buttonsFor(), [
    REVIEW,
    { ...GUIDE, label: '관할 보호소 연락처·대응 방법', isInMenu: true },
  ]);
});

test('실종 직후면 보호소 연락처를 먼저 권한다', () => {
  assert.deepEqual(buttonsFor({ isTooEarly: true }), [
    GUIDE,
    { ...REVIEW, label: '공고 12건 보기' },
  ]);
});

test('휴대폰에서는 실종 직후에도 공고 버튼을 제자리에 두고 보호소 연락처를 함께 보여 준다', () => {
  const buttonsOnPhone = (facts) => buttonsFor({ isPhone: true, ...facts });
  assert.deepEqual(buttonsOnPhone({ isTooEarly: true }), [REVIEW, GUIDE]);
  assert.deepEqual(buttonsOnPhone(), buttonsFor());
});

test('확인할 공고가 없으면 반경을 넓히고, 넓혀도 없으면 보호소에 연락하게 한다', () => {
  const widerSearch = { radiusKm: 30, count: 3, beforeLossCount: 0 };
  const buttonsWithoutNotices = (facts) =>
    buttonsFor({ unansweredCount: 0, widerSearch, ...facts });
  assert.deepEqual(buttonsWithoutNotices(), [
    {
      type: ACTION.WIDEN,
      label: '30km로 넓히기',
      shortLabel: '30km 확대',
      count: 3,
      radiusKm: 30,
    },
  ]);
  assert.deepEqual(buttonsWithoutNotices({ widerSearch: null }), [GUIDE]);
  assert.deepEqual(buttonsWithoutNotices({ candidateCount: 1 }), [GUIDE]);
  assert.deepEqual(buttonsWithoutNotices({ isTooEarly: true }), [GUIDE]);
  const coverage = { isLostAfterCollection: true };
  assert.deepEqual(buttonsWithoutNotices({ coverage }), [GUIDE]);
});

test('저장 버튼에는 우리 아이 후보와 저장한 공고를 세고, 지도에서 빠진 공고가 있으면 함께 알린다', () => {
  const [candidate, held, rejected] = Array.from({ length: 3 }, () =>
    createRecord(),
  );
  const answersFor = (verdicts) => {
    const catalog = createCatalog([candidate, held, rejected]);
    return summarizeAnswers(
      new NoticeFinder(catalog, createState({ verdicts })),
    );
  };
  const none = answersFor({});
  assert.equal(none.hasAnswers, false);
  assert.equal(describeAnswers(none), '');
  const onlyRejected = answersFor({ [rejected.id]: VERDICT.REJECTED });
  assert.equal(onlyRejected.hasAnswers, true);
  assert.equal(onlyRejected.markedCount, 0);
  const marked = answersFor({
    [candidate.id]: VERDICT.CANDIDATE,
    [held.id]: VERDICT.HELD,
    [rejected.id]: VERDICT.REJECTED,
    '사라진 공고': VERDICT.HELD,
  });
  assert.deepEqual([marked.markedCount, marked.vanishedCount], [3, 1]);
  assert.equal(describeAnswers(marked), '3마리, 1마리 상태 확인 필요');
});

test('실종 위치를 지정하기 전에도 공고 목록을 연다', () => {
  const { primary, secondary } = overviewActions(3596);
  assert.equal(primary.type, ACTION.REVIEW);
  assert.equal(primary.count, 3596);
  assert.equal(secondary, null);
});

test('배지에는 999마리까지 그대로 적고, 그보다 많으면 줄여 적는다', () => {
  assert.equal(badgeText(4), '4');
  assert.equal(badgeText(999), '999');
  assert.equal(badgeText(1000), '999+');
});
