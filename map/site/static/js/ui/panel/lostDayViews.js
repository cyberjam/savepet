/** 실종일을 고르는 두 가지 모양. 옆으로 미는 날짜 띠와 달력 */
import { dateOf, monthOf, weekdayOf, WEEKDAYS } from '../../domain/dates.js';
import { moveWithArrowKeys } from '../arrowKeys.js';
import { button, element } from '../dom.js';

/** @param {(option: LostDayOption) => void} onSelect */
const createOption = (option, onSelect, ...content) => {
  const node = button('', '', () => onSelect(option));
  node.append(...content);
  node.setAttribute('aria-label', option.label);
  node.setAttribute('aria-pressed', option.isSelected);
  return node;
};

const createOthers = (others, onSelect) =>
  others.map((option) => createOption(option, onSelect, option.label));

const monthName = (day) => `${monthOf(day)}월`;

const isSameMonth = (day, other) => day.slice(0, 6) === other.slice(0, 6);

/** 선택한 날짜. 선택하지 않았으면 오늘 */
const currentDayIn = (node, todayButton) =>
  node.querySelector('[aria-pressed="true"]') ?? todayButton;

/** 최근 날짜부터 한 줄로 놓는다. 달이 바뀌는 자리에는 몇 월인지 적는다 */
export const createDayStrip = ({ days, linkedDay, others }, onSelect) => {
  const recentFirst = [...days].reverse();
  if (linkedDay) recentFirst.push(linkedDay);
  const nodes = recentFirst.flatMap((option, index) => {
    const { lostDay, name } = option;
    const dayName = element('small', '', name);
    const node = createOption(option, onSelect, dayName, dateOf(lostDay));
    const previous = recentFirst[index - 1];
    return previous && isSameMonth(previous.lostDay, lostDay)
      ? [node]
      : [element('span', 'month', monthName(lostDay)), node];
  });
  const strip = element(
    'div',
    'day-strip',
    ...nodes,
    ...createOthers(others, onSelect),
  );
  const stop = currentDayIn(strip, strip.querySelector('button'));
  moveWithArrowKeys(strip, { stop, rowLength: 1 });
  return strip;
};

/** 첫 칸과 매달 1일에는 몇 월인지 함께 적는다 */
const createCalendarDay = (option, index, onSelect) => {
  const date = dateOf(option.lostDay);
  const hasMonth = index === 0 || date === 1;
  const node = createOption(
    option,
    onSelect,
    ...(hasMonth ? [element('small', '', monthName(option.lostDay))] : []),
    element('span', '', date),
  );
  node.classList.toggle('since-lost', option.isSinceLost);
  return node;
};

export const createCalendar = ({ days, others }, onSelect) => {
  const blankCount = WEEKDAYS.indexOf(weekdayOf(days[0].lostDay));
  const grid = element(
    'div',
    'calendar',
    ...WEEKDAYS.map((weekday) => element('small', 'weekday', weekday)),
    ...Array.from({ length: blankCount }, () => element('span')),
    ...days.map((option, index) => createCalendarDay(option, index, onSelect)),
  );
  // 크롬은 Tab 으로 닿는 버튼이 없는 스크롤 영역에 멈춘다. 아래의 '이전'을 선택했을 때가 그렇다
  grid.tabIndex = -1;
  const footer = element(
    'div',
    'other-days',
    ...createOthers(others, onSelect),
  );
  const calendar = element('div', 'calendar-view', grid, footer);
  const stop = currentDayIn(calendar, grid.lastElementChild);
  moveWithArrowKeys(calendar, { stop, rowLength: WEEKDAYS.length });
  return calendar;
};
