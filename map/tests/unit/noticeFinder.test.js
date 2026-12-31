import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { NoticeFinder } from '../../site/static/js/domain/noticeFinder.js';
import { PLACE_TYPE } from '../../site/static/js/domain/place.js';
import { SearchAreas } from '../../site/static/js/domain/searchAreas.js';
import { VERDICT } from '../../site/static/js/domain/verdict.js';
import {
  createCatalog,
  createRecord,
  createState,
  freezeToday,
  YEONNAM,
} from './support/fixtures.js';

beforeEach(freezeToday);
afterEach(() => mock.timers.reset());

const createFinder = (records, state) =>
  new NoticeFinder(createCatalog(records), createState(state));
const idsOf = (items) => items.map(({ id }) => id);

test('실종 전날 발견분까지 포함하고 그 이전은 제외한다', () => {
  const dayBefore = createRecord({ foundDay: '20261219' });
  const twoDaysBefore = createRecord({ foundDay: '20261218' });
  const finder = createFinder([dayBefore, twoDaysBefore], {
    place: YEONNAM,
    lostDay: '20261220',
  });
  assert.deepEqual(idsOf(finder.nearby()), [dayBefore.id]);
  assert.equal(finder.isFoundBeforeLoss(dayBefore), true);
});

test('외형이 다른 공고도 거르지 않고, 비슷한지만 구분한다', () => {
  const female = createRecord({ sex: 'female' });
  const finder = createFinder([female], {
    place: YEONNAM,
    appearance: { sex: 'male' },
  });
  assert.equal(finder.browsable().length, 1);
  assert.equal(finder.isSimilar(finder.browsable()[0]), false);
});

test('반경은 거리로 판단하되 위치가 불명확한 공고는 오차만큼 넉넉히 본다', () => {
  const near = createRecord({ northKm: 4 });
  const far = createRecord({ northKm: 8 });
  const vague = createRecord({ northKm: 8, errorKm: 5 });
  const finder = createFinder([near, far, vague], {
    place: YEONNAM,
    radiusKm: 5,
  });
  assert.deepEqual(
    new Set(idsOf(finder.nearby())),
    new Set([near.id, vague.id]),
  );
});

test('시·군·구로 검색하면 거리와 무관하게 해당 시·군·구를 포함한다', () => {
  const sameDistrict = createRecord({ northKm: 40 });
  const otherDistrict = createRecord({
    northKm: 40,
    district: '경기도 고양시',
  });
  const place = { ...YEONNAM, name: '서울 마포구', type: PLACE_TYPE.DISTRICT };
  const finder = createFinder([sameDistrict, otherDistrict], {
    place,
    radiusKm: 3,
  });
  assert.deepEqual(idsOf(finder.nearby()), [sameDistrict.id]);
});

/** 위도 1도를 약 111km 로 보고 만든 마포구. 연남동에서 남북으로 2km, 동서로 약 9km 까지다 */
const MAPO = { ...YEONNAM, name: '서울 마포구', type: PLACE_TYPE.DISTRICT };
const box = (km) => {
  const [height, width] = [0.018 + km * 0.009, 0.1 + km * 0.0114];
  return [
    [
      [MAPO.lng - width, MAPO.lat - height],
      [MAPO.lng + width, MAPO.lat - height],
      [MAPO.lng + width, MAPO.lat + height],
      [MAPO.lng - width, MAPO.lat + height],
    ],
  ];
};
const loadMapoArea = async () => {
  const searchAreas = new SearchAreas(async () => ({
    border: box(0),
    outlines: { 3: box(3), 5: box(5), 10: box(10), 30: box(30) },
  }));
  await searchAreas.load(MAPO);
  return searchAreas;
};

test('시·군·구로 검색하면 중심이 아니라 경계에서 반경을 잰다', async () => {
  const district = '경기도 고양시';
  const inside = createRecord({ northKm: 4.5, district });
  const outside = createRecord({ northKm: 5.5, district });
  const vague = createRecord({ northKm: 5.5, district, errorKm: 5 });
  const catalog = createCatalog([inside, outside, vague], {
    searchAreas: await loadMapoArea(),
  });
  const finder = new NoticeFinder(
    catalog,
    createState({ place: MAPO, radiusKm: 3 }),
  );
  assert.deepEqual(idsOf(finder.nearby()).sort(), [inside.id, vague.id]);
});

