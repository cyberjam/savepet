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

/** 읽는 순서로 볼 때 사진이 그 점보다 앞에서 시작하는지 */
const isBefore = (tile, { x, y }) => {
  const { left, top, bottom } = tile.getBoundingClientRect();
  return bottom <= y || (top <= y && left <= x);
};

/** 바둑판으로 붙여 놓은 사진. 두 손가락으로 열 수를 바꾼다. 묶음마다 제목을 달 수 있다 */
export class PhotoGrid {
  #scroller;

  #createTile;

  /** 차례로 놓을 묶음의 제목(HTMLElement)과 공고 */
  #entries = [];

  /** 만든 사진. 순번은 제목을 뺀 공고의 순번과 같다 */
  #tiles = [];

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

  /**
   * 처음부터 다시 만든다
   * @param {{ heading: HTMLElement|null, notices: ProtectedNotice[] }[]} sections
   * @param {boolean} keepsPlace  스크롤하던 자리를 유지할지. 아니면 맨 위부터 보여 준다
   */
  show(sections, keepsPlace) {
    const { scrollTop } = this.#scroller;
    const shownCount = this.#node.childElementCount;
    this.#entries = sections
      .flatMap(({ heading, notices }) => [heading, ...notices])
      .filter(Boolean);
    this.#tiles = [];
    this.#node.replaceChildren();
    this.#addChunk();
    if (keepsPlace) this.#addUntil(shownCount);
    this.#scroller.scrollTop = keepsPlace ? scrollTop : 0;
  }

  /** 스크롤하던 자리까지 다시 만든다 */
  #addUntil(count) {
    const end = Math.min(count, this.#entries.length);
    while (this.#node.childElementCount < end) this.#addChunk();
  }

  get hasFocus() {
    return this.#node.contains(document.activeElement);
  }

  /** 뒤쪽이라 아직 만들지 않았으면 거기까지 만든다 */
  tileAt(index) {
    while (this.#tiles.length <= index) this.#addChunk();
    return this.#tiles[index];
  }

  /** @param {number} change  늘릴 열 수. 음수면 줄여서 사진이 커진다 */
  changeColumns(change) {
    const { left, top, width, height } = this.#scroller.getBoundingClientRect();
    this.#step(change, { x: left + width / 2, y: top + height / 2 });
  }

  #addChunk() {
    const start = this.#node.childElementCount;
    const added = this.#entries.slice(start, start + CHUNK_SIZE);
    this.#node.append(...added.map((entry) => this.#toNode(entry)));
    this.#watchEnd();
  }

  #toNode(entry) {
    if (entry instanceof HTMLElement) return entry;
    const tile = this.#createTile(entry, this.#tiles.length);
    this.#tiles.push(tile);
    return tile;
  }

  /** 이어 만든 뒤에도 끝이 보이면 다시 알리도록 새로 지켜본다 */
  #watchEnd() {
    this.#endObserver.unobserve(this.#end);
    const hasMore = this.#node.childElementCount < this.#entries.length;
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

  /** 화면의 한 점에 있거나 바로 앞에 있는 사진과, 그 점이 사진의 위에서 얼마나 내려와 있는지(0~1) */
  #findAnchor(point) {
    const passed = this.#tiles.filter((it) => isBefore(it, point));
    const tile = passed.pop() ?? this.#tiles[0];
    if (!tile) return { point, tile: null, depth: 0 };
    const { top, height } = tile.getBoundingClientRect();
    return { point, tile, depth: Math.max(0, (point.y - top) / height) };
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
