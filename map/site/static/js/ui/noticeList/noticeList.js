import { formatNumber } from '../../domain/korean.js';
import { button, element, setChildren } from '../dom.js';
import { icon } from '../icons.js';
import { isPageZoomed } from '../pageZoom.js';
import { summarizeNearby } from '../panel/statusText.js';
import { listenToPullDown } from '../sheet/pullDown.js';
import { blockCoveredMap } from './coveredMap.js';
import {
  describeList,
  describeOrder,
  describeRemaining,
  describeReview,
} from './listText.js';
import { NoticeTile } from './noticeTile.js';
import { PhotoGrid } from './photoGrid.js';

const createIconButton = (label, iconName, onClick) => {
  const node = button('icon-button', icon(iconName, 22), onClick);
  node.setAttribute('aria-label', label);
  return node;
};

/**
 * 조건에 맞는 공고를 사진으로 훑어보는 목록. 사진을 누르면 그 위에 카드가 열리고, 닫으면 보던 자리로 돌아온다.
 * 휴대폰에서는 지도를 덮고, 넓은 화면에서는 카드처럼 오른쪽에 뜬다(noticeList.css).
 */
export class NoticeList {
  #app;

  #root = document.getElementById('app');

  #node = document.getElementById('notice-list');

  #scroller = element('div', 'list-scroller');

  #heading = element('h2');

  #note = element('p', 'list-note');

  #header;

  #grid;

  #empty = element('p', 'list-empty', '조건에 맞는 공고가 없어요');

  #notices = [];

  /** 만든 사진(NoticeTile). 순번은 #notices 와 같다 */
  #tiles = [];

  /** 목록을 만들 때 맨 앞에 모아 둔 신규 공고의 수 */
  #newCount = 0;

  /** 목록을 만들 때의 실종 조건. 그대로면 응답해도 순서를 바꾸지 않는다 */
  #searchKey = null;

  /** 뒤로 가기로 닫는 화면의 등록을 취소하는 함수. 열려 있지 않으면 null */
  #releaseBack = null;

  #returnFocusTo = null;

  #cancelPull;

