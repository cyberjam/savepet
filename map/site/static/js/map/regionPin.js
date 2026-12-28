/** 전국을 볼 때 한 지역의 공고를 모은 핀. 지역 이름을 적고, 사진을 차례로 바꿔 보여 준다 */
import { formatNumber } from '../domain/korean.js';
import { pickFeatured } from '../domain/regionGroup.js';
import { element, prefersReducedMotion, restartAnimation } from '../ui/dom.js';
import { createNoticeFace, preloadFace } from '../ui/noticeFace.js';
import { createButtonMarker } from './pin.js';

const COUNT_UP_MS = 600;

export class RegionPin {
  #cluster = null;

  /** 번갈아 보여 줄 공고와, 그중 지금 보여 주는 공고 */
  #featured = [];

  #shown = null;

  /** 튀어나오는 움직임이 끝나는 시각(performance.now) */
  #popEndsAt = 0;

  #face = element('div');

  #countBadge = element('b');

  #pin = element('div', 'pin', this.#face, this.#countBadge);

  #node;

  #marker;

  /**
   * @param {{ name: string, lng: number, lat: number }} region
   * @param {{ map: L.Map, onSelect: () => void }} options
   */
  constructor(region, options) {
    const name = element('span', 'region-name', region.name);
    this.#node = element('div', 'region-pin', this.#pin, name);
    this.#marker = createButtonMarker(region, this.#node, options);
  }

  get cluster() {
    return this.#cluster;
  }

  remove() {
    this.#marker.remove();
  }

  /**
   * @param {object} cluster  { region, notices }
   * @param {object} layout   layoutRegionPin 의 결과
   */
  show(cluster, { size, namePlace }) {
    this.#node.style.setProperty('--pin-size', `${size}px`);
    this.#node.dataset.namePlace = namePlace;
    const { region, notices } = cluster;
    this.#cluster = cluster;
    this.#featured = pickFeatured(notices);
    this.#countBadge.textContent = formatNumber(notices.length);
    this.#marker
      .getElement()
      .setAttribute('aria-label', `${region.name} ${notices.length}마리 보기`);
    if (this.#featured.includes(this.#shown)) return;
    const isFirst = this.#shown === null;
    this.#showPhoto(this.#featured[0]);
    if (!isFirst && !this.#isPopping) this.#bounce();
  }

  /** 처음 나타날 때 튀어나오며 마리 수가 0 부터 올라간다 */
  pop(delayMs) {
    this.#node.style.setProperty('--pop-delay', `${delayMs}ms`);
    this.#node.classList.add('popping');
    this.#popEndsAt = performance.now() + delayMs + COUNT_UP_MS;
    this.#countUpFrom(performance.now() + delayMs);
  }

  /** 다음 공고의 사진으로 바꾼다. 사진을 받지 못하면 그대로 둔다 */
  async turnPhoto() {
    const { length } = this.#featured;
    const next =
      this.#featured[(this.#featured.indexOf(this.#shown) + 1) % length];
    if (next === this.#shown) return;
    const isLoaded = await preloadFace(next);
    // 사진을 받는 사이에 종류를 바꿨을 수 있다
    if (!this.#featured.includes(next)) return;
    if (isLoaded) {
      this.#showPhoto(next);
      this.#bounce();
    } else {
      this.#featured = this.#featured.filter((notice) => notice !== next);
    }
  }

  /** 이때 다른 움직임으로 바꾸면 아직 차례가 아닌 핀이 먼저 나타난다 */
  get #isPopping() {
    return performance.now() < this.#popEndsAt;
  }

  #showPhoto(notice) {
    const face = createNoticeFace(notice);
    this.#face.replaceWith(face);
    this.#face = face;
    this.#shown = notice;
  }

  #bounce() {
    if (prefersReducedMotion()) return;
    this.#node.classList.remove('popping');
    restartAnimation(this.#pin, 'bounce');
  }

  /** 올라가는 사이에 종류를 바꾸면 바뀐 수까지 올라간다 */
  #countUpFrom(startsAt) {
    const draw = (now) => {
      const progress = Math.max(0, Math.min((now - startsAt) / COUNT_UP_MS, 1));
      const count = Math.round(this.#cluster.notices.length * progress);
      this.#countBadge.textContent = formatNumber(count);
      if (progress < 1) requestAnimationFrame(draw);
    };
    draw(performance.now());
  }
}
