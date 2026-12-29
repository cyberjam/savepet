/** 응답한 공고를 다시 볼 때 쓰는 문구 */
import { VERDICT } from '../domain/verdict.js';

export const ANSWERED_TEXT = {
  [VERDICT.CANDIDATE]: {
    reviewTitle: '우리 아이 같아요',
    vanishedTitle: '지도에서 빠진 ‘같아요’ 공고',
    protectedLabel: '보호 중인 ‘같아요’ 공고',
  },
  [VERDICT.HELD]: {
    reviewTitle: '저장한 공고',
    vanishedTitle: '지도에서 빠진 저장 공고',
    protectedLabel: '보호 중인 저장 공고',
  },
  [VERDICT.REJECTED]: { reviewTitle: '제외한 공고' },
};
