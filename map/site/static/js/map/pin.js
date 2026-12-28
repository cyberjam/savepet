/** 핀의 모양. 내용은 pinContent.js 가 계산하고 배치는 pinLayer.js 가 정한다 */
import {
  element,
  isActivationKey,
  prefersReducedMotion,
  setChildren,
} from '../ui/dom.js';
import { drawOnChange } from '../ui/drawOnChange.js';
import { createNoticeFace } from '../ui/noticeFace.js';
import { L } from './leaflet.js';
import { deadlineClasses } from './pinContent.js';

const SELECTED_PIN_Z_OFFSET = 2000;
/** 검색 범위 밖의 핀은 범위 안의 핀을 가리지 않게 아래에 둔다 */
const OUTSIDE_PIN_Z_OFFSET = -2000;

/** 크기가 없는 마커에 핀을 얹는다. 핀의 크기와 꼬리 위치는 map.css 가 정한다 */
const createMarker = (position, node, options) =>
  L.marker(position, {
    icon: L.divIcon({ className: '', iconSize: [0, 0], html: node }),
    ...options,
  });

/** 버튼처럼 누르거나 키보드로 고를 수 있는 마커 */
export const createButtonMarker = (position, node, { map, onSelect }) => {
  const marker = createMarker(position, node, {
    riseOnHover: true,
    autoPanOnFocus: false,
  }).addTo(map);
  // 핀 위에서는 길게 눌러도 탭과 같다
  marker.on('click contextmenu', onSelect);
  marker.on('keypress', ({ originalEvent }) => {
    if (!isActivationKey(originalEvent)) return;
    originalEvent.preventDefault();
    onSelect();
  });
  return marker;
};

const applyClasses = (node, classes) =>
  Object.entries(classes).forEach(([name, isOn]) =>
    node.classList.toggle(name, isOn),
  );

/** 내용이 없는 표시는 숨긴다 */
const showBadge = (badge, label) => {
  setChildren(badge, label);
  badge.toggleAttribute('hidden', label === '');
};

/** 가까운 공고 묶음을 나타내는 핀. 대표 공고의 위치와 사진을 쓴다 */
export class Pin {
  #cluster = null;

  #countBadge = element('b');

  #deadlineBadge = element('em');

  #node;

  #marker;

  #drawContent = drawOnChange((content) => this.#draw(content));

  /** @param {{ map: L.Map, onSelect: () => void }} options */
  constructor(notice, options) {
    this.#node = element(
      'div',
      'pin',
      createNoticeFace(notice),
      this.#countBadge,
      this.#deadlineBadge,
    );
    this.#marker = createButtonMarker(notice, this.#node, options);
  }

  /** 지금 이 핀에 묶인 공고 */
  get cluster() {
    return this.#cluster;
  }

  remove() {
    this.#marker.remove();
  }

  /** @param {object} content  describePin 의 결과 */
  show(cluster, content) {
    this.#cluster = cluster;
    this.#drawContent(content);
  }

  /** 처음 나타날 때 튀어나오는 효과 */
  pop(delayMs) {
    this.#node.style.setProperty('animation-delay', `${delayMs}ms`);
    this.#node.classList.add('pop');
  }

  #draw({ classes, sizePx, countLabel, deadlineLabel, ariaLabel }) {
    applyClasses(this.#node, classes);
    this.#node.style.setProperty('--pin-size', `${sizePx}px`);
    showBadge(this.#countBadge, countLabel);
    showBadge(this.#deadlineBadge, deadlineLabel);
    this.#marker.getElement().setAttribute('aria-label', ariaLabel);
    this.#marker.setZIndexOffset(classes.outside ? OUTSIDE_PIN_Z_OFFSET : 0);
  }
}

/** 상세 화면에 열린 공고의 큰 핀. 다른 핀보다 위에 놓이고 누를 수 없다 */
export const createSelectedMarker = (notice) => {
  const deadline = notice.deadline();
  const badge = deadline.label ? element('em', '', deadline.label) : null;
  const node = element('div', 'pin selected', createNoticeFace(notice), badge);
  applyClasses(node, {
    ...deadlineClasses(deadline),
    pop: !prefersReducedMotion(),
  });
  return createMarker(notice, node, {
    zIndexOffset: SELECTED_PIN_Z_OFFSET,
    keyboard: false,
    interactive: false,
  });
};
