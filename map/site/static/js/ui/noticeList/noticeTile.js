/** 사진 목록의 사진 한 장. 누르면 카드를 연다 */
import { button, element } from '../dom.js';
import { icon } from '../icons.js';
import { describeMark, describeTile } from './listText.js';

const createPhoto = (url) => {
  const photo = element('img');
  photo.alt = '';
  photo.loading = 'lazy';
  photo.decoding = 'async';
  // 받지 못했으면 뒤에 있는 발바닥 아이콘을 보여 준다
  photo.addEventListener('error', () => photo.remove());
  photo.src = url;
  return photo;
};

export class NoticeTile {
  #app;

  #notice;

  #spokenName;

  #showsVerdict;

  #mark = element('b', 'tile-mark');

  /**
   * @param {object} options
   * @param {boolean} options.showsVerdict  응답을 표시할지
   * @param {() => void} options.onSelect
   */
  constructor(app, notice, { showsVerdict, onSelect }) {
    const { place, day, spokenName } = describeTile(notice, app);
    this.#app = app;
    this.#notice = notice;
    this.#spokenName = spokenName;
    this.#showsVerdict = showsVerdict;
    this.node = button('tile', icon('paw'), onSelect);
    this.node.append(
      ...(notice.isPhotoHidden ? [] : [createPhoto(notice.photoList[0].url)]),
      element('span', 'tile-text', place, element('span', '', ` · ${day}`)),
      this.#mark,
    );
    this.render();
  }

  /** 응답하거나 확인한 뒤 달라진 표시를 다시 적는다 */
  render() {
    const { label, kind } = describeMark(
      this.#notice,
      this.#app.finder,
      this.#showsVerdict,
    );
    this.#mark.textContent = label;
    this.node.className = `tile ${kind}`.trim();
    this.node.setAttribute(
      'aria-label',
      [this.#spokenName, label].filter(Boolean).join(', '),
    );
  }
}
