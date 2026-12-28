import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { DataCoverage } from '../../site/static/js/domain/dataCoverage.js';
import { NoticeFinder } from '../../site/static/js/domain/noticeFinder.js';
import {
  describeNearby,
  describeOverview,
} from '../../site/static/js/ui/panel/headline.js';
import { summarizeNearby } from '../../site/static/js/ui/panel/statusText.js';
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

const YESTERDAY = '20261224';

const repeat = (count, noticeStart) =>
  Array.from({ length: count }, () => createRecord({ noticeStart }));

const createApp = ({ state, records, meta }) => {
  const catalog = createCatalog(
    records ?? [
      ...repeat(10, YESTERDAY),
      createRecord({ noticeStart: YESTERDAY, species: 'cat' }),
      createRecord({ noticeStart: TODAY }),
    ],
    { meta },
  );
  const fullState = createState(state);
  return {
    state: fullState,
    catalog,
    finder: new NoticeFinder(catalog, fullState),
    coverage: new DataCoverage(catalog.meta, fullState.lostDay),
  };
};

test('처음 화면에는 표시한 동물 수와 신규 공고 수를 적는다', () => {
  assert.deepEqual(describeOverview(createApp({})), {
    title: '보호 중인 동물',
    status: '어제 신규 11마리',
    count: 12,
    unit: '마리',
  });
  const dogsOnly = createApp({ state: { species: 'dog' } });
  assert.deepEqual(describeOverview(dogsOnly), {
    title: '보호 중인 강아지',
    status: '어제 신규 10마리',
    count: 11,
    unit: '마리',
  });
});

test('신규 공고가 올라온 날은 오늘과 어제만 이름으로 부른다', () => {
  const statusOf = (records) => describeOverview(createApp({ records })).status;
  assert.equal(statusOf(repeat(10, TODAY)), '오늘 신규 10마리');
  assert.equal(statusOf(repeat(10, '20261223')), '12월 23일 신규 10마리');
  assert.equal(statusOf(repeat(9, '20261223')), '오늘 신규 없음');
});

test('갱신이 지연되면 신규 공고 수 대신 데이터의 기준 시각을 적는다', () => {
  const meta = { collectedAt: '2026-12-23 08:36', lastDay: '20261223' };
  assert.equal(
    describeOverview(createApp({ meta })).status,
    '갱신 지연 · 12월 23일 08:36 기준',
  );
});

test('실종 위치를 지정하면 검색 범위와 확인할 공고 수를 적는다', () => {
  const app = createApp({ state: { place: YEONNAM, radiusKm: 5 } });
  const nearby = summarizeNearby(app);
  assert.deepEqual(describeNearby(nearby), {
    title: '연남동 반경 5km',
    status: '09:17 기준',
    count: 12,
    unit: '마리',
    isRemaining: false,
  });
  const { isRemaining } = describeNearby({ ...nearby, answeredCount: 1 });
  assert.equal(isRemaining, true);
});
