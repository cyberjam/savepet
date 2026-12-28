import { RADIUS_STEPS_KM } from '../config.js';
import { DataCoverage } from './dataCoverage.js';
import { SPECIES } from './notice.js';
import { NoticeFinder } from './noticeFinder.js';
import { isDistrict } from './place.js';

/** 읍·면·동으로 검색하면 최소한 그 지역은 덮도록 반경을 잡는다 */
const PLACE_SIZE_MARGIN = 1.3;
const MAX_PLACE_SIZE_KM = 10;
/** 고양이는 이동 거리가 짧아 이보다 멀리 자동으로 넓히지 않는다 */
const MAX_CAT_RADIUS_KM = 10;

/** 시·군·구는 거리와 무관하게 소속 공고를 모두 포함하므로 크기에 맞추지 않는다 */
const radiusToCover = (place) =>
  isDistrict(place)
    ? 0
    : Math.min(MAX_PLACE_SIZE_KM, place.sizeKm * PLACE_SIZE_MARGIN);

/** 반경이 지명의 크기보다 좁은지. 이때는 직접 선택한 반경만 넓히지 않고 그대로 쓴다 */
export const isNarrowerThanPlace = (radiusKm, place) =>
  radiusKm < radiusToCover(place);

const startingRadius = ({ place, preferredRadiusKm, isRadiusChosen }) => {
  const minimumKm = isRadiusChosen ? 0 : radiusToCover(place);
  const requiredKm = Math.max(preferredRadiusKm, minimumKm);
  return RADIUS_STEPS_KM.find((step) => step >= requiredKm);
};

/** 한 단계 넓은 반경. 가장 넓은 단계 다음은 가장 좁은 단계다 */
export const nextRadius = (radiusKm) =>
  RADIUS_STEPS_KM.find((step) => step > radiusKm) ?? RADIUS_STEPS_KM[0];

const widerSteps = ({ species }, radiusKm) => {
  const limitKm = species === SPECIES.CAT ? MAX_CAT_RADIUS_KM : Infinity;
  return RADIUS_STEPS_KM.filter((step) => step > radiusKm && step <= limitKm);
};

/**
 * 적용할 반경을 정한다. 선택한 반경에 공고가 없으면 공고가 나오는 단계까지 넓힌다.
 * 실종 직후에는 멀리 있는 공고도 대부분 실종 전날 발견분이라 넓히지 않는다.
 */
export const chooseRadius = (catalog, state) => {
  if (!state.place) return { radiusKm: state.radiusKm, expandedFromKm: 0 };

  const radiusKm = startingRadius(state);
  const finder = new NoticeFinder(catalog, { ...state, radiusKm });
  const coverage = new DataCoverage(catalog.meta, state.lostDay);
  const isTooEarly = coverage.isLostAfterCollection || coverage.isJustLost;
  const hasNotices =
    finder.nearby().length > 0 || finder.answeredNearby().length > 0;
  if (isTooEarly || hasNotices) return { radiusKm, expandedFromKm: 0 };

  const widerKm = widerSteps(state, radiusKm).find(
    (step) => finder.unanswered(step).length > 0,
  );
  return widerKm
    ? { radiusKm: widerKm, expandedFromKm: radiusKm }
    : { radiusKm, expandedFromKm: 0 };
};

/**
 * @typedef {object} WiderSearch
 * @property {number} radiusKm
 * @property {number} count
 * @property {number} beforeLossCount  발견일이 실종일보다 이르게 적힌 수
 */

/**
 * 확인할 공고가 새로 나타나는 가장 가까운 반경 단계. 더 넓혀도 없으면 null
 * @returns {WiderSearch|null}
 */
export const findWiderSearch = (finder, currentRadiusKm) => {
  const wider = RADIUS_STEPS_KM.filter((step) => step > currentRadiusKm)
    .map((radiusKm) => ({ radiusKm, notices: finder.unanswered(radiusKm) }))
    .find(({ notices }) => notices.length > 0);
  if (!wider) return null;

  const { radiusKm, notices } = wider;
  return {
    radiusKm,
    count: notices.length,
    beforeLossCount: notices.filter((notice) =>
      finder.isFoundBeforeLoss(notice),
    ).length,
  };
};
