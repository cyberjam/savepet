/** 보호소에 전화하는 데 필요한 정보와 버튼 */
import { EVENTS } from '../../state/metrics.js';
import { button, element, telLink } from '../dom.js';
import { icon } from '../icons.js';

const COPY_ICON_SIZE = 20;
const FOUND_ICON_SIZE = 18;

const UNSAVED_NOTE =
  '이 브라우저에서는 창을 닫으면 기록이 지워져요. 공고번호를 복사해 두세요.';

const FOUND_MESSAGE = '다행이에요. 분실신고 취소와 실종 글 정리도 잊지 마세요.';

/** 전화 앱을 여는 링크. 사용 횟수를 집계한다 */
export const createCallLink = (
  app,
  { shelter },
  { className = '', label = '전화 걸기' } = {},
) => {
  const link = telLink(className, label, shelter.tel);
  link.addEventListener('click', () => app.metrics.track(EVENTS.CALL));
  return link;
};

/** 화면 낭독기에서는 번호만으로 용도를 알 수 없어 이름을 붙인다 */
const createNamedCallLink = (app, notice, options) => {
  const { name, tel } = notice.shelter;
  const link = createCallLink(app, notice, options);
  link.setAttribute('aria-label', `${name} ${tel} 전화 걸기`);
  return link;
};

/** 전화번호를 그대로 적은 링크 */
export const createPhoneNumber = (app, notice) =>
  createNamedCallLink(app, notice, { label: notice.shelter.tel });

/** 보호소 이름과 전화번호를 적은 줄. 어디를 눌러도 전화 앱이 열린다 */
export const createShelterCall = (app, notice) => {
  const { name, tel } = notice.shelter;
  const label = element(
    'span',
    'card-row-text',
    element('small', '', '보호 중'),
    name,
    element('strong', '', tel),
  );
  const link = createNamedCallLink(app, notice, {
    className: 'card-row shelter-call',
    label,
  });
  link.prepend(icon('home'));
  link.append(element('span', 'call-mark', icon('phone')));
  return link;
};

// ── '맞아요'로 응답한 공고의 카드 맨 위에 보여 주는 안내 ──────

/** 이름과 번호를 적고 옆에 복사 버튼을 둔 줄 */
const createNumberRow = (app, { label, value, copyLabel }) => {
  const copyButton = button('icon-button', icon('copy', COPY_ICON_SIZE), () =>
    app.copy(value.textContent, `${copyLabel}를`),
  );
  copyButton.setAttribute('aria-label', `${copyLabel} 복사`);
  return element(
    'div',
    'number-row',
    element('div', '', element('small', '', label), value),
    copyButton,
  );
};

const createStep = (title, ...contents) =>
  element('li', '', element('strong', 'step-title', title), ...contents);

const createCallStep = (app, notice) =>
  createStep(
    '전화해서 공고번호 알리기',
    createNumberRow(app, {
      label: notice.shelter.name,
      value: createPhoneNumber(app, notice),
      copyLabel: '전화번호',
    }),
    createNumberRow(app, {
      label: '공고번호',
      value: element('b', '', notice.noticeNo),
      copyLabel: '공고번호',
    }),
  );

/** 지금 할 일을 순서대로 안내한다. 기록이 남지 않는 브라우저에서만 공고번호를 복사해 두게 한다 */
export const createCallBox = (app, notice) => {
  const callBox = element(
    'div',
    'call-box',
    element(
      'ol',
      '',
      createCallStep(app, notice),
      createStep(
        '방문해서 확인하기',
        element('p', '', '신분증과 반려동물 사진을 챙기세요'),
      ),
    ),
    !app.isSaved && element('p', 'unsaved-note', UNSAVED_NOTE),
  );
  callBox.tabIndex = -1;
  return callBox;
};

/** 누르면 안내 문구로 바뀐다. 버튼이 사라지므로 포커스를 문구로 옮긴다 */
export const createFoundButton = (app) => {
  const foundButton = button('found-button', '우리 아이를 찾았어요', () => {
    app.metrics.track(EVENTS.FOUND);
    const message = element('p', 'found-message', FOUND_MESSAGE);
    message.tabIndex = -1;
    foundButton.replaceWith(message);
    message.focus({ preventScroll: true });
  });
  foundButton.append(icon('next', FOUND_ICON_SIZE));
  return foundButton;
};
