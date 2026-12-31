/** 카드의 사진 영역: 크게 보기, 사진이 없거나 가림 처리한 공고의 안내 */
import { OFFICIAL_LINKS } from '../../config.js';
import {
  button,
  element,
  externalLink,
  isActivationKey,
  setChildren,
} from '../dom.js';
import { icon } from '../icons.js';
import { createNoticeFace } from '../noticeFace.js';
import { isPageZoomed } from '../pageZoom.js';
import { createPhotoMessage } from './photoPage.js';
import { PhotoRoll } from './photoRoll.js';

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

  shrink() {
    if (this.isEnlarged) this.#toggleSize();
  }

  /** 이웃한 사진으로 넘긴다 */
  turn(direction) {
    this.#roll?.turn(direction);
  }

  /** 그 방향으로 볼 사진이 남았는지 */
  canTurn(direction) {
    return this.#roll?.canTurn(direction) ?? false;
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
    this.#roll.images.forEach((image) => this.#makeZoomable(image));
    this.#labelImages();
    return [
      this.#roll.node,
      element('span', 'close-mark', icon('close', CLOSE_ICON_SIZE)),
      this.#roll.pageButton,
    ];
  }

  /** 키보드로도 크게 볼 수 있게 사진에 버튼 역할을 준다 */
  #makeZoomable(image) {
    image.setAttribute('role', 'button');
    image.setAttribute('tabindex', '0');
    image.addEventListener('keydown', (event) => {
      if (!isActivationKey(event)) return;
      event.preventDefault();
      this.#toggleSize();
    });
  }

  /** 두 손가락으로 확대한 동안 사진에 닿은 손가락은 무시한다. 닫기 표시는 눌러서 닫을 수 있다 */
  #onClick({ target }) {
    if (this.#roll === null || target.closest('button')) return;
    const isCloseMark = target.closest('.close-mark') !== null;
    if (isCloseMark || !isPageZoomed()) this.#toggleSize();
  }

  #toggleSize() {
    this.node.classList.toggle('enlarged');
    this.#roll.realign();
    this.#labelImages();
    if (this.isEnlarged) this.#options.onEnlarge();
    else this.#options.onShrink();
  }

  #labelImages() {
    const label = this.isEnlarged
      ? '사진 닫기'
      : `${this.#notice.breedLabel} 사진 크게 보기`;
    this.#roll.images.forEach((image) =>
      image.setAttribute('aria-label', label),
    );
  }
}
