/** 현황판 머리글. 화면 상태마다 제목, 상태줄, 숫자를 정한다 */
import { addDays, formatMonthDay, today } from '../../domain/dates.js';
import { formatNumber } from '../../domain/korean.js';
import { SPECIES_LABEL } from '../../domain/notice.js';
import { describeArea } from '../../domain/place.js';
import { describeLostDay } from '../lostDayText.js';
import { describeLostAfterCollection, nearbyStatus } from './statusText.js';

const UNIT = '마리';

const countOnDay = (notices, day) =>
  notices.filter(({ noticeStart }) => noticeStart === day).length;

/** 실종 위치를 지정한 뒤. 응답한 만큼 줄어드는 숫자라 응답을 시작하면 남은 수라고 알린다 */
export const describeNearby = (nearby) => ({
  title: describeArea(nearby.place, nearby.radiusKm),
  status: nearbyStatus(nearby),
  count: nearby.unansweredCount,
  unit: UNIT,
  isRemaining: nearby.answeredCount > 0,
});

/** 오늘과 어제는 날짜 대신 이름으로 부른다 */
const nameOfDay = (day) => {
  if (day === today()) return '오늘';
  return day === addDays(today(), -1) ? '어제' : formatMonthDay(day);
};

const describeFeaturedDay = (listed, day) => {
  const newCount = countOnDay(listed, day);
  const newText = newCount > 0 ? `${formatNumber(newCount)}${UNIT}` : '없음';
  return `${nameOfDay(day)} 신규 ${newText}`;
};

/** 실종일을 골랐으면 그 뒤에 발견한 공고만 센 수라고 알린다 */
const overviewStatus = ({ state, catalog, coverage }, listed) => {
  if (coverage.isLostAfterCollection) {
    return describeLostAfterCollection(coverage);
  }
  if (coverage.isStale) return `갱신 지연 · ${coverage.collectedText} 기준`;
  return state.lostDay
    ? `${describeLostDay(state)} 실종 기준`
    : describeFeaturedDay(listed, catalog.featuredDay);
};

/**
 * 실종 위치를 지정하기 전.
 * 신규 공고 수를 크게 적으면 전체 수로 읽힌다. 큰 숫자는 지도에 표시한 수로 맞춘다
 */
export const describeOverview = (app) => {
  const { state, finder } = app;
  const listed = finder.listed();
  return {
    title: `보호 중인 ${SPECIES_LABEL[state.species] ?? '동물'}`,
    status: overviewStatus(app, listed),
    count: listed.length,
    unit: UNIT,
  };
};
