/** 카드의 사진 영역: 크게 보기, 사진이 없거나 가림 처리한 공고의 안내 */
import { OFFICIAL_LINKS } from '../../config.js';
import {
  button,
  element,
  externalLink,
  iconButton,
  isActivationKey,
  setChildren,
} from '../dom.js';
import { icon } from '../icons.js';
import { createNoticeFace } from '../noticeFace.js';
import { isPageZoomed } from '../pageZoom.js';
import { isFingerClick } from '../touch.js';
import { createPhotoMessage } from './photoPage.js';
import { PhotoRoll } from './photoRoll.js';
import { PhotoZoom } from './photoZoom.js';

const CLOSE_ICON_SIZE = 22;

const MISSING_PHOTO_MESSAGE = '사진을 받지 못한 공고예요.';
const COVERED_PHOTO_MESSAGE = '부상이나 질병이 보일 수 있는 사진이에요.';

export class PhotoViewer {
  #notice;

  #isCovered;

  /** 생성자의 options */
  #options;

  /** 사진이 없거나 가려 둔 동안에는 null */
  #roll = null;

  /** 크게 본 사진의 확대. 사진이 없거나 가려 둔 동안에는 null */
  #zoom = null;

  /** 크게 본 사진을 닫는 버튼 */
  #closeButton = iconButton('사진 닫기', icon('close', CLOSE_ICON_SIZE), () =>
    this.shrink(),
  );

  /**
   * @param {ProtectedNotice} notice
   * @param {object} options
   * @param {boolean} options.isCovered  사진을 흐리게 보여 줄지
   * @param {() => void} options.onReveal
   * @param {() => void} options.onEnlarge
   * @param {() => void} options.onShrink
   * @param {HTMLElement} options.phoneNumber  사진이 없을 때 안내할 보호소 전화 링크
   */
  constructor(notice, options) {
    this.#notice = notice;
    this.#options = options;
    this.#isCovered = options.isCovered;
    this.node = element('div', 'photo-viewer');
    this.node.addEventListener('click', (event) => this.#onClick(event));
    this.#render();
  }

  get isEnlarged() {
    return this.node.classList.contains('enlarged');
  }

  /** 크게 본 사진을 더 확대했는지 */
  get isZoomed() {
    return this.#zoom.isZoomed;
  }

  shrink() {
    if (this.isEnlarged) this.#toggleSize();
  }

  /** 이웃한 사진으로 넘긴다 */
  turn(direction) {
    this.#zoom.reset();
    this.#roll.turn(direction);
  }

  /** 그 방향으로 볼 사진이 남았는지 */
  canTurn(direction) {
    return this.#roll.canTurn(direction);
  }

  #render() {
    setChildren(this.node, ...this.#createContents());
  }

  #createContents() {
    if (!this.#notice.hasPhoto) return [this.#createMissingPhotoMessage()];
    if (this.#isCovered) {
      const revealButton = button('', '사진 보기', () => this.#reveal());
      const message = createPhotoMessage(COVERED_PHOTO_MESSAGE, revealButton);
      return [createNoticeFace(this.#notice), message];
    }
    return this.#createGallery();
  }

  /** 공공데이터에서 빠진 사진이 공식 사이트에는 있는 경우가 있다 */
  #createMissingPhotoMessage() {
    const officialLink = externalLink(
      '',
      '공식 사이트에서 사진 확인',
      OFFICIAL_LINKS.notice(this.#notice.id),
    );
    const { phoneNumber } = this.#options;
    return createPhotoMessage(MISSING_PHOTO_MESSAGE, officialLink, phoneNumber);
  }

  #reveal() {
    this.#isCovered = false;
    this.#options.onReveal();
    this.#render();
  }

  #createGallery() {
    this.#roll = new PhotoRoll(this.#notice, () =>
      this.node.classList.add('zoomable'),
    );
    this.#zoom = new PhotoZoom(this.node, {
      roll: this.#roll,
      isActive: () => this.isEnlarged,
    });
    this.#roll.images.forEach((image) => this.#enableKeyboard(image));
    this.#updateImageRoles();
    return [this.#roll.node, this.#closeButton, this.#roll.pageButton];
  }

  #enableKeyboard(image) {
    image.addEventListener('keydown', (event) => {
      if (!isActivationKey(event)) return;
      event.preventDefault();
      this.#toggleSize();
    });
  }

  /**
   * 카드의 사진은 크게 보고, 크게 본 사진은 마우스로 눌러 닫는다.
   * 탭은 확대하려는 것일 수 있어 닫지 않고, 화면 전체를 확대해 살펴볼 때도 그대로 둔다.
   */
  #onClick(event) {
    if (this.#roll === null || event.target.closest('button')) return;
    if (this.isEnlarged && (isFingerClick(event) || isPageZoomed())) return;
    this.#toggleSize();
  }

  #toggleSize() {
    const isEnlarged = this.node.classList.toggle('enlarged');
    this.#zoom.reset();
    this.#roll.realign();
    this.#updateImageRoles();
    if (isEnlarged) this.#options.onEnlarge();
    else this.#options.onShrink();
    const nextFocus = isEnlarged ? this.#closeButton : this.#roll.currentImage;
    nextFocus.focus({ preventScroll: true });
  }

  /** 카드의 사진은 키보드로도 크게 볼 수 있게 버튼 역할을 준다. 크게 본 사진은 닫기 버튼으로 닫는다 */
  #updateImageRoles() {
    const buttonAttributes = {
      role: 'button',
      tabindex: '0',
      'aria-label': `${this.#notice.breedLabel} 사진 크게 보기`,
    };
    this.#roll.images.forEach((image) =>
      Object.entries(buttonAttributes).forEach(([name, value]) => {
        if (this.isEnlarged) image.removeAttribute(name);
        else image.setAttribute(name, value);
      }),
    );
  }
}
