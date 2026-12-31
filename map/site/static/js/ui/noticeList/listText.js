/** 사진 목록의 문구 */
import { formatMonthDay, formatShortDay } from '../../domain/dates.js';
import { formatDistance } from '../../domain/geo.js';
import {
  formatNumber,
  shortenRegion,
  withParticle,
} from '../../domain/korean.js';
import { SPECIES_LABEL } from '../../domain/notice.js';
import { criteriaFor, hasAppearance } from '../../domain/appearance.js';
import { isDistrict, shortPlaceName } from '../../domain/place.js';
import { DEADLINE_LEVEL } from '../../domain/protectedNotice.js';
import { VERDICT } from '../../domain/verdict.js';

/** 카드에 적는 정렬 순서 */
export const describeOrder = ({ place, appearance }) => {
  if (place === null) return '최신순';
  return hasAppearance(appearance) ? '비슷한 순' : '거리순';
};

/** 지도에서 지정한 위치의 이름에는 이미 '근처'가 있다 */
const describeNear = (place) => {
  const name = shortPlaceName(place);
  return name.endsWith('근처') ? name : `${name} 근처`;
};

/** '보호 중인 동물', '수곡동 근처 강아지' */
export const describeList = ({ place, species }) => {
  const animal = SPECIES_LABEL[species] ?? '동물';
  return `${place ? describeNear(place) : '보호 중인'} ${animal}`;
};

/**
 * 한 마리씩 확인하는 버튼의 문구. 신규 공고나 보던 공고가 있으면 거기부터 보여 준다고 알린다.
 * \u00a0 은 버튼이 좁아도 순번 앞에서만 줄이 바뀌게 하는 공백이다.
 */
export const describeReview = ({ newCount, resumeIndex, unansweredCount }) => {
  if (newCount > 0) return `신규 ${newCount}마리 확인`;
  if (resumeIndex === 0) return '차례로 확인';
  const position = `${resumeIndex + 1}\u00a0/\u00a0${unansweredCount}`;
  return `이어서\u00a0확인 (${position})`;
};

/** 실종 위치를 지정한 목록의 안내. 특징으로 공고를 거르지 않는다는 것도 알린다 */
export const describeSearched = (state, { totalCount, unansweredCount }) => {
  const order = describeOrder(state);
  if (totalCount > 0 && unansweredCount === 0) {
    return `${order} · 모두 확인했어요`;
  }
  return hasAppearance(state.appearance) && totalCount > 0
    ? `${order} · ${formatNumber(totalCount)}마리 모두 표시`
    : `${order} · 특징을 고르면 비슷한 순`;
};

/** '같아요 2', '그 외 12' */
export const describeSection = (title, count) =>
  `${title} ${formatNumber(count)}`;

/** 고른 특징과 다른 공고도 보여 주는 이유. 고양이에게는 크기를 묻지 않는다 */
export const describeOthers = ({ species }) => {
  const labels = criteriaFor(species).map(({ label }) => label);
  return `${withParticle(labels.join('·'), '이', '가')} 잘못 등록됐을 수 있어요`;
};

// ── 사진 한 장 ─────────────────────────────────────────────

/** 거리를 알 수 없거나 시·군·구로 검색했으면 관할 지역의 이름을 적는다 */
const describePlace = (notice, { state: { place }, finder }) => {
  const hasDistance = place && !isDistrict(place) && !notice.hasVagueLocation;
  return hasDistance
    ? formatDistance(finder.distanceKm(notice)).replace('약 ', '')
    : shortenRegion(notice.district).split(' ').pop();
};

/** 사진에 적는 장소와 날짜, 화면 낭독기로 읽을 이름 */
export const describeTile = (notice, app) => {
  const place = describePlace(notice, app);
  const { summary, foundDay } = notice;
  return {
    place,
    day: formatShortDay(foundDay),
    spokenName: `${summary}, ${place}, ${formatMonthDay(foundDay)} 발견`,
  };
};

/**
 * 사진을 그대로 보여 주지 않는 이유. 보여 주면 ''
 * @param {boolean} isPhotoCovered  App.isPhotoCovered 의 결과
 */
export const describePhotoGap = ({ hasPhoto }, isPhotoCovered) => {
  if (!hasPhoto) return '사진 없음';
  return isPhotoCovered ? '부상·질병' : '';
};

export const VERDICT_LABEL = {
  [VERDICT.REJECTED]: '제외',
  [VERDICT.HELD]: '저장',
  [VERDICT.CANDIDATE]: '같아요',
};

/**
 * 사진 위에 얹는 표시. 응답, 신규, 종료 임박 순으로 하나만 적고 해당하지 않으면 label 은 ''
 * @param {boolean} showsVerdict  응답을 표시할지
 * @returns {{ label: string, kind: string }}  kind 는 CSS 클래스
 */
export const describeMark = (notice, finder, showsVerdict = true) => {
  const verdict = finder.verdictOf(notice);
  if (verdict && showsVerdict) {
    return { label: VERDICT_LABEL[verdict], kind: verdict };
  }
  if (finder.isNew(notice)) return { label: '신규', kind: 'new' };
  const { level, label } = notice.deadline();
  return level === DEADLINE_LEVEL.URGENT
    ? { label, kind: 'urgent' }
    : { label: '', kind: '' };
};
