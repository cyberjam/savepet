/** 실종일에 관한 문구. 표기는 실종일 버튼, 공유 메시지, 현황판이 함께 쓴다 */
import { addDays, formatMonthDay } from '../domain/dates.js';

/**
 * '12월 25일'. 정확한 날짜 대신 '이전'으로 지정했으면 '11월 18일 이전'
 * @param {{ lostDay: string, isLostEarlier: boolean }} state
 * @param {(day: string) => string} [formatDay]  날짜 형식
 */
export const describeLostDay = (
  { lostDay, isLostEarlier },
  formatDay = formatMonthDay,
) => (isLostEarlier ? `${formatDay(lostDay)} 이전` : formatDay(lostDay));

/** 실종일이 일러 표시하지 못하는 공고가 있으면 알린다. 없으면 '' */
export const describeUnlisted = (lostDay, { firstDay, closedFirstDay }) => {
  if (!lostDay || lostDay >= closedFirstDay) return '';
  return lostDay < firstDay
    ? `${formatMonthDay(firstDay)} 이후에 발견된 동물만 있어요`
    : `${formatMonthDay(addDays(closedFirstDay, -1))} 이전 발견은 보호 중만 표시해요`;
};
