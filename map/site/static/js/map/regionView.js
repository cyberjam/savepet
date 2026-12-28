/** 이 줌부터 시·군 이름이 보이고(labelStyles.js), 핀을 나눠도 서로 많이 겹치지 않는다 */
export const REGION_VIEW_MAX_ZOOM = 8;

/** 공고를 지역별로 모아 보여 줄 때인지. 실종 위치를 지정한 뒤에는 축소해도 그 주변의 핀을 유지한다 */
export const isRegionView = ({ hasPlace, zoom }) =>
  !hasPlace && zoom < REGION_VIEW_MAX_ZOOM;

/** 지역 핀에 이름을 적는 자리 */
export const NAME_PLACE = {
  /** 꼬리 아래 */
  BELOW: 'below',
  /** 아래 핀에 가리지 않게 꼬리 위에 겹친다 */
  OVERLAP: 'overlap',
  /** 적을 자리가 없다. 화면 낭독기에는 핀의 aria-label 로 알린다 */
  NONE: 'none',
};

/** 전국이 작게 보일수록 핀 사이가 좁다. 이 줌부터는 이름을 꼬리 아래에 적거나 겹쳐 적을 자리가 있다 */
const MIN_ZOOM_BELOW = 6.45;
const MIN_ZOOM_OVERLAP = 5.85;

const MIN_PIN_SIZE = 32;
const MAX_PIN_SIZE = 60;

const scaleFrom = (size, zoom) => (newZoom) => size * 2 ** (newZoom - zoom);
const sizeWithNameBelow = scaleFrom(48, 6.5);
const sizeWithNameOverlap = scaleFrom(42, 6);

/**
 * 지역 핀이 서로 가리지 않는 크기와 이름 자리. 핀 사이의 거리는 줌에 따라 정해진다.
 * @returns {{ size: number, namePlace: string }}  size 는 사진의 지름(px)
 */
export const layoutRegionPin = (zoom) => {
  if (zoom >= MIN_ZOOM_BELOW) {
    const size = Math.min(sizeWithNameBelow(zoom), MAX_PIN_SIZE);
    return { size, namePlace: NAME_PLACE.BELOW };
  }
  const size = Math.max(MIN_PIN_SIZE, sizeWithNameOverlap(zoom));
  const hasRoom = zoom >= MIN_ZOOM_OVERLAP;
  return { size, namePlace: hasRoom ? NAME_PLACE.OVERLAP : NAME_PLACE.NONE };
};
