/** 현황판 문구. 알릴 내용을 고르고 문장으로 만든다 */
import { LARGEST_RADIUS_KM } from '../../config.js';
import { DEADLINE_LEVEL } from '../../domain/protectedNotice.js';
import { FIRST_REFRESH_TEXT } from '../../domain/refreshSchedule.js';
import { findWiderSearch } from '../../domain/searchRadius.js';
import { VERDICT } from '../../domain/verdict.js';

const SEPARATOR = ' · ';
/** 상태줄에 적는 글자 수. 폭 360px 에서 두 줄, 한 줄, 버튼 옆 자리에 들어가는 만큼이다 */
const MAX_LENGTH = { TWO_LINES: 60, ONE_LINE: 34, BESIDE_BUTTON: 24 };

const isUrgent = (notice) => notice.deadline().level === DEADLINE_LEVEL.URGENT;

/** 실종 직후라 실종된 뒤에 발견한 공고가 아직 없는지 */
const isBeforeFirstNotice = ({ coverage, finder }, unanswered) =>
  coverage.isJustLost &&
  finder.answeredNearby().length === 0 &&
  unanswered.every((notice) => finder.isFoundBeforeLoss(notice));

/**
 * 실종 위치 주변의 현황. 상태줄과 버튼 문구의 근거로 쓴다.
 * newCount 와 urgentCount 는 unansweredCount 의 일부다.
 * 휴대폰에 맞춘 문구를 받으려면 isPhone 을 더한다(statusPanel.js).
 */
export const summarizeNearby = (app) => {
  const { state, finder, coverage, hasNoNews } = app;
  const unanswered = finder.unanswered();
  return {
    place: state.place,
    radiusKm: state.radiusKm,
    expandedFromKm: state.expandedFromKm,
    coverage,
    unansweredCount: unanswered.length,
    newCount: finder.newOnes().length,
    resumeIndex: finder.resumeIndex(),
    urgentCount: unanswered.filter(isUrgent).length,
    answeredCount: finder.answeredNearby().length,
    candidateCount: finder.countAnswered(VERDICT.CANDIDATE),
    widerSearch: findWiderSearch(finder, state.radiusKm),
    isTooEarly: isBeforeFirstNotice(app, unanswered),
    hasNoNews,
  };
};

/** 실종 직후에는 휴대폰의 하단 바에 보호소 연락처 버튼을 상태줄과 나란히 둔다 */
const isContactBesideStatus = ({ isPhone, isTooEarly, unansweredCount }) =>
  isPhone && isTooEarly && unansweredCount > 0;

/** 휴대폰에는 한 줄만 적는다. 공고가 없거나 갱신이 지연됐으면 이유까지 적는다 */
const maxLengthOf = (nearby) => {
  if (isContactBesideStatus(nearby)) return MAX_LENGTH.BESIDE_BUTTON;
  const { isPhone, unansweredCount, coverage } = nearby;
  const isOneLine = isPhone && unansweredCount > 0 && !coverage.isStale;
  return isOneLine ? MAX_LENGTH.ONE_LINE : MAX_LENGTH.TWO_LINES;
};

/** 중요한 내용부터 담고, 글자 수를 넘기는 내용은 뺀다 */
const joinByPriority = (messages, maxLength) =>
  messages.filter(Boolean).reduce((status, message) => {
    const extended = status ? status + SEPARATOR + message : message;
    return extended.length <= maxLength ? extended : status;
  }, '');

/** 확인할 공고가 없는 이유 */
const describeEmptyResult = ({ answeredCount, radiusKm, widerSearch }) => {
  if (answeredCount > 0) return `${answeredCount}마리 확인 완료`;
  return `${widerSearch ? radiusKm : LARGEST_RADIUS_KM}km 안에 공고 없음`;
};

/** 갱신이 지연됐으면 다른 내용보다 먼저, 언제 데이터인지 날짜까지 적는다 */
const listDelay = ({ isStale, collectedText }) =>
  isStale ? ['갱신 지연', `${collectedText} 기준`] : [];

export const describeLostAfterCollection = (coverage) =>
  coverage.isStale
    ? [...listDelay(coverage), '이후 공고는 다음 갱신 때 반영돼요'].join(
        SEPARATOR,
      )
    : `당일 공고는 ${FIRST_REFRESH_TEXT}부터 반영돼요`;

/** 실종일 이후의 공고 가운데 데이터에 없는 것 */
const describeMissing = ({ missingPeriod, missingClosedPeriod }) => {
  if (missingPeriod) return `${missingPeriod} 공고는 미포함`;
  return missingClosedPeriod && `${missingClosedPeriod} 발견은 보호 중만 표시`;
};

/** 확인할 공고가 있는지, 새로 올라왔는지처럼 가장 먼저 알릴 내용 */
const describeResult = (nearby) => {
  const { newCount, isTooEarly, unansweredCount, hasNoNews } = nearby;
  if (newCount > 0) return `지난 방문 이후 신규 ${newCount}마리`;
  if (isTooEarly) return '실종일 이후 발견된 동물 없음';
  if (unansweredCount === 0) return describeEmptyResult(nearby);
  return hasNoNews && '지난 방문 이후 신규 없음';
};

