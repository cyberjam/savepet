/** 공고 카드의 내용: 제목, 사진, 공고 정보, 응답 버튼 */
import { OFFICIAL_LINKS } from '../../config.js';
import { formatMonthDay } from '../../domain/dates.js';
import { shortenRegion } from '../../domain/korean.js';
import { DEADLINE_LEVEL } from '../../domain/protectedNotice.js';
import { VERDICT } from '../../domain/verdict.js';
import { button, element, externalLink } from '../dom.js';
import { icon } from '../icons.js';
import { shareNotice } from '../shareMessage.js';
import { createCallBox, createCallLink, createShelterCall } from './callBox.js';
import {
  afterPeriodNote,
  describeDaysLeft,
  describeDistance,
  describeFoundDay,
  describeNeutered,
  describePeriod,
  describeRemark,
  foundDayNote,
  pinAccuracyNote,
  reasonToCall,
  titlePlace,
} from './noticeText.js';
import { createTraits } from './noticeTraits.js';

const isCandidate = ({ finder }, notice) =>
  finder.verdictOf(notice) === VERDICT.CANDIDATE;

const isRejected = ({ finder }, notice) =>
  finder.verdictOf(notice) === VERDICT.REJECTED;

// ── 제목 ───────────────────────────────────────────────────

/** 끝의 공백은 스크린 리더가 뒤에 오는 순번과 붙여 읽지 않게 한다 */
const NEW_LABEL = '신규 ';

/** '거리순 4 / 50'. 신규 공고는 '신규' 표시 뒤에 신규끼리 센 '1 / 3'을 적는다. 핀 하나만 열었으면 '' */
const describePosition = ({ title, index, total, newCount, isShowingNew }) =>
  isShowingNew
    ? `${index + 1} / ${newCount}`
    : [title, total > 1 && `${index + 1} / ${total}`].filter(Boolean).join(' ');

/** 카드가 바뀌면 화면 낭독기가 제목부터 읽으므로, 어떤 동물인지 알 수 있게 외형도 넣는다 */
const createTitle = (app, session) => {
  const { current: notice, isShowingNew } = session;
  const isNew = isShowingNew || app.finder.isNew(notice);
  const position = describePosition(session);
  const hasRegion = !position || session.isShared;
  const context = [
    position,
    hasRegion && shortenRegion(notice.district),
    describeDistance(notice, app),
  ].filter(Boolean);
  const foundDay = describeFoundDay(notice, app.state);
  return [
    element(
      'small',
      '',
      isNew && element('span', 'new-badge', NEW_LABEL),
      context.join(' · '),
    ),
    element('span', 'visually-hidden', `${notice.summary} · `),
    `${foundDay} · ${titlePlace(notice)}`,
  ];
};

// ── 본문 ───────────────────────────────────────────────────

/** 종료된 공고는 전체의 절반이 넘어, 빨간색은 종료가 임박한 공고에만 쓴다 */
const isEndingSoon = (notice) =>
  notice.deadline().level === DEADLINE_LEVEL.URGENT;

const createDeadlineLabel = (notice) => {
  const className = isEndingSoon(notice) ? 'deadline urgent' : 'deadline';
  return element('span', className, describeDaysLeft(notice));
};

const createCallNote = (notice, reason) => {
  const isUrgent = isEndingSoon(notice) || notice.isAdoptionPending;
  return element('p', isUrgent ? 'call-note urgent' : 'call-note', reason);
};

/** 외형, 특이사항처럼 본인 반려동물인지 바로 구분되는 내용 */
const createProfile = ({ state, catalog }, notice) => {
  const callReason = reasonToCall(notice, catalog.meta.lastDay);
  const remark = describeRemark(notice);
  const foundNote = foundDayNote(notice, state);
  return element(
    'div',
    'profile',
    element(
      'div',
      'profile-title',
      element('h3', '', notice.breedLabel),
      createDeadlineLabel(notice),
    ),
    callReason && createCallNote(notice, callReason),
    createTraits(notice),
    remark && element('p', 'remark', remark),
    foundNote && element('p', 'note', foundNote),
  );
};

/** 제목에 다 적지 못했거나 실제 발견 장소와 다를 때만 표시한다 */
const createFoundPlace = (notice) => {
  const { foundPlace, isHandedOver } = notice;
  const isInTitle = !foundPlace || titlePlace(notice) === foundPlace;
  if (isInTitle && !isHandedOver) return null;
  return element(
    'p',
    'card-row',
    icon('pin'),
    element(
      'span',
      'card-row-text',
      element('small', '', isHandedOver ? '인계 장소' : '발견 장소'),
      foundPlace,
      isHandedOver && element('small', '', pinAccuracyNote(notice)),
    ),
  );
};