test('상세 위치를 모르는 관할 공고는 범위 밖에 표시돼도 포함한다', async () => {
  const vague = createRecord({ northKm: 40, errorKm: 5 });
  const exact = createRecord({ northKm: 40 });
  const catalog = createCatalog([vague, exact], {
    searchAreas: await loadMapoArea(),
  });
  const finder = new NoticeFinder(
    catalog,
    createState({ place: MAPO, radiusKm: 3 }),
  );
  assert.deepEqual(idsOf(finder.nearby()), [vague.id]);
});

test('신규는 이미 올라와 있던 공고를 모은 범위 안에서만 판단한다', async () => {
  const near = createRecord({ northKm: 29, district: '경기도 고양시' });
  const band = createRecord({ northKm: 31, district: '경기도 고양시' });
  const catalog = createCatalog([near, band], {
    searchAreas: await loadMapoArea(),
  });
  const newIdsWhen = (isKnownFromBorder) => {
    const known = { knownNoticeIds: [], isKnownFromBorder };
    const state = createState({ place: MAPO, radiusKm: 30, ...known });
    return idsOf(new NoticeFinder(catalog, state).newOnes()).sort();
  };
  // 범위를 받지 못해 중심에서 잰 원으로 모았으면, 그 밖의 공고는 전부터 있던 것일 수 있다
  assert.deepEqual(newIdsWhen(false), [near.id]);
  assert.deepEqual(newIdsWhen(true), [near.id, band.id]);
});

test('광주 전체로 검색하면 자치구의 공고를 모두 포함한다', () => {
  const inGwangju = createRecord({ district: '전남광주통합특별시 북구' });
  const inJeonnam = createRecord({ district: '전남광주통합특별시 해남군' });
  const place = {
    ...YEONNAM,
    name: '전남광주 광주',
    type: PLACE_TYPE.DISTRICT,
    district: '전남광주 광주',
  };
  const catalog = createCatalog([inGwangju, inJeonnam]);
  const finder = new NoticeFinder(catalog, createState({ place }));
  const ownNotices = catalog.notices.filter((notice) =>
    finder.isOwnDistrict(notice),
  );
  assert.deepEqual(idsOf(ownNotices), [inGwangju.id]);
});

test('응답한 공고는 확인 목록에서 빠지고 종류별로 다시 볼 수 있다', () => {
  const [rejected, held, candidate, open] = Array.from({ length: 4 }, () =>
    createRecord(),
  );
  const finder = createFinder([rejected, held, candidate, open], {
    place: YEONNAM,
    verdicts: {
      [rejected.id]: VERDICT.REJECTED,
      [held.id]: VERDICT.HELD,
      [candidate.id]: VERDICT.CANDIDATE,
    },
  });
  assert.deepEqual(idsOf(finder.unanswered()), [open.id]);
  assert.deepEqual(idsOf(finder.answeredWith(VERDICT.HELD)), [held.id]);
  assert.equal(finder.answeredNearby().length, 3);
  assert.equal(finder.nearby().length, 3);
  assert.deepEqual(idsOf(finder.answeredWith(VERDICT.REJECTED)), [rejected.id]);
});

test('응답한 공고는 최근에 응답한 것부터 보여 준다', () => {
  const [first, second, third] = Array.from({ length: 3 }, () =>
    createRecord(),
  );
  const finder = createFinder([first, second, third], {
    verdicts: {
      [third.id]: VERDICT.REJECTED,
      [first.id]: VERDICT.REJECTED,
      '사라진 공고': VERDICT.REJECTED,
      [second.id]: VERDICT.REJECTED,
    },
  });
  assert.deepEqual(idsOf(finder.answeredWith(VERDICT.REJECTED)), [
    second.id,
    first.id,
    third.id,
  ]);
});

