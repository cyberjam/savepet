/** 공유 링크나 북마크를 열었을 때의 알림. 바뀐 것이 없으면 '' */
import { isSamePosition } from '../domain/place.js';
import { idsAnswered, VERDICT } from '../domain/verdict.js';
import { hasSameSearch } from '../state/shareLink.js';

/** 화면에 적는 조건. 위치는 이름 대신 좌표로 비교한다 */
const SHOWN_CONDITIONS = ['species', 'lostDay', 'isLostEarlier', 'radiusKm'];

const looksSame = (saved, linked) =>
  isSamePosition(saved.place, linked.place) &&
  SHOWN_CONDITIONS.every((key) => saved[key] === linked[key]);

/** 북마크에 담긴 조건 대신 그 뒤에 바꾼 조건을 유지했을 때 */
export const describeKeptSearch = (saved, linked) =>
  hasSameSearch(saved, linked) || looksSame(saved, linked)
    ? ''
    : '최근 검색 조건으로 열었어요';

const countCandidates = ({ verdicts }) =>
  idsAnswered(verdicts, VERDICT.CANDIDATE).length;

/** 링크의 내용을 적용했을 때 */
export const describeAppliedLink = (previous, linked) => {
  if (!hasSameSearch(previous, linked)) return '링크의 실종 조건을 적용했어요';
  const addedCount = countCandidates(linked) - countCandidates(previous);
  return addedCount > 0
    ? `링크의 ‘맞아요’ 공고 ${addedCount}마리를 추가했어요`
    : '';
};
