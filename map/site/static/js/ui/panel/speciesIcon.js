import { SPECIES } from '../../domain/notice.js';
import { createSvgNode, icon } from '../icons.js';

const SIZE = 24;
/** 얼굴의 중심이 가운데에 오는 32x32 영역. 얼굴이 아이콘 크기보다 조금 넘치게 그린다 */
const FACE_VIEW_BOX = '8 8.5 32 32';
const FACE_CENTER = { x: 24, y: 24.5 };

const DARK = '#2b1900';
const EAR = { fill: '#a8641f' };
const PINK = { fill: '#f7b0a0' };
/** 밝은 화면에서도 흰 얼굴의 윤곽이 보이게 한다 */
const WHITE = { fill: '#fff', stroke: '#b5a68e', 'stroke-width': 1.4 };
const LINE = { fill: 'none', 'stroke-width': 1.3, 'stroke-linecap': 'round' };

/** [태그, 속성] 목록. 뒤에 적은 도형이 위에 그려진다 */
const FACES = {
  [SPECIES.DOG]: [
    ['ellipse', { cx: 24, cy: 25, rx: 12.6, ry: 11.8, ...WHITE }],
    [
      'path',
      {
        d:
          'M24.2 13.2a12.6 11.8 0 0 1 12.35 13.3c-.8 1.3-1.9 1.8-3.15 1.7' +
          '-2.6-.2-5.8-3.6-5.8-8 0-3 .1-5.7-3.4-7Z',
        fill: '#f1c98a',
      },
    ],
    [
      'path',
      {
        d:
          'M13.6 15.2c-4.3-.6-7.6 3.6-7.9 8.6-.2 4.2 1 8.2 3.4 8.2' +
          ' 3.3 0 4.3-5 5-9 .5-3 1.8-7.3-.5-7.8Z',
        ...EAR,
      },
    ],
    [
      'path',
      {
        d:
          'M34.4 15.2c4.3-.6 7.6 3.6 7.9 8.6.2 4.2-1 8.2-3.4 8.2' +
          '-3.3 0-4.3-5-5-9-.5-3-1.8-7.3.5-7.8Z',
        ...EAR,
      },
    ],
    ['circle', { cx: 19.2, cy: 24, r: 1.9, fill: DARK }],
    ['circle', { cx: 28.8, cy: 24, r: 1.9, fill: DARK }],
    ['ellipse', { cx: 24, cy: 28.4, rx: 2.9, ry: 2.1, fill: DARK }],
    [
      'path',
      {
        d: 'M20.6 31.6c1.2 1.7 3 1.6 3.4-.2.4 1.8 2.2 1.9 3.4.2',
        stroke: DARK,
        ...LINE,
      },
    ],
  ],
  [SPECIES.CAT]: [
    [
      'path',
      {
        d:
          'M11.6 11.8c.2-1.6 1.7-2 2.9-1l6.2 4.6h6.6l6.2-4.6' +
          'c1.2-1 2.7-.6 2.9 1l1 12.6c.4 7.4-5.6 12.2-13.4 12.2' +
          'S10.2 31.8 10.6 24.4Z',
        ...WHITE,
      },
    ],
    ['path', { d: 'm13.9 14.2 5 3.6-5.3 3.8Z', ...PINK }],
    ['path', { d: 'm34.1 14.2-5 3.6 5.3 3.8Z', ...PINK }],
    ['ellipse', { cx: 18.7, cy: 25, rx: 1.8, ry: 2.2, fill: DARK }],
    ['ellipse', { cx: 29.3, cy: 25, rx: 1.8, ry: 2.2, fill: DARK }],
    ['path', { d: 'M22.4 28.3h3.2L24 30.1Z', fill: '#e06d5c' }],
    [
      'path',
      {
        d: 'M21 31.4c1.2 1.5 2.7 1.3 3-.4.3 1.7 1.8 1.9 3 .4',
        stroke: DARK,
        ...LINE,
      },
    ],
    [
      'path',
      {
        d: 'm8.2 26.2 5.4.9M8.6 30.6l5.2-1M39.8 26.2l-5.4.9M39.4 30.6l-5.2-1',
        stroke: WHITE.stroke,
        ...LINE,
      },
    ],
  ],
};

const RAY_COUNT = 10;
const RAY_START = 24;
const RAY_END = 50;

const pointAt = (angle, radius) => {
  const x = FACE_CENTER.x + Math.cos(angle) * radius;
  const y = FACE_CENTER.y + Math.sin(angle) * radius;
  return `${x.toFixed(1)} ${y.toFixed(1)}`;
};

/** 얼굴에서 바깥으로 뻗는 선. 색은 CSS 가 두 가지를 번갈아 칠한다(speciesIcon.css) */
const createRay = (_, index) => {
  const angle = (index / RAY_COUNT) * 2 * Math.PI - Math.PI / 2;
  return createSvgNode('path', {
    class: 'ray',
    d: `M${pointAt(angle, RAY_START)}L${pointAt(angle, RAY_END)}`,
  });
};

const createFaceIcon = (species) => {
  const svg = createSvgNode('svg', {
    viewBox: FACE_VIEW_BOX,
    width: SIZE,
    height: SIZE,
    class: 'species-face',
    'aria-hidden': 'true',
  });
  const face = createSvgNode('g', { class: 'face' });
  face.append(...FACES[species].map((shape) => createSvgNode(...shape)));
  svg.append(face);
  return svg;
};

/** 얼굴이 튀어나오는 효과. 끝나면 지워서, 숨겼던 하단 바를 다시 보일 때 되풀이되지 않게 한다 */
const playPop = async (svg) => {
  const rays = Array.from({ length: RAY_COUNT }, createRay);
  svg.classList.add('popping');
  svg.append(...rays);
  // 아이콘이 보이지 않거나 애니메이션을 끈 기기에서는 목록이 비어 바로 지운다
  const animations = svg.getAnimations({ subtree: true });
  await Promise.allSettled(animations.map(({ finished }) => finished));
  svg.classList.remove('popping');
  rays.forEach((ray) => ray.remove());
};

/** 동물 종류의 아이콘. 종류를 고르면 발자국이 그 동물의 얼굴로 바뀌며 튀어나온다 */
export class SpeciesIcon {
  /** 종류가 바뀌면 새로 만든 아이콘으로 교체한다 */
  node = icon('paw', SIZE);

  /** 처음 그리기 전에는 undefined */
  #species;

  /** @param {string|null} species  SPECIES 값. 고르지 않았으면 null */
  render(species) {
    if (species === this.#species) return;
    const isRestored = this.#species === undefined;
    this.#species = species;
    const next = species ? createFaceIcon(species) : icon('paw', SIZE);
    this.node.replaceWith(next);
    this.node = next;
    // 저장된 조건을 되살릴 때는 누른 것이 아니므로 효과를 보이지 않는다
    if (species && !isRestored) playPop(next);
  }
}