test('자료에서 사라진 공고는 응답별로 세고, 저장해 둔 정보로 알려 준다', () => {
  const candidate = createRecord();
  const details = { noticeNo: '예시-1', breedLabel: '믹스견' };
  const finder = createFinder([candidate], {
    verdicts: {
      [candidate.id]: VERDICT.CANDIDATE,
      1: VERDICT.CANDIDATE,
      2: VERDICT.CANDIDATE,
      3: VERDICT.HELD,
    },
    candidateDetails: { 1: details },
  });
  assert.deepEqual(finder.vanished(VERDICT.CANDIDATE), [
    { id: '1', ...details },
    { id: '2' },
  ]);
  assert.deepEqual(finder.vanished(VERDICT.HELD), [{ id: '3' }]);
  assert.deepEqual(idsOf(finder.answeredWith(VERDICT.CANDIDATE)), [
    candidate.id,
  ]);
  assert.equal(finder.countAnswered(VERDICT.CANDIDATE), 3);
});

/** 연남동에서 1, 2, 3, 4km 떨어진 공고 네 건을 거리순으로 보다가 다시 여는 상황 */
const createResume = () => {
  const records = [1, 2, 3, 4].map((northKm) => createRecord({ northKm }));
  const createFinderAt = (state) =>
    createFinder(records, { place: YEONNAM, ...state });
  const { searchKey } = createFinderAt();
  /** changes 는 닫은 뒤에 바뀐 조건과 응답 */
  const resumeFrom = ({ id }, changes) => {
    const lastViewed = { noticeId: id, searchKey };
    return createFinderAt({ lastViewed, ...changes }).resumeIndex();
  };
  return { records, resumeFrom, createFinderAt };
};

test('어긋나는 특징이 있는 공고는 점수가 높아도 비슷한 공고보다 뒤에 보여 준다', () => {
  const unknown = createRecord({
    colorGroups: [],
    weightKg: null,
    sex: 'unknown',
  });
  const mismatched = createRecord({
    colorGroups: ['white'],
    weightKg: 5,
    sex: 'female',
  });
  const appearance = { color: 'white', size: 'small', sex: 'male' };
  const finder = createFinder([mismatched, unknown], {
    place: YEONNAM,
    appearance,
  });
  const [first, second] = finder.browsable();
  assert.deepEqual([first.id, second.id], [unknown.id, mismatched.id]);
  assert.ok(finder.similarityOf(first) < finder.similarityOf(second));
});

test('마지막으로 본 공고부터 이어서 보고, 끝까지 봤으면 처음부터 본다', () => {
  const { records, resumeFrom, createFinderAt } = createResume();
  assert.equal(createFinderAt().resumeIndex(), 0);
  assert.equal(resumeFrom(records[2]), 2);
  assert.equal(resumeFrom(records[3]), 0);
  assert.equal(resumeFrom({ id: '사라진 공고' }), 0);
});

test('마지막으로 본 공고에 응답했으면 그다음 공고부터 이어서 본다', () => {
  const { records, resumeFrom } = createResume();
  const resumeAfter = (answered, lastViewed) => {
    const answers = answered.map(({ id }) => [id, VERDICT.CANDIDATE]);
    return resumeFrom(lastViewed, { verdicts: Object.fromEntries(answers) });
  };
  const [first, second, third, last] = records;
  assert.equal(resumeAfter([second], second), 1);
  assert.equal(resumeAfter([first, second], second), 0);
  assert.equal(resumeAfter([third], third), 2);
  assert.equal(resumeAfter([last], last), 0);
});

test('신규 공고가 앞에 끼어들어도 보던 공고를 찾는다', () => {
  const { records, resumeFrom } = createResume();
  const [first, second, third, last] = records;
  const knownNoticeIds = [first.id, second.id, third.id];
  assert.equal(resumeFrom(second, { knownNoticeIds }), 2);
  assert.equal(resumeFrom(last, { knownNoticeIds }), 0);
});

