/** 실종일로 고를 수 있는 날짜와 그 이름 */
import {
  addDays,
  dayRange,
  daysBetween,
  formatMonthDay,
  formatShortDay,
  today,
  weekdayOf,
} from '../../domain/dates.js';
import { describeLostDay } from '../lostDayText.js';

/** 수집 범위보다 이만큼 이른 날짜까지 하루씩 나열한다 */
const EXTRA_DAYS = 7;

const RECENT_DAY_NAMES = ['오늘', '어제', '그저께'];

const recentNameOf = (day) => RECENT_DAY_NAMES[daysBetween(day, today())];

/**
 * 고를 수 있는 실종일 하나
 * @typedef {object} LostDayOption
 * @property {string} lostDay
 * @property {boolean} isLostEarlier  정확한 날짜가 아니라 lostDay 이전으로만 지정하는지
 * @property {boolean} isSelected
 * @property {string} label  '12월 25일 금요일'. 하루를 고르는 선택지가 아니면 '11월 17일 이전'
 */

/** 하루를 고르는 선택지. name 은 '오늘'이나 '금요일', isSinceLost 는 실종일과 그 뒤의 날짜인지 */
const createDayOption = (day, { lostDay, isLostEarlier }) => {
  const name = recentNameOf(day) ?? `${weekdayOf(day)}요일`;
  return {
    lostDay: day,
    isLostEarlier: false,
    isSelected: !isLostEarlier && lostDay === day,
    isSinceLost: lostDay !== '' && lostDay <= day,
    name,
    label: `${formatMonthDay(day)} ${name}`,
  };
};

/** 하루씩 나열하지 않는 날짜를 하나로 묶은 선택지. 이미 선택했으면 그때의 날짜를 유지한다 */
const createEarlierOption = (oldestDay, { lostDay, isLostEarlier }) => {
  const selection = {
    lostDay: isLostEarlier ? lostDay : addDays(oldestDay, -1),
    isLostEarlier: true,
  };
  return {
    ...selection,
    isSelected: isLostEarlier,
    label: describeLostDay(selection),
  };
};

/** 실종일을 지정하지 않는 선택지 */
const UNKNOWN_DAY = {
  lostDay: '',
  isLostEarlier: false,
  isSelected: false,
  label: '날짜 모름',
};

/**
 * days 는 이어진 날짜를 이른 순서로, others 는 날짜를 하루로 고르지 않는 선택지를 나열한다.
 * 저장되거나 링크로 받은 날짜가 days 보다 오래됐으면 그 날짜를 linkedDay 에 담아 선택을 유지한다.
 * @param {{ firstDay: string, lastDay: string }} collected  공고를 수집한 기간
 * @param {{ lostDay: string, isLostEarlier: boolean }} state
 */
export const listLostDayOptions = ({ firstDay, lastDay }, state) => {
  const { lostDay, isLostEarlier } = state;
  const oldestDay = addDays(firstDay, -EXTRA_DAYS);
  const latestDay = lastDay > today() ? lastDay : today();
  const days = dayRange(oldestDay, latestDay);
  const isListed = !lostDay || isLostEarlier || days.includes(lostDay);
  return {
    days: days.map((day) => createDayOption(day, state)),
    linkedDay: isListed ? null : createDayOption(lostDay, state),
    others: [createEarlierOption(oldestDay, state), UNKNOWN_DAY],
  };
};

/** 버튼에 적을 실종일. '12/25 실종', '11/18 이전 실종' */
export const lostDayLabel = (state) =>
  state.lostDay ? `${describeLostDay(state, formatShortDay)} 실종` : '실종일';

/** 지정한 날짜와 지난 일수. '12월 20일 (일) · 5일 전', '12월 25일 (금) · 오늘' */
export const describeElapsed = (state) => {
  const { lostDay, isLostEarlier } = state;
  if (!lostDay || isLostEarlier) return lostDay && describeLostDay(state);
  const day = `${formatMonthDay(lostDay)} (${weekdayOf(lostDay)})`;
  // 기기의 날짜가 틀리면 실종일이 오늘보다 늦을 수 있다
  if (lostDay > today()) return day;
  const elapsed =
    recentNameOf(lostDay) ?? `${daysBetween(lostDay, today())}일 전`;
  return `${day} · ${elapsed}`;
};
