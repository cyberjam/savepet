/** 공고 카드와 공유 메시지의 문구 */
import { daysBetween, formatMonthDay, today } from '../../domain/dates.js';
import { isMisdated } from '../../domain/foundDay.js';
import { formatDistance } from '../../domain/geo.js';
import { shortenRegion } from '../../domain/korean.js';
import { isDistrict } from '../../domain/place.js';
import { DEADLINE_LEVEL } from '../../domain/protectedNotice.js';

/** 비어 있거나 기호만 적힌 특이사항, '없음', '특이사항 없음' */
const EMPTY_REMARK =
  /^[^가-힣a-z0-9]*((특이사항|특징|해당)?\s*없[음슴])?[^가-힣a-z0-9]*$/i;

const NEUTERED_LABEL = new Map([
  [true, '완료'],
  [false, '미완료'],
]);

/** 중성화 여부. 모르면 '' */
export const describeNeutered = ({ neutered }) =>
  NEUTERED_LABEL.get(neutered) ?? '';

/** '갈색&검정' → '갈색·검정', '기타(삼색)' → '삼색' */
export const describeColor = ({ color }) =>
  color.replace(/^기타\((.+)\)$/, '$1').replaceAll('&', '·');

/** 데이터에서 갈색 계열로 묶지만 갈색 점으로 그리면 다른 색으로 보이는 털색 */
const CREAM_COLOR = /크림|레몬|노란|노랑|금색|황색|치즈|베이지/;

/** 털색을 나타내는 색깔 점의 종류. 색은 sheet.css 에서 정한다 */
export const listSwatches = ({ color, colorGroups }) =>
  colorGroups.map((group) =>
    group === 'brown' && CREAM_COLOR.test(color) ? 'cream' : group,
  );

/** 보호소는 출생 연도만 적으므로 넘지 않는 나이로 적는다. 작년생은 한 살이 안 됐을 수도 있다. 모르면 '' */
export const describeAge = ({ isNewborn, birthYear }) => {
  if (isNewborn) return '생후 60일 미만';
  if (!birthYear) return '';
  const years = Number(today().slice(0, 4)) - birthYear;
  return years < 2 ? `${years + 1}살 미만` : `약 ${years}살`;
};

/** 보호소가 적은 특이사항. 비공개 처리했으면 그 사실을 알려 주고, 내용이 없으면 '' */
export const describeRemark = ({ remark, isRemarkHidden }) => {
  if (isRemarkHidden) return '개인정보가 포함되어 비공개 처리했어요';
  return EMPTY_REMARK.test(remark) ? '' : remark;
};

// ── 발견일과 발견 장소 ─────────────────────────────────────

/** 폭 360px 휴대폰에서 발견일과 함께 제목 두 줄에 들어가는 글자 수 */
const MAX_TITLE_PLACE_LENGTH = 18;

/** 제목에 적을 발견 장소. 길면 동네 이름만 적는다 */
export const titlePlace = ({ foundPlace, placeLabel }) =>
  foundPlace && foundPlace.length <= MAX_TITLE_PLACE_LENGTH
    ? foundPlace
    : placeLabel;

/** 실종일부터 발견일까지의 일수. 실종 위치나 정확한 실종일을 지정하지 않았으면 null */
const countDaysAfterLoss = ({ foundDay }, { place, lostDay, isLostEarlier }) =>
  place && lostDay && !isLostEarlier ? daysBetween(lostDay, foundDay) : null;

/** '전날', '5일 전' */
const formatDaysBefore = (count) => (count === 1 ? '전날' : `${count}일 전`);

/** '실종 2일 후 발견'. 실종일을 모르면 '12월 22일 발견' */
export const describeFoundDay = (notice, state) => {
  const daysAfterLoss = countDaysAfterLoss(notice, state);
  if (daysAfterLoss === null) return `${formatMonthDay(notice.foundDay)} 발견`;
  if (daysAfterLoss === 0) return '실종 당일 발견';
  if (daysAfterLoss > 0) return `실종 ${daysAfterLoss}일 후 발견`;
  const foundBefore = `실종 ${formatDaysBefore(-daysAfterLoss)} 발견`;
  return isMisdated(daysAfterLoss) ? `${foundBefore}으로 표기` : foundBefore;
};

/** 실종일보다 이르게 적힌 공고를 포함한 이유. 해당하지 않으면 '' */
export const foundDayNote = (notice, state) => {
  const daysAfterLoss = countDaysAfterLoss(notice, state);
  if (daysAfterLoss === null || !isMisdated(daysAfterLoss)) return '';
  const daysBefore = formatDaysBefore(-daysAfterLoss);
  return `발견일이 잘못 적혔을 수 있어 실종 ${daysBefore} 공고도 보여 드려요.`;
};

