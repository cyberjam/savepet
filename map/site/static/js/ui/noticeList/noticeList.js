import { formatNumber } from '../../domain/korean.js';
import { button, element, setChildren } from '../dom.js';
import { icon } from '../icons.js';
import { isPageZoomed } from '../pageZoom.js';
import { listenToPullDown } from '../sheet/pullDown.js';
import { AnsweredList } from './answeredList.js';
import { blockCoveredMap } from './coveredMap.js';
import { FeatureRow } from './featureRow.js';
import { LIST } from './listKind.js';
import { NoticeTile } from './noticeTile.js';
import { PhotoGrid } from './photoGrid.js';
import { SearchedList } from './searchedList.js';

const CONTENT = {
  [LIST.SEARCHED]: SearchedList,
  [LIST.ANSWERED]: AnsweredList,
};

const createIconButton = (label, iconName, onClick) => {
  const node = button('icon-button', icon(iconName, 22), onClick);
  node.setAttribute('aria-label', label);
  return node;
};

const hasContent = ({ heading, notices }) =>
  heading !== null || notices.length > 0;

/**
 * 실종 조건에 맞거나 응답한 공고를 사진으로 훑어보는 목록. 사진을 누르면 그 위에 카드가 열리고, 닫으면 보던 자리로 돌아온다.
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

  #featureRow;

  #empty = element('p', 'list-empty');

  /** LIST 의 값 */
  #kind = LIST.SEARCHED;

  /** 보여 주고 있는 SearchedList 나 AnsweredList. 아직 만들지 않았으면 null */
  #content = null;

  /** 마지막으로 그렸을 때의 실종 조건 */
  #searchKey;

  /** 만든 사진(NoticeTile). 순번은 #content.notices 와 같다 */
  #tiles = [];

  /** 뒤로 가기로 닫는 화면의 등록을 취소하는 함수. 열려 있지 않으면 null */
  #releaseBack = null;

  #returnFocusTo = null;

  #cancelPull;

  constructor(app) {
    this.#app = app;
    this.#header = this.#createHeader();
    this.#featureRow = new FeatureRow(app);
    this.#scroller.append(this.#header, this.#featureRow.node, this.#empty);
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

  /** 그 종류의 목록이 열려 있는지 */
  isShowing(kind) {
    return this.isOpen && this.#kind === kind;
  }

  /** @param {string} kind  LIST 의 값. 다른 목록이 열려 있으면 바꾼다 */
  open(kind) {
    if (this.isShowing(kind)) return;
    const { activeElement } = document;
    if (!this.#node.contains(activeElement)) {
      this.#returnFocusTo = activeElement;
    }
    const isSwitched = this.isOpen;
    if (!isSwitched) this.#show();
    this.#setKind(kind);
    this.render();
    this.#app.doubleTapGuard.start();
    this.focus();
    if (!isSwitched && this.#isBesideMap) this.#app.mapView.refitUnmoved();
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

  /** 보여 줄 공고가 달라졌으면 사진을 다시 만들고, 아니면 응답과 신규 표시만 바꾼다 */
  render() {
    if (!this.isOpen) return;
    this.#followSearch();
    if (!this.#content || this.#content.isOutdated) this.#rebuild();
    else this.#tiles.forEach((tile) => tile.render());
    this.#renderHeader();
  }

  /**
   * 카드를 넘기는 동안 그 공고의 사진이 보이게 해, 카드를 닫으면 이어서 볼 수 있게 한다.
   * @returns {HTMLElement|null}  그 공고의 사진. 목록에 없으면 null
   */
  reveal(notice) {
    if (!this.isOpen) return null;
    const index = this.#content.notices.indexOf(notice);
    if (index < 0) return null;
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

  #show() {
    this.#releaseBack = this.#app.backButton.open(() => this.close());
    this.#root.classList.add('list-open');
    this.#node.hidden = false;
    this.#searchKey = this.#app.finder.searchKey;
  }

  #setKind(kind) {
    this.#kind = kind;
    this.#root.dataset.list = kind;
    this.#content = null;
  }

  /** 응답한 공고를 보다가 실종 조건을 바꾸면, 그 조건에 맞는 공고를 보여 준다 */
  #followSearch() {
    const { searchKey } = this.#app.finder;
    const isChanged = searchKey !== this.#searchKey;
    this.#searchKey = searchKey;
    if (isChanged) this.#setKind(LIST.SEARCHED);
  }

  /** 응답을 바꿔 묶음만 달라졌으면 보던 자리를 유지한다 */
  #rebuild() {
    const isSameList = this.#content !== null;
    this.#content = new CONTENT[this.#kind](this.#app);
    this.#moveFocusFromTiles();
    this.#tiles = [];
    this.#grid.show(this.#content.sections, isSameList);
    this.#empty.hidden = this.#content.sections.some(hasContent);
    this.#empty.textContent = this.#content.emptyText;
  }

  /** 보던 사진이 없어지므로 초점과, 카드를 닫으면 초점이 돌아올 곳을 제목으로 옮긴다 */
  #moveFocusFromTiles() {
    if (this.#grid.hasFocus) this.focus();
    if (this.#app.sheet.isOpen) this.#app.sheet.returnFocusTo(this.#heading);
  }

  #createTile(notice, index) {
    const { showsVerdict } = this.#content;
    const tile = new NoticeTile(this.#app, notice, {
      showsVerdict,
      onSelect: () => this.#content.open(index),
    });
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
    const { title, count, note, hasFeatures } = this.#content;
    setChildren(
      this.#heading,
      title,
      ...(count === null ? [] : [' ', element('b', '', formatNumber(count))]),
    );
    setChildren(this.#note, element('span', '', note.text), note.action);
    this.#featureRow.node.hidden = !hasFeatures;
    if (hasFeatures) this.#featureRow.render();
  }

  /** 위에 카드나 대화상자가 떠 있으면 그것부터 닫는다. 그래서 Sheet 보다 먼저 만들어야 한다 */
  #onKeyDown({ key }) {
    const isCovered =
      this.#app.sheet.isOpen || document.querySelector('dialog[open]') !== null;
    if (key === 'Escape' && !isCovered) this.close();
  }
}
