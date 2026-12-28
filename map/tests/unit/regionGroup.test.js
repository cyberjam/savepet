import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  groupByRegion,
  pickFeatured,
} from '../../site/static/js/domain/regionGroup.js';
import {
  isRegionView,
  layoutRegionPin,
} from '../../site/static/js/map/regionView.js';
import { createCatalog, createRecord } from './support/fixtures.js';

const createNotices = (...overrides) =>
  createCatalog(overrides.map(createRecord)).notices;

test('공고를 관할 시·도에 따라 지역으로 모으고 공고가 없는 지역은 뺀다', () => {
  const notices = createNotices(
    { district: '서울특별시 마포구' },
    { district: '부산광역시 해운대구' },
    { district: '경기도 고양시' },
  );
  assert.deepEqual(
    groupByRegion(notices).map(({ region, notices: { length } }) => [
      region.name,
      length,
    ]),
    [
      ['경남·부산', 1],
      ['수도권', 2],
    ],
  );
});

test('표에 없는 시·도의 공고는 가까운 지역에 넣는다', () => {
  const jeju = { district: '없는특별자치도 제주시', lng: 126.5, lat: 33.4 };
  const [group] = groupByRegion(createNotices(jeju));
  assert.equal(group.region.name, '제주');
});

test('핀에는 사진이 있는 최근 공고 8건을 보여 준다', () => {
  const notices = createNotices(
    ...Array.from({ length: 10 }, (_, index) => ({
      noticeStart: `202612${10 + index}`,
    })),
    { noticeStart: '20261224', photos: [] },
  );
  const days = pickFeatured(notices).map(({ noticeStart }) => noticeStart);
  assert.equal(days.length, 8);
  assert.deepEqual([days[0], days[7]], ['20261219', '20261212']);
});

test('사진이 있는 공고가 없으면 한 건만 고른다', () => {
  const notices = createNotices({ photos: [] }, { photos: [] });
  assert.deepEqual(pickFeatured(notices), [notices[0]]);
});

test('실종 위치가 없고 전국이 보일 만큼 축소했을 때만 지역으로 모은다', () => {
  assert.equal(isRegionView({ hasPlace: false, zoom: 6.5 }), true);
  assert.equal(isRegionView({ hasPlace: false, zoom: 8 }), false);
  assert.equal(isRegionView({ hasPlace: true, zoom: 6.5 }), false);
});

test('전국이 작게 보일수록 지역 핀을 줄이고, 자리가 없으면 이름을 겹치거나 뺀다', () => {
  const placeAt = (zoom) => layoutRegionPin(zoom).namePlace;
  assert.deepEqual([7, 6.2, 5.2].map(placeAt), ['below', 'overlap', 'none']);
  const sizeAt = (zoom) => Math.round(layoutRegionPin(zoom).size);
  assert.deepEqual([7.9, 6.5, 6, 5.2].map(sizeAt), [60, 48, 42, 32]);
});
