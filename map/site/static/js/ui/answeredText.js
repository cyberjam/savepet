/** 응답한 공고를 다시 볼 때 쓰는 문구 */
import { VERDICT } from '../domain/verdict.js';

export const ANSWERED_TEXT = {
  [VERDICT.CANDIDATE]: {
    reviewTitle: '우리 아이 후보',
    vanishedTitle: '지도에서 빠진 우리 아이 후보',
    protectedLabel: '보호 중인 후보',
    removedMessage: '우리 아이 후보에서 지웠어요',
  },
  [VERDICT.HELD]: {
    reviewTitle: '보류 목록',
    vanishedTitle: '지도에서 빠진 보류 공고',
    protectedLabel: '보호 중인 보류 공고',
    removedMessage: '보류 목록에서 지웠어요',
  },
  [VERDICT.REJECTED]: { reviewTitle: '제외 목록' },
};