test('신규 공고부터 열면 보던 공고까지 봐야 순번을 새로 기록한다', () => {
  const { records, createFinderAt } = createResume();
  const [, fresh, lastSeen] = records;
  const knownNoticeIds = idsOf(records).filter((id) => id !== fresh.id);
  const { searchKey } = createFinderAt();
  const lastViewed = { noticeId: lastSeen.id, searchKey };
  const startWith = (state) => createFinderAt(state).reviewStart();
  assert.deepEqual(startWith({ knownNoticeIds, lastViewed }), {
    newCount: 1,
    startIndex: 0,
    firstRecordedIndex: 2,
  });
  assert.deepEqual(startWith({ knownNoticeIds }), {
    newCount: 1,
    startIndex: 0,
    firstRecordedIndex: 1,
  });
  assert.deepEqual(startWith({ lastViewed }), {
    newCount: 0,
    startIndex: 2,
    firstRecordedIndex: 0,
  });
});

test('실종 조건이 바뀌면 처음부터 본다', () => {
  const { records, resumeFrom } = createResume();
  [
    { place: { ...YEONNAM, lat: YEONNAM.lat + 0.001 } },
    { lostDay: '20261222' },
    { species: 'dog' },
    { radiusKm: 30 },
    { appearance: { color: 'white' } },
  ].forEach((changes) => assert.equal(resumeFrom(records[2], changes), 0));
});

test('확인 순서는 신규, 유사도, 거리 순이다', () => {
  const near = createRecord({ northKm: 1 });
  const similar = createRecord({ northKm: 3, colorGroups: ['white'] });
  const fresh = createRecord({ northKm: 4 });
  const finder = createFinder([near, similar, fresh], {
    place: YEONNAM,
    appearance: { color: 'white' },
    knownNoticeIds: [near.id, similar.id],
  });
  assert.deepEqual(idsOf(finder.unanswered()), [fresh.id, similar.id, near.id]);
  assert.deepEqual(idsOf(finder.newOnes()), [fresh.id]);
});

test('신규 표시는 가장 넓은 검색 반경 안의 공고에만 한다', () => {
  const near = createRecord({ northKm: 25 });
  const far = createRecord({ northKm: 45, district: '경기도 고양시' });
  const catalog = createCatalog([near, far]);
  const finder = new NoticeFinder(
    catalog,
    createState({ place: YEONNAM, knownNoticeIds: [] }),
  );
  const newIds = catalog.notices.filter((notice) => finder.isNew(notice));
  assert.deepEqual(idsOf(newIds), [near.id]);
});

test('오래전에 발견된 공고는 처음 봐도 신규가 아니다', () => {
  const recent = createRecord({ foundDay: '20261125' });
  const old = createRecord({ foundDay: '20261124', noticeStart: '20261127' });
  const finder = createFinder([recent, old], {
    place: YEONNAM,
    knownNoticeIds: [],
  });
  assert.deepEqual(idsOf(finder.newOnes()), [recent.id]);
});

test('첫 방문에는 신규 표시를 하지 않는다', () => {
  const record = createRecord();
  const finder = createFinder([record], {
    place: YEONNAM,
    knownNoticeIds: null,
  });
  assert.equal(finder.newOnes().length, 0);
});

test('사진 목록에는 이미 응답한 공고도 넣는다', () => {
  const near = createRecord({ northKm: 1 });
  const farther = createRecord({ northKm: 3 });
  const outside = createRecord({ northKm: 40 });
  const finder = createFinder([outside, farther, near], {
    place: YEONNAM,
    radiusKm: 5,
    verdicts: { [near.id]: VERDICT.REJECTED, [farther.id]: VERDICT.HELD },
  });
  assert.deepEqual(idsOf(finder.browsable()), [near.id, farther.id]);
});

test('실종 위치가 없으면 전국의 공고를 최신순으로 보여 준다', () => {
  const older = createRecord({ noticeStart: '20261220' });
  const newer = createRecord({ noticeStart: '20261222' });
  const finder = createFinder([older, newer]);
  assert.deepEqual(idsOf(finder.browsable()), [newer.id, older.id]);
});

test('실종 위치가 없어도 실종일보다 먼저 발견한 공고는 뺀다', () => {
  const before = createRecord({ foundDay: '20261210' });
  const after = createRecord({ foundDay: '20261221' });
  const finder = createFinder([before, after], { lostDay: '20261220' });
  assert.deepEqual(idsOf(finder.listed()), [after.id]);
  assert.deepEqual(idsOf(finder.browsable()), [after.id]);
});