const listFacts = (notice) => [
  { label: '보호소 주소', value: notice.shelter.address },
  { label: '발견일', value: formatMonthDay(notice.foundDay) },
  {
    label: '지도 위치',
    value: notice.isHandedOver ? '' : pinAccuracyNote(notice),
  },
  {
    label: '공고 기간',
    value: describePeriod(notice),
    note: afterPeriodNote(notice),
  },
  { label: '중성화', value: describeNeutered(notice) },
  { label: '공고번호', value: notice.noticeNo },
];

const createFact = ({ label, value, note }) =>
  element(
    'div',
    '',
    element('dt', '', label),
    element('dd', '', value, note && element('small', '', note)),
  );

/** 본인 반려동물로 보일 때 확인할 내용. 누르면 펼친다 */
const createDetails = (notice) => {
  const facts = listFacts(notice).filter(({ value }) => value);
  return element(
    'details',
    'more-facts',
    element('summary', '', '주소·공고번호 등 더보기', icon('down', 18)),
    element('dl', 'facts', ...facts.map(createFact)),
    externalLink(
      'secondary-button',
      '현재 상태 확인 (공식 사이트)',
      OFFICIAL_LINKS.notice(notice.id),
    ),
  );
};

const createBody = (app, session, photo) => {
  const { current: notice } = session;
  return element(
    'div',
    'sheet-body',
    isCandidate(app, notice) && createCallBox(app, notice),
    photo,
    createProfile(app, notice),
    element(
      'div',
      'card-rows',
      createFoundPlace(notice),
      createShelterCall(app, notice),
    ),
    createDetails(notice),
  );
};

// ── 응답 버튼 ──────────────────────────────────────────────

/**
 * 우리 아이 후보로 표시한 공고에서는 '저장'과 '우리 아이 같아요'가 '다음 공고'와 '전화 걸기'로 바뀐다.
 * 같은 자리를 이어서 누르다가 후보 표시가 바뀌지 않게, 목록의 마지막에서는 '저장' 대신 '마치기'를 둔다.
 * 응답을 바꾸는 카드에서는 '저장'이 '우리 아이 같아요'를 해제하므로 '저장으로 변경'이라고 적는다.
 */
const createAnswerButtons = (app, session, { onAnswer, onNext }) => {
  const { current: notice, upcoming } = session;
  const isCalling = isCandidate(app, notice);
  const canGoOn = isCalling && session.total > 1 && !session.canChangeAnswer;
  return [
    button('answer-no', '우리 아이 아니에요', () => onAnswer(VERDICT.REJECTED)),
    canGoOn
      ? button('answer-hold', upcoming ? '다음 공고' : '마치기', onNext)
      : button('answer-hold', isCalling ? '저장으로 변경' : '저장', () =>
          onAnswer(VERDICT.HELD),
        ),
    isCalling
      ? createCallLink(app, notice, { className: 'answer-yes' })
      : button('answer-yes', '우리 아이 같아요', () =>
          onAnswer(VERDICT.CANDIDATE),
        ),
  ];
};

/** 제외한 공고를 다시 볼 때. 한 마리만 남았으면 '모두 복원'이 필요 없다 */
const createRestoreButtons = (app, { onRestore }) => [
  app.finder.answeredWith(VERDICT.REJECTED).length > 1 &&
    button('answer-hold', '모두 복원', () => app.restoreRejected()),
  button('answer-yes', '제외 취소', onRestore),
];

/** 공유받은 사용자는 주인일 수도, 전해 줄 지인일 수도 있어 응답 대신 다음 행동을 고르게 한다 */
const createSharedButtons = (app, { current: notice }) => [
  button('answer-no', '이 근처에서 잃어버렸어요', () =>
    app.searchAround(notice),
  ),
  button('answer-hold', '공유하기', () => shareNotice(app, notice)),
  createCallLink(app, notice, {
    className: 'answer-yes',
    label: '보호소에 전화',
  }),
];

const createButtons = (app, session, handlers) => {
  if (session.isShared) return createSharedButtons(app, session);
  return isRejected(app, session.current)
    ? createRestoreButtons(app, handlers)
    : createAnswerButtons(app, session, handlers);
};

const createFooter = (app, session, handlers) =>
  element('div', 'sheet-footer', ...createButtons(app, session, handlers));

/**
 * 확인 중인 공고의 카드 내용. 머리글과 배치는 Sheet 가 맡는다.
 * @param {App} app
 * @param {ReviewSession} session
 * @param {object} options
 * @param {HTMLElement} options.photo
 * @param {(verdict: string) => void} options.onAnswer
 * @param {() => void} options.onNext  응답을 바꾸지 않고 다음 공고로
 * @param {() => void} options.onRestore  제외를 취소한다
 * @returns {{ title: Array<Node|string>, body: HTMLElement, footer: HTMLElement }}
 */
export const createNoticeCard = (app, session, { photo, ...handlers }) => ({
  title: createTitle(app, session),
  body: createBody(app, session, photo),
  footer: createFooter(app, session, handlers),
});
