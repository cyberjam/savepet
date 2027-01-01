/** 이 줌부터 시·군 이름이 보이고(labelStyles.js), 핀을 나눠도 서로 많이 겹치지 않는다 */
export const REGION_VIEW_MAX_ZOOM = 8;

/** 공고를 지역별로 모아 보여 줄 때인지. 실종 위치를 지정한 뒤에는 축소해도 그 주변의 핀을 유지한다 */
export const isRegionView = ({ hasPlace, zoom }) =>
  !hasPlace && zoom < REGION_VIEW_MAX_ZOOM;

/** 지역 핀에 이름을 적는 자리 */
const NAME_PLACE = {
  /** 꼬리 아래 */
  BELOW: 'below',
  /** 아래 핀에 가리지 않게 꼬리 위에 겹친다 */
  OVERLAP: 'overlap',
  /** 적을 자리가 없다. 화면 낭독기에는 핀의 aria-label 로 알린다 */
  NONE: 'none',
};

/** 이 줌부터는 이름을 꼬리 아래에 적거나 겹쳐 적을 자리가 있다 */
const MIN_ZOOM_BELOW = 6.45;
const MIN_ZOOM_OVERLAP = 5.85;

/** 지역 이름을 적을 자리. 전국이 작게 보일수록 핀 사이가 좁다 */
export const findNamePlace = (zoom) => {
  if (zoom >= MIN_ZOOM_BELOW) return NAME_PLACE.BELOW;
  return zoom >= MIN_ZOOM_OVERLAP ? NAME_PLACE.OVERLAP : NAME_PLACE.NONE;
};