/** '약 1.2km'. 시·군·구로 검색했을 때는 중심에서 잰 거리가 의미 없어 '' */
export const describeDistance = (notice, { state, finder }) => {
  if (notice.hasVagueLocation) return '정확한 위치 모름';
  return state.place && !isDistrict(state.place)
    ? formatDistance(finder.distanceKm(notice))
    : '';
};

/** 핀이 실제 발견 장소와 다를 수 있을 때의 안내. 정확한 위치면 '' */
export const pinAccuracyNote = (notice) => {
  const { placeLabel, isHandedOver, hasExactLocation, hasVagueLocation } =
    notice;
  if (isHandedOver) {
    return '보호소에 인계된 장소예요. 실제 발견 장소는 전화로 확인하세요.';
  }
  if (hasVagueLocation) {
    return `정확한 위치를 몰라 핀을 ${placeLabel} 중심에 표시했어요.`;
  }
  return hasExactLocation ? '' : `핀은 ${placeLabel} 인근 위치예요.`;
};

// ── 공고 기간 ──────────────────────────────────────────────

/** '12월 14일 ~ 12월 24일' */
export const describePeriod = ({ noticeStart, noticeEnd }) =>
  `${formatMonthDay(noticeStart)} ~ ${formatMonthDay(noticeEnd)}`;

/** 사진 바로 아래에 붙이는 표시. '공고 7일 남음' */
export const describeDaysLeft = (notice) => {
  const daysLeft = notice.daysLeft();
  if (daysLeft < 0) return '공고 종료 · 아직 보호 중';
  if (daysLeft === 0) return '공고 오늘 종료';
  return `공고 ${daysLeft}일 남음`;
};

/**
 * 바로 전화해야 하는 이유. 서두르지 않아도 되면 ''
 * @param {string} collectedDay  보호 중임을 마지막으로 확인한 날
 */
export const reasonToCall = (notice, collectedDay) => {
  if (notice.isAdoptionPending) {
    return '입양 예정으로 표기된 공고예요. 본인 반려동물이면 바로 전화하세요.';
  }
  const { level } = notice.deadline();
  if (level === DEADLINE_LEVEL.NORMAL) return '';
  return level === DEADLINE_LEVEL.ENDED
    ? `${formatMonthDay(collectedDay)} 기준 보호 중이에요. 바로 전화하세요.`
    : '본인 반려동물로 보이면 바로 전화하세요.';
};

/** 공고 기간에 여유가 있을 때의 안내. 임박했거나 종료됐으면 사진 아래에서 재촉하므로 '' */
export const afterPeriodNote = (notice) =>
  notice.deadline().level === DEADLINE_LEVEL.NORMAL
    ? '기간이 지나면 입양될 수 있어요. 본인 반려동물로 보이면 바로 전화하세요.'
    : '';

// ── 공고 넘기기 ────────────────────────────────────────────

/** 마지막 공고에서 더 넘기려고 할 때의 알림 */
export const describeLastNotice = (unansweredCount) =>
  unansweredCount === 0
    ? '마지막 공고예요'
    : `마지막 공고예요. 답하지 않은 공고가 ${unansweredCount}건 있어요`;

// ── 공유 메시지 ────────────────────────────────────────────

/** 발견 장소에 시·군·구 이름이 없으면 관할 지역을 앞에 붙인다 */
const describeFoundPlace = ({ foundPlace, district }) => {
  const region = shortenRegion(district);
  const city = region.split(' ').pop();
  return foundPlace.includes(city) ? foundPlace : `${region} ${foundPlace}`;
};

/**
 * 주인에게 전해 달라고 보내거나, 함께 찾는 사람들끼리 확인할 때 모두 쓸 수 있는 메시지
 * @param {string} link  공고별 공유 페이지의 주소
 */
export const composeShareMessage = (notice, link) => {
  const { noticeNo, summary, foundDay, shelter } = notice;
  return [
    '혹시 찾고 계신 아이인가요?',
    '보호소에 있는 아이예요. 주인을 아시면 전해 주세요.',
    '',
    summary,
    `${formatMonthDay(foundDay)} ${describeFoundPlace(notice)}에서 발견`,
    `공고번호 ${noticeNo}`,
    `${shelter.name} ${shelter.tel}`,
    link,
  ].join('\n');
};
