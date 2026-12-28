import { element, prefersReducedMotion } from '../dom.js';
import { listenToPinch, listenToWheelPinch } from './listenToPinch.js';
import {
  afterPinch,
  clampColumns,
  DEFAULT_COLUMNS,
  whilePinching,
} from './pinchedColumns.js';

/** 전국의 공고는 수천 건이라, 끝에 가까워질 때마다 이만큼 이어서 만든다 */
const CHUNK_SIZE = 60;
/** 끝에서 이만큼 남았을 때 이어 만들어 빈 자리가 보이지 않게 한다 */
const PRELOAD_MARGIN = '1200px';

const SETTLE_MS = 200;

/** 바둑판으로 붙여 놓은 사진. 두 손가락으로 열 수를 바꾼다 */
export class PhotoGrid {
  #scroller;

  #createTile;

  #notices = [];

  #node = element('div', 'photo-grid');

  /** 여기까지 스크롤하면 사진을 이어서 만든다 */
  #end = element('div');

  #endObserver;

  #columns = DEFAULT_COLUMNS;

  /** 두 손가락을 대고 있는 동안의 시작 열 수, 벌어진 비율, 손가락 아래의 사진 */
  #pinch = null;

  /**
   * @param {HTMLElement} scroller  이 안에서 스크롤한다
   * @param {(notice: ProtectedNotice, index: number) => HTMLElement} createTile
   */
  constructor(scroller, createTile) {
    this.#scroller = scroller;
    this.#createTile = createTile;
    scroller.append(this.#node, this.#end);
    this.#endObserver = new IntersectionObserver(
      ([{ isIntersecting }]) => isIntersecting && this.#addChunk(),
      { root: scroller, rootMargin: PRELOAD_MARGIN },
    );
    this.#connectPinch();
    this.#setColumns(DEFAULT_COLUMNS);
  }

  /** 처음부터 다시 보여 준다 */
  show(notices) {
    this.#notices = notices;
    this.#node.replaceChildren();
    this.#scroller.scrollTop = 0;
    this.#addChunk();
  }

  /** 뒤쪽이라 아직 만들지 않았으면 거기까지 만든다 */
  tileAt(index) {
    while (this.#node.childElementCount <= index) this.#addChunk();
    return this.#node.children[index];
  }

  /** @param {number} change  늘릴 열 수. 음수면 줄여서 사진이 커진다 */
  changeColumns(change) {
    const { left, top, width, height } = this.#scroller.getBoundingClientRect();
    this.#step(change, { x: left + width / 2, y: top + height / 2 });
  }

  #addChunk() {
    const start = this.#node.childElementCount;
    const added = this.#notices.slice(start, start + CHUNK_SIZE);
    const tiles = added.map((notice, offset) =>
      this.#createTile(notice, start + offset),
    );
    this.#node.append(...tiles);
    this.#watchEnd();
  }

  /** 이어 만든 뒤에도 끝이 보이면 다시 알리도록 새로 지켜본다 */
  #watchEnd() {
    this.#endObserver.unobserve(this.#end);
    const hasMore = this.#node.childElementCount < this.#notices.length;
    if (hasMore) this.#endObserver.observe(this.#end);
  }

  // ── 열 수 ──────────────────────────────────────────────

  #connectPinch() {
    listenToPinch(this.#scroller, {
      onStart: (center) => this.#startPinch(center),
      onMove: (ratio) => this.#followPinch(ratio),
      onEnd: () => this.#endPinch(),
    });
    listenToWheelPinch(this.#scroller, (change, center) =>
      this.#step(change, center),
    );
  }

  #startPinch(center) {
    this.#node.getAnimations().forEach((animation) => animation.cancel());
    const anchor = this.#findAnchor(center);
    this.#pinch = { startColumns: this.#columns, ratio: 1, anchor };
  }

  #followPinch(ratio) {
    this.#pinch.ratio = ratio;
    const { startColumns, anchor } = this.#pinch;
    const { columns, scale } = whilePinching(startColumns, ratio);
    this.#layOut(columns, anchor);
    this.#node.style.transform = `scale(${scale})`;
  }

  #endPinch() {
    const { startColumns, ratio, anchor } = this.#pinch;
    this.#pinch = null;
    const { columns, scale } = afterPinch(startColumns, ratio);
    this.#layOut(columns, anchor);
    this.#settleFrom(scale);
  }

  #step(change, center) {
    const previous = this.#columns;
    const columns = clampColumns(previous + change);
    if (columns === previous) return;
    this.#layOut(columns, this.#findAnchor(center));
    this.#settleFrom(columns / previous);
  }

  /** 배율을 1 로 되돌리며 새 열에 맞춘다 */
  #settleFrom(scale) {
    this.#node.style.transform = '';
    this.#node.animate(
      { transform: [`scale(${scale})`, 'scale(1)'] },
      { duration: prefersReducedMotion() ? 0 : SETTLE_MS, easing: 'ease-out' },
    );
  }

  /** 화면의 한 점에 가장 가까운 사진과, 그 점이 사진의 위에서 얼마나 내려와 있는지(0~1) */
  #findAnchor(point) {
    const { left, top, width } = this.#node.getBoundingClientRect();
    // 사이 간격을 빼고 계산하면 아래로 갈수록 오차가 쌓여 다른 사진이 된다
    const gap = parseFloat(getComputedStyle(this.#node).columnGap);
    const size = (width + gap) / this.#columns;
    const row = Math.max(0, (point.y - top) / size);
    const column = Math.floor((point.x - left) / size);
    const index = Math.floor(row) * this.#columns + column;
    const tile = this.#node.children[index] ?? this.#node.lastElementChild;
    return { point, tile, depth: row % 1 };
  }

  /** 열 수를 바꿔도 손가락 아래의 사진이 같은 높이에 있게 스크롤하고, 거기를 중심으로 확대한다 */
  #layOut(columns, { point, tile, depth }) {
    this.#node.style.transform = '';
    if (columns !== this.#columns && tile) {
      this.#setColumns(columns);
      const { top, height } = tile.getBoundingClientRect();
      this.#scroller.scrollTop += top + height * depth - point.y;
    }
    const { left, top } = this.#node.getBoundingClientRect();
    this.#node.style.transformOrigin = `${point.x - left}px ${point.y - top}px`;
  }

  #setColumns(columns) {
    this.#columns = columns;
    this.#node.style.setProperty('--columns', columns);
    this.#node.classList.toggle('dense', columns === clampColumns(Infinity));
  }
}
