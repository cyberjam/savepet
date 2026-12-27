import { EVENTS } from '../state/metrics.js';
import { composeShareMessage } from './sheet/noticeText.js';

/** 공유 기능이 없는 브라우저에서는 같은 글을 복사한다 */
export const shareMessage = async (app, text) => {
  try {
    await navigator.share({ text });
  } catch (error) {
    const isCancelled = error.name === 'AbortError';
    if (!isCancelled) await app.copy(text, '대화창에 붙여 넣을 메시지를');
  }
};

/** 미리보기에 그 동물의 사진이 나오는 페이지. 빌드할 때 만든다(pipeline/share_pages.py) */
const noticePageOf = ({ id }) =>
  new URL(`notice/${id}.html`, window.location.href).href;

/** 보내는 사용자의 실종 위치는 담지 않는다 */
export const composeNoticeMessage = (notice) =>
  composeShareMessage(notice, noticePageOf(notice));

export const shareNotice = (app, notice) => {
  app.metrics.track(EVENTS.SHARE_NOTICE);
  return shareMessage(app, composeNoticeMessage(notice));
};
