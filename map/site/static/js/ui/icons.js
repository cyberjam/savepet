const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const DEFAULT_SIZE = 24;

const FILLED = { fill: 'currentColor' };
const OUTLINED = {
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': '2.4',
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
};

/** 24x24 크기 기준의 SVG 경로 */
const ICONS = {
  paw: {
    path:
      'M12 12.2' +
      'c-3 0-5.6 2.6-5.6 5.1 0 1.7 1.3 2.7 2.9 2.7 1.1 0 1.8-.5 2.7-.5' +
      's1.6.5 2.7.5c1.6 0 2.9-1 2.9-2.7 0-2.5-2.6-5.1-5.6-5.1ZM5 9.2' +
      'c1.2 0 2.1 1.2 2.1 2.6S6.2 14.3 5 14.3s-2.1-1.1-2.1-2.5' +
      'S3.8 9.2 5 9.2Zm14 0c1.2 0 2.1 1.2 2.1 2.6' +
      's-.9 2.5-2.1 2.5-2.1-1.1-2.1-2.5.9-2.6 2.1-2.6ZM9 4' +
      'c1.2 0 2.2 1.3 2.2 2.9S10.2 9.8 9 9.8 6.8 8.5 6.8 6.9 7.8 4 9 4Z' +
      'm6 0c1.2 0 2.2 1.3 2.2 2.9S16.2 9.8 15 9.8s-2.2-1.3-2.2-2.9' +
      'S13.8 4 15 4Z',
    style: FILLED,
  },
  calendar: {
    path:
      'M7 5.5h10a3 3 0 0 1 3 3V17a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V8.5' +
      'a3 3 0 0 1 3-3ZM4 10.5h16M8.5 3.5v3.5M15.5 3.5v3.5',
    style: OUTLINED,
  },
  notice: {
    path:
      'M7 4h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7' +
      'a3 3 0 0 1 3-3ZM8 8.3h2.5M8 12.5h8M8 16h5',
    style: OUTLINED,
  },
  range: {
    path:
      'M20.5 12a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0Z' +
      'M13.5 12a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
    style: OUTLINED,
  },
  bookmark: {
    path: 'M6.5 4.5h11v15.2L12 15.8l-5.5 3.9Z',
    style: OUTLINED,
  },
  pin: {
    path:
      'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z' +
      'M14.5 9.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
    style: OUTLINED,
  },
  home: {
    path: 'm4 11 8-7 8 7v8.5a.5.5 0 0 1-.5.5h-15a.5.5 0 0 1-.5-.5ZM9.5 20v-6h5v6',
    style: OUTLINED,
  },
  phone: {
    path:
      'M6 3.5h3L10.5 8l-2 1.5a12 12 0 0 0 6 6l1.5-2 4.5 1.5v3' +
      'a2 2 0 0 1-2.2 2A17 17 0 0 1 4 5.7a2 2 0 0 1 2-2.2Z',
    style: OUTLINED,
  },
  male: {
    path: 'M15.5 14a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM14 10l6-6M15 4h5v5',
    style: OUTLINED,
  },
  female: {
    path: 'M17.5 9a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0ZM12 14.5V22M8.5 18.5h7',
    style: OUTLINED,
  },
  hidden: {
    path:
      'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z' +
      'M14.7 12a2.7 2.7 0 1 1-5.4 0 2.7 2.7 0 0 1 5.4 0ZM4.5 3.5l15 17',
    style: { ...OUTLINED, 'stroke-width': '2' },
  },
  close: { path: 'M6 6l12 12M18 6 6 18', style: OUTLINED },
  check: { path: 'm5 12.5 4.6 4.6L19 7.5', style: OUTLINED },
  copy: {
    path:
      'M10.5 8.5h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7' +
      'a2 2 0 0 1 2-2ZM5.5 15.5h-1v-9a2 2 0 0 1 2-2h9v1',
    style: OUTLINED,
  },
  undo: {
    path: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
    style: OUTLINED,
  },
  plus: { path: 'M12 5.5v13M5.5 12h13', style: OUTLINED },
  minus: { path: 'M5.5 12h13', style: OUTLINED },
  share: {
    path:
      'M12 15V4M8 7.5 12 3.5l4 4' +
      'M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5',
    style: { ...OUTLINED, 'stroke-width': '2.2' },
  },
  down: { path: 'm7 10 5 5 5-5', style: OUTLINED },
  next: { path: 'm10 7 5 5-5 5', style: OUTLINED },
  prev: { path: 'm14 7-5 5 5 5', style: OUTLINED },
};

export const createSvgNode = (tag, attributes) => {
  const node = document.createElementNS(SVG_NAMESPACE, tag);
  Object.entries(attributes).forEach(([name, value]) =>
    node.setAttribute(name, value),
  );
  return node;
};

/** 장식용 아이콘. 뜻은 감싸는 버튼의 aria-label 로 전달한다 */
export const icon = (name, size = DEFAULT_SIZE) => {
  const { path, style } = ICONS[name];
  const svg = createSvgNode('svg', {
    viewBox: '0 0 24 24',
    width: size,
    height: size,
    'aria-hidden': 'true',
  });
  svg.append(createSvgNode('path', { d: path, ...style }));
  return svg;
};
