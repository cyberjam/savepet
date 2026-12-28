import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { NoticeFinder } from '../../site/static/js/domain/noticeFinder.js';
import { PLACE_TYPE } from '../../site/static/js/domain/place.js';
import { VERDICT } from '../../site/static/js/domain/verdict.js';
import {
  describeList,
  describeMark,
  describeOrder,
  describeReview,
  describeTile,
} from '../../site/static/js/ui/noticeList/listText.js';
import {
  createCatalog,
  createRecord,
  createState,
  freezeToday,
  YEONNAM,
} from './support/fixtures.js';

beforeEach(freezeToday);
afterEach(() => mock.timers.reset());

const createApp = (record, changes) => {
  const catalog = createCatalog([record]);
  const state = createState(changes);
  return {
    notice: catalog.notices[0],
    app: { state, finder: new NoticeFinder(catalog, state) },
  };
};

test('제목에 실종 위치와 종류를 적는다', () => {
  const titleOf = (changes) => describeList(createState(changes));
  assert.equal(titleOf({}), '보호 중인 동물');
  assert.equal(titleOf({ species: 'cat' }), '보호 중인 고양이');
  assert.equal(
    titleOf({ species: 'dog', place: YEONNAM }),
    '연남동 근처 강아지',
  );
  const point = { ...YEONNAM, type: PLACE_TYPE.POINT, name: '연남동 근처' };
  assert.equal(titleOf({ place: point }), '연남동 근처 동물');
});

test('정렬 순서는 실종 위치와 특징에 따라 정한다', () => {
  const orderOf = (changes) => describeOrder(createState(changes));
  assert.equal(orderOf({}), '최신순');
  assert.equal(orderOf({ place: YEONNAM }), '거리순');
  const appearance = { sex: 'male' };
  assert.equal(orderOf({ place: YEONNAM, appearance }), '비슷한 순');
});

test('확인 버튼은 어떤 공고부터 보여 주는지 알린다', () => {
  const labelOf = (facts) =>
    describeReview({
      newCount: 0,
      resumeIndex: 0,
      unansweredCount: 12,
      ...facts,
    }).replaceAll('\u00a0', ' ');
  assert.equal(labelOf(), '차례로 확인');
  assert.equal(labelOf({ resumeIndex: 9 }), '이어서 확인 (10 / 12)');
  assert.equal(labelOf({ resumeIndex: 9, newCount: 3 }), '신규 3마리 확인');
});

test('사진에는 거리를, 거리를 알 수 없으면 지역을 적는다', () => {
  const record = createRecord({ northKm: 4, foundDay: '20261215' });
  const placeOf = ({ notice, app }) => describeTile(notice, app).place;
  const near = createApp(record, { place: YEONNAM });
  assert.equal(placeOf(near), '4.0km');
  assert.equal(describeTile(near.notice, near.app).day, '12/15');
  const district = record.district.split(' ').pop();
  assert.equal(placeOf(createApp(record)), district);
  const vague = { ...record, errorKm: 9 };
  assert.equal(placeOf(createApp(vague, { place: YEONNAM })), district);
});

test('사진의 표시는 응답, 신규, 종료 임박 순으로 하나만 적는다', () => {
  const markOf = (record, changes) => {
    const { notice, app } = createApp(record, { place: YEONNAM, ...changes });
    return describeMark(notice, app.finder).label;
  };
  const urgent = createRecord({ noticeEnd: '20261225' });
  const isUrgentFirst = markOf(urgent);
  assert.match(isUrgentFirst, /오늘 종료|일 남음/);
  assert.equal(markOf(urgent, { knownNoticeIds: [] }), '신규');
  const verdicts = { [urgent.id]: VERDICT.HELD };
  assert.equal(markOf(urgent, { knownNoticeIds: [], verdicts }), '보류');
  assert.equal(markOf(createRecord({ noticeEnd: '20270131' })), '');
});
