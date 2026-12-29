import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { mock, test } from 'node:test';

import { RADIUS_STEPS_KM } from '../../site/static/js/config.js';
import { kmBetweenLineAnd } from '../../site/static/js/domain/geo.js';
import { PLACE_TYPE } from '../../site/static/js/domain/place.js';
import { SearchArea } from '../../site/static/js/domain/searchArea.js';
import { SearchAreas } from '../../site/static/js/domain/searchAreas.js';
import { YEONNAM } from './support/fixtures.js';

const BASE = new URL('../../site/static/base/', import.meta.url);
const readBase = (name) => JSON.parse(readFileSync(new URL(name, BASE)));

const SEOCHO = { ...YEONNAM, name: '서울 서초구', type: PLACE_TYPE.DISTRICT };
const BUNDANG_EDGE = { lng: 127.105, lat: 37.4 };

test('선분까지의 거리는 가장 가까운 점까지 잰다', () => {
  const point = { lng: 127, lat: 37 };
  const kmTo = (start, end) =>
    Math.round(kmBetweenLineAnd(point, start, end) * 10) / 10;
  assert.equal(kmTo([126.9, 37.01], [127.1, 37.01]), 1.1);
  assert.equal(kmTo([127, 37.02], [127, 37.05]), 2.2);
  assert.equal(kmTo([127, 37.02], [127, 37.02]), 2.2);
});

test('여러 고리 중 하나에만 들어도 범위 안이고, 여유 거리만큼 밖까지 포함한다', () => {
  const square = (west) => [
    [west, 37],
    [west + 0.1, 37],
    [west + 0.1, 37.1],
    [west, 37.1],
  ];
  const area = new SearchArea({
    border: [],
    outlines: { 3: [square(127), square(128)] },
  });
  const includes = (lng, marginKm = 0) =>
    area.includes({ lng, lat: 37.05 }, { radiusKm: 3, marginKm });
  assert.equal(includes(127.05), true);
  assert.equal(includes(128.05), true);
  assert.equal(includes(127.5), false);
  assert.equal(includes(127.11), false);
  assert.equal(includes(127.11, 1), true);
});

test('배포하는 자료에는 검색할 수 있는 시·군·구마다 반경 단계별 범위가 있다', () => {
  const names = readBase('places.json')
    .filter(([, , , type]) => type === 'g')
    .map(([name]) => `${name}.json`);
  assert.deepEqual(readdirSync(new URL('areas/', BASE)).sort(), names.sort());
  names.forEach((name) => {
    const { border, outlines } = readBase(`areas/${name}`);
    assert.ok(border.length > 0, name);
    assert.deepEqual(Object.keys(outlines).map(Number), RADIUS_STEPS_KM, name);
  });
});

test('서초구에서 5km 안의 분당은 5km 부터 범위에 든다', () => {
  const area = new SearchArea(readBase('areas/서울 서초구.json'));
  const includes = (radiusKm) =>
    area.includes(BUNDANG_EDGE, { radiusKm, marginKm: 0 });
  assert.deepEqual(RADIUS_STEPS_KM.map(includes), [false, true, true, true]);
});

test('범위는 시·군·구를 검색했을 때만 한 번 받는다', async () => {
  const load = mock.fn(async () => ({ border: [], outlines: {} }));
  const areas = new SearchAreas(load);
  await areas.load(null);
  await areas.load(YEONNAM);
  await areas.load(SEOCHO);
  await areas.load(SEOCHO);
  assert.equal(load.mock.callCount(), 1);
  assert.ok(areas.find(SEOCHO) instanceof SearchArea);
  assert.equal(areas.find(YEONNAM), null);
  assert.equal(areas.find(null), null);
});

test('범위를 받지 못해도 오류를 내지 않고, 다음에 다시 받는다', async () => {
  const log = mock.method(console, 'error', () => {});
  const load = mock.fn(async () => {
    throw new Error('연결 끊김');
  });
  const areas = new SearchAreas(load);
  await areas.load(SEOCHO);
  await areas.load(SEOCHO);
  assert.equal(areas.find(SEOCHO), null);
  assert.equal(load.mock.callCount(), 2);
  log.mock.restore();
});