  constructor(app) {
    this.#app = app;
    this.#header = this.#createHeader();
    this.#scroller.append(this.#header, this.#empty);
    this.#grid = new PhotoGrid(this.#scroller, (notice, index) =>
      this.#createTile(notice, index),
    );
    this.#node.append(this.#scroller);
    this.#cancelPull = listenToPullDown(this.#node, {
      findSurface: () => this.#findPullSurface(),
      onClose: () => this.close(),
    });
    blockCoveredMap(this.#node, this.#root);
    window.addEventListener('keydown', (event) => this.#onKeyDown(event));
  }

  get isOpen() {
    return !this.#node.hidden;
  }

  open() {
    if (this.isOpen) return;
    this.#releaseBack = this.#app.backButton.open(() => this.close());
    this.#returnFocusTo = document.activeElement;
    this.#root.classList.add('list-open');
    this.#node.hidden = false;
    this.#searchKey = null;
    this.render();
    this.#app.doubleTapGuard.start();
    this.focus();
    if (this.#isBesideMap) this.#app.mapView.refitUnmoved();
  }

  close() {
    if (!this.isOpen) return;
    const wasBesideMap = this.#isBesideMap;
    this.#cancelPull();
    this.#releaseBack();
    this.#node.hidden = true;
    this.#root.classList.remove('list-open');
    this.#app.doubleTapGuard.start();
    this.#returnFocusTo?.focus({ preventScroll: true });
    if (wasBesideMap) this.#app.mapView.refitUnmoved();
  }

  /** 화면 낭독기가 제목부터 읽게 한다 */
  focus() {
    this.#heading.focus({ preventScroll: true });
  }

  /** 실종 조건이 바뀌었으면 처음부터 다시 보여 주고, 아니면 응답과 신규 표시만 바꾼다 */
  render() {
    if (!this.isOpen) return;
    const { searchKey } = this.#app.finder;
    if (searchKey === this.#searchKey) {
      this.#tiles.forEach((tile) => tile.render());
    } else {
      this.#searchKey = searchKey;
      this.#rebuild();
    }
    this.#renderHeader();
  }

  /**
   * 카드를 넘기는 동안 그 공고의 사진이 보이게 해, 카드를 닫으면 이어서 볼 수 있게 한다.
   * @returns {HTMLElement|null}  그 공고의 사진. 목록에 없으면 null
   */
  reveal(notice) {
    const index = this.#notices.indexOf(notice);
    if (!this.isOpen || index < 0) return null;
    const tile = this.#grid.tileAt(index);
    if (!this.#isInView(tile)) tile.scrollIntoView({ block: 'center' });
    return tile;
  }

  /** 지도를 모두 덮지 않고 오른쪽에 떠 있는지 */
  get #isBesideMap() {
    return this.#node.offsetWidth < this.#root.offsetWidth;
  }

  /** 맨 위까지 올렸을 때만 쓸어내려 닫는다. 화면을 확대했으면 손가락으로 화면을 옮긴다 */
  #findPullSurface() {
    const isScrolled = this.#scroller.scrollTop > 0;
    return isScrolled || isPageZoomed() ? null : this.#node;
  }

  #rebuild() {
    const { finder } = this.#app;
    this.#notices = finder.browsable();
    this.#newCount = this.#notices.filter((it) => finder.isNew(it)).length;
    // 보던 사진이 없어지므로 초점을 제목으로 옮긴다
    if (this.#scroller.contains(document.activeElement)) this.focus();
    this.#tiles = [];
    this.#grid.show(this.#notices);
    this.#empty.hidden = this.#notices.length > 0;
  }

  #createTile(notice, index) {
    const tile = new NoticeTile(this.#app, notice, () =>
      this.#app.openListed(this.#notices, {
        startIndex: index,
        newCount: this.#newCount,
      }),
    );
    this.#tiles.push(tile);
    return tile.node;
  }

  /** 머리글이나 하단 바에 가리지 않고 모두 보이는지 */
  #isInView(tile) {
    const { top, bottom } = tile.getBoundingClientRect();
    const dock = document.getElementById('dock').getBoundingClientRect();
    const list = this.#node.getBoundingClientRect();
    const isDockOver = dock.height > 0 && dock.right > list.left;
    const end = isDockOver ? dock.top : list.bottom;
    return top >= this.#header.getBoundingClientRect().bottom && bottom <= end;
  }

  // ── 머리글 ─────────────────────────────────────────────

  #createHeader() {
    this.#heading.tabIndex = -1;
    const titleLine = element(
      'div',
      'list-title',
      this.#heading,
      element(
        'div',
        'list-size',
        createIconButton('사진 작게', 'minus', () =>
          this.#grid.changeColumns(1),
        ),
        createIconButton('사진 크게', 'plus', () =>
          this.#grid.changeColumns(-1),
        ),
      ),
      createIconButton('목록 닫기', 'close', () => this.close()),
    );
    return element('header', 'list-header', titleLine, this.#note);
  }

  #renderHeader() {
    const { state } = this.#app;
    setChildren(
      this.#heading,
      describeList(state),
      ' ',
      element('b', '', formatNumber(this.#notices.length)),
    );
    const { text, action } = state.place
      ? this.#describeNext()
      : {
          text: '위치를 지정하면 거리순',
          action: button('', '위치 지정', () => this.#app.searchBox.focus()),
        };
    setChildren(
      this.#note,
      element('span', '', `${describeOrder(state)} · ${text}`),
      action,
    );
  }

  /** 남은 공고 수와, 이어서 할 일의 버튼 */
  #describeNext() {
    const nearby = summarizeNearby(this.#app);
    const text = describeRemaining(nearby.unansweredCount);
    const action =
      nearby.unansweredCount > 0
        ? button('', describeReview(nearby), () => this.#app.openNearby())
        : button('', '보호소 연락처', () => this.#app.openGuide());
    return { text, action };
  }

  /** 위에 카드나 대화상자가 떠 있으면 그것부터 닫는다. 그래서 Sheet 보다 먼저 만들어야 한다 */
  #onKeyDown({ key }) {
    const isCovered =
      this.#app.sheet.isOpen || document.querySelector('dialog[open]') !== null;
    if (key === 'Escape' && !isCovered) this.close();
  }
}
