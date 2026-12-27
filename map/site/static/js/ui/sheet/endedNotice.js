/** 공유받은 공고가 지도에서 이미 내려갔을 때의 안내 */
import { OFFICIAL_LINKS } from '../../config.js';
import { EVENTS } from '../../state/metrics.js';
import { button, element, externalLink, setChildren } from '../dom.js';
import { createPhoneLine } from './guideContacts.js';
import {
  describeNotice,
  describeSharedStatus,
  LOADING_TEXT,
} from './vanishedNoticeText.js';

const createDetails = (app, notice) => [
  element('b', '', notice.breedLabel),
  element('small', '', describeNotice(notice)),
  element('small', '', notice.shelter.name),
  createPhoneLine(app, notice.shelter, EVENTS.CALL),
];

/** 보호 종료 공고를 받으면 처리 결과와 보호소 연락처로 바꾼다 */
const showOutcome = async (app, noticeId, node) => {
  const { closedNotices } = await app.catalog.loadMore().catch(() => ({}));
  const closedNotice = closedNotices?.find(({ id }) => id === noticeId);
  const isLoadFailed = closedNotices === undefined;
  setChildren(
    node,
    element('p', '', describeSharedStatus({ closedNotice, isLoadFailed })),
    ...(closedNotice ? createDetails(app, closedNotice) : []),
  );
};

/** @returns {{ title: string, body: HTMLElement }} */
export const createEndedNotice = (app, noticeId) => {
  const outcome = element('li', '', element('p', '', LOADING_TEXT));
  showOutcome(app, noticeId, outcome);
  const body = element(
    'div',
    'sheet-body guide',
    element('ul', 'detail-list', outcome),
    externalLink(
      'secondary-button',
      '공식 사이트에서 보기',
      OFFICIAL_LINKS.notice(noticeId),
    ),
    button('primary-button', '보호 중인 다른 공고 보기', () =>
      app.closeSheet(),
    ),
  );
  return { title: '공유받은 공고가 지도에서 내려갔어요', body };
};