/** 실종 위치를 지정한 뒤의 상태줄 */
export const nearbyStatus = (nearby) => {
  const { coverage, unansweredCount, urgentCount } = nearby;
  const { expandedFromKm, radiusKm } = nearby;
  if (coverage.isLostAfterCollection) {
    return describeLostAfterCollection(coverage);
  }
  const isExpanded = unansweredCount > 0 && expandedFromKm > 0;
  return joinByPriority(
    [
      ...listDelay(coverage),
      describeResult(nearby),
      isExpanded && `${expandedFromKm}km 내 공고가 없어 ${radiusKm}km로 확대`,
      urgentCount > 0 && `공고 종료 임박 ${urgentCount}마리`,
      describeMissing(coverage),
      !coverage.isStale && `${coverage.collectedTime} 갱신`,
    ],
    maxLengthOf(nearby),
  );
};

/** 아직 고르지 않은 실종 조건을 묻는다. 모두 골랐으면 '' */
export const missingConditionText = ({ species, lostDay }) => {
  if (species === null && !lostDay) return '동물 종류와 실종일을 선택하세요';
  if (species === null) return '동물 종류를 선택하세요';
  return lostDay ? '' : '실종일을 선택하세요';
};

/** 현황판의 버튼을 눌렀을 때 할 일 */
export const ACTION = {
  REVIEW: 'review',
  WIDEN: 'widen',
  GUIDE: 'guide',
};

const GUIDE_ACTION = {
  type: ACTION.GUIDE,
  label: '보호소 연락처',
  shortLabel: '보호소',
};

/** 사진 목록을 여는 버튼(noticeList.js) */
const reviewAction = (count) => ({
  type: ACTION.REVIEW,
  label: '공고 목록 보기',
  shortLabel: '공고',
  count,
});

/** 실종 위치를 지정하기 전의 버튼 */
export const overviewActions = (count) => ({
  primary: reviewAction(count),
  secondary: null,
});

/** 후보를 찾았거나 실종 직후, 수집 전이면 넓혀 찾기보다 연락이 먼저다 */
const isContactFirst = ({ coverage, isTooEarly, candidateCount }) =>
  coverage.isLostAfterCollection || isTooEarly || candidateCount > 0;

/** 확인할 공고가 없을 때 할 일 */
const actionWithoutNotices = (nearby) => {
  const { widerSearch } = nearby;
  if (!widerSearch || isContactFirst(nearby)) return GUIDE_ACTION;
  const { radiusKm, count } = widerSearch;
  return {
    type: ACTION.WIDEN,
    label: `${radiusKm}km로 넓히기`,
    shortLabel: `${radiusKm}km 확대`,
    count,
    radiusKm,
  };
};

/**
 * 현황판의 버튼. primary 는 먼저 할 일이고, 다른 할 일이 없으면 secondary 는 null 이다.
 * count 는 하단 바의 버튼에 함께 적는 마리 수, shortLabel 은 휴대폰의 하단 바에 적는 문구다.
 * isInMenu 는 같은 버튼이 '더보기'에 있어 하단 바가 있는 화면에서는 숨기는 버튼이다.
 */
export const nextActions = (nearby) => {
  const { unansweredCount, isTooEarly } = nearby;
  if (unansweredCount === 0) {
    return { primary: actionWithoutNotices(nearby), secondary: null };
  }
  const review = reviewAction(unansweredCount);
  if (isContactBesideStatus(nearby)) {
    return { primary: review, secondary: GUIDE_ACTION };
  }
  if (isTooEarly) {
    const label = `공고 ${unansweredCount}건 보기`;
    return { primary: GUIDE_ACTION, secondary: { ...review, label } };
  }
  const label = '관할 보호소 연락처·대응 방법';
  return {
    primary: review,
    secondary: { ...GUIDE_ACTION, label, isInMenu: true },
  };
};

/**
 * 사용자가 응답한 공고의 수. 자료에서 사라진 우리 아이 후보와 저장한 공고도 센다
 * @returns {{ markedCount: number, vanishedCount: number, hasAnswers: boolean }}
 *   markedCount 는 우리 아이 후보와 저장한 공고, vanishedCount 는 그중 지도에서 빠진 공고의 수
 */
export const summarizeAnswers = (finder) => {
  const sum = (count) =>
    [VERDICT.CANDIDATE, VERDICT.HELD].reduce(
      (total, verdict) => total + count(verdict),
      0,
    );
  const markedCount = sum((verdict) => finder.countAnswered(verdict));
  return {
    markedCount,
    vanishedCount: sum((verdict) => finder.vanished(verdict).length),
    hasAnswers:
      markedCount > 0 || finder.answeredWith(VERDICT.REJECTED).length > 0,
  };
};

/** 저장 버튼에서 화면 낭독기로 읽을 내용. 우리 아이 후보와 저장한 공고가 없으면 '' */
export const describeAnswers = ({ markedCount, vanishedCount }) =>
  [
    markedCount > 0 && `${markedCount}마리`,
    vanishedCount > 0 && `${vanishedCount}마리 상태 확인 필요`,
  ]
    .filter(Boolean)
    .join(', ');

/** 배지가 하단 바를 넘지 않게 이보다 큰 수는 줄여 적는다 */
const MAX_BADGE_COUNT = 999;

export const badgeText = (count) =>
  count > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}+` : `${count}`;
