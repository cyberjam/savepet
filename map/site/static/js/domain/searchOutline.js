import { kmBetweenLineAnd, kmPerDegree } from './geo.js';

/** 고리의 이웃한 두 점마다 부른다. 마지막 점은 첫 점과 이어진다 */
const countEdges = (ring, test) =>
  ring.filter((start, index) => test(start, ring[(index + 1) % ring.length]))
    .length;

/** 점에서 오른쪽으로 그은 선이 이 변과 만나는지 */
const isCrossed = ({ lng, lat }, [startLng, startLat], [endLng, endLat]) => {
  if (startLat > lat === endLat > lat) return false;
  const ratio = (lat - startLat) / (endLat - startLat);
  return lng < startLng + (endLng - startLng) * ratio;
};

/** 오른쪽으로 그은 선이 고리와 홀수 번 만나면 안쪽이다 */
const isInsideRing = (point, ring) =>
  countEdges(ring, (start, end) => isCrossed(point, start, end)) % 2 === 1;

const isNearRing = (point, ring, marginKm) =>
  countEdges(
    ring,
    (start, end) => kmBetweenLineAnd(point, start, end) <= marginKm,
  ) > 0;

/** 고리를 감싸는 사각형. 멀리 있는 점은 변마다 재지 않고 여기서 걸러 낸다 */
const boxOf = (ring) => {
  const lngs = ring.map(([lng]) => lng);
  const lats = ring.map(([, lat]) => lat);
  return {
    west: Math.min(...lngs),
    east: Math.max(...lngs),
    south: Math.min(...lats),
    north: Math.max(...lats),
  };
};

const isInsideBox = ({ lng, lat }, box, marginKm) => {
  const km = kmPerDegree(lat);
  const [lngMargin, latMargin] = [marginKm / km.lng, marginKm / km.lat];
  return (
    lng >= box.west - lngMargin &&
    lng <= box.east + lngMargin &&
    lat >= box.south - latMargin &&
    lat <= box.north + latMargin
  );
};

/** 반경 하나의 범위. 공고의 위치는 바뀌지 않으므로 한 번 판단한 결과를 다시 쓴다 */
export class SearchOutline {
  #shapes;

  #results = new WeakMap();

  constructor(rings) {
    this.rings = rings;
    this.#shapes = rings.map((ring) => ({ ring, box: boxOf(ring) }));
  }

  includes(notice, marginKm) {
    if (!this.#results.has(notice)) {
      this.#results.set(notice, this.#judge(notice, marginKm));
    }
    return this.#results.get(notice);
  }

  #judge(notice, marginKm) {
    return this.#shapes.some(
      ({ ring, box }) =>
        isInsideBox(notice, box, marginKm) &&
        (isInsideRing(notice, ring) ||
          (marginKm > 0 && isNearRing(notice, ring, marginKm))),
    );
  }
}
