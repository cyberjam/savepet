/** 사진 목록의 사진 한 장. 누르면 카드를 연다 */
import { button, element, setChildren } from '../dom.js';
import { drawOnChange } from '../drawOnChange.js';
import { icon } from '../icons.js';
import { describeMark, describePhotoGap, describeTile } from './listText.js';

const createImage = (url) => {
  const photo = element('img');
  photo.alt = '';
  photo.loading = 'lazy';
  photo.decoding = 'async';
  // 받지 못했으면 뒤에 있는 발바닥 아이콘을 보여 준다
  photo.addEventListener('error', () => photo.remove());
  photo.src = url;
  return photo;
};

/** 가림 처리한 공고는 흐린 사진을 보여 준다 */
const createPhoto = ({ hasPhoto, faceUrl, photoList }, isCovered) =>
  hasPhoto && createImage(isCovered ? faceUrl : photoList[0].url);

export class NoticeTile {
  #app;

  #notice;

  #spokenName;

  #showsVerdict;

  #photo = element('span', 'tile-photo');

  /** 흐린 사진이거나 사진이 없는 이유 */
  #photoGap = element('small');

  #mark = element('b', 'tile-mark');

  #drawPhoto = drawOnChange((isCovered) => {
    const photo = createPhoto(this.#notice, isCovered);
    const gap = describePhotoGap(this.#notice, isCovered);
    setChildren(this.#photo, icon('paw'), photo);
    setChildren(this.#photoGap, isCovered && icon('hidden', 14), gap);
  });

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
    this.node = button('tile', this.#photo, onSelect);
    this.node.append(
      element(
        'span',
        'tile-text',
        this.#photoGap,
        place,
        element('span', '', ` · ${day}`),
      ),
      this.#mark,
    );
    this.render();
  }

  /** 응답하거나 확인한 뒤 달라진 표시를 다시 적고, 가렸던 사진을 보기로 했으면 보여 준다 */
  render() {
    const isCovered = this.#app.isPhotoCovered(this.#notice);
    this.#drawPhoto(isCovered);
    const { label, kind } = describeMark(
      this.#notice,
      this.#app.finder,
      this.#showsVerdict,
    );
    this.#mark.textContent = label;
    this.node.className = `tile ${kind}`.trim();
    const names = [this.#spokenName, this.#photoGap.textContent, label];
    this.node.setAttribute('aria-label', names.filter(Boolean).join(', '));
  }
}
