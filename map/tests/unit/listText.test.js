import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { NoticeFinder } from '../../site/static/js/domain/noticeFinder.js';
import { PLACE_TYPE } from '../../site/static/js/domain/place.js';
import { VERDICT } from '../../site/static/js/domain/verdict.js';
import {
  describeList,
  describeMark,
  describeOrder,
  describeOthers,
  describePhotoGap,
  describeReview,
  describeSearched,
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

test('특징이 다른 공고의 안내에는 물은 특징만 적는다', () => {
  const noteFor = (species) => describeOthers(createState({ species }));
  assert.equal(noteFor(null), '색상·크기·성별이 잘못 등록됐을 수 있어요');
  assert.equal(noteFor('cat'), '색상·성별이 잘못 등록됐을 수 있어요');
});

test('목록의 안내는 특징을 고르면 순서가 바뀐다는 것과, 거르지 않았다는 것을 알린다', () => {
  const noteOf = (appearance, unansweredCount = 5) =>
    describeSearched(createState({ place: YEONNAM, appearance }), {
      totalCount: 29,
      unansweredCount,
    });
  assert.equal(noteOf({}), '거리순 · 특징을 고르면 비슷한 순');
  assert.equal(noteOf({ sex: 'male' }), '비슷한 순 · 29마리 모두 표시');
  assert.equal(noteOf({}, 0), '거리순 · 모두 확인했어요');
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

test('사진을 그대로 보여 주지 않으면 이유를 적는다', () => {
  const { notice } = createApp(createRecord());
  assert.equal(describePhotoGap(notice, false), '');
  assert.equal(describePhotoGap(notice, true), '부상·질병');
  const { notice: withoutPhoto } = createApp(createRecord({ photos: [] }));
  assert.equal(describePhotoGap(withoutPhoto, false), '사진 없음');
});

test('사진의 표시는 응답, 신규, 종료 임박 순으로 하나만 적는다', () => {
  const markOf = (record, changes) => {
    const { notice, app } = createApp(record, { place: YEONNAM, ...changes });
    return describeMark(notice, app.finder, true).label;
  };
  const urgent = createRecord({ noticeEnd: '20261225' });
  const isUrgentFirst = markOf(urgent);
  assert.match(isUrgentFirst, /^공고 (오늘 종료|\d일 남음)$/);
  assert.equal(markOf(urgent, { knownNoticeIds: [] }), '신규');
  const verdicts = { [urgent.id]: VERDICT.HELD };
  assert.equal(markOf(urgent, { knownNoticeIds: [], verdicts }), '저장');
  assert.equal(markOf(createRecord({ noticeEnd: '20270131' })), '');
  const { notice, app } = createApp(urgent, { place: YEONNAM, verdicts });
  assert.equal(describeMark(notice, app.finder, false).kind, 'urgent');
});
