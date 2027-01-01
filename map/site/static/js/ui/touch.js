/** 손가락의 움직임을 읽는 도구 */

/**
 * 이만큼 움직이면 방향을 판단한다. 누르면서 손가락이 조금 움직인 것과 구분한다.
 * 스와이프와 쓸어내리기의 값이 다르면 한 번 움직인 것이 양쪽에서 처리될 수 있어 함께 쓴다.
 */
export const SLOP_PX = 8;

/** 손가락이 이보다 적게 움직였으면 탭으로 본다. 크롬이 click 을 보내는 기준과 같다 */
export const TAP_SLOP_PX = 15;

/** 주로 손가락으로 조작하는 기기인지 */
export const isTouchScreen = () =>
  window.matchMedia('(pointer: coarse)').matches;

/** 손가락으로 누른 click 인지. iOS 는 손가락으로 눌러도 마우스로 누른 것으로 알린다 */
export const isFingerClick = ({ pointerType }) =>
  pointerType === 'touch' || isTouchScreen();

/** 터치나 클릭의 화면 좌표 */
export const positionOf = ({ clientX, clientY }) => ({
  x: clientX,
  y: clientY,
});

export const distanceBetween = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** 두 손가락의 가운데와 사이의 거리. 한 손가락이면 거리는 0 이다 */
export const gripOf = (touches) => {
  const [first, second = first] = [...touches].map(positionOf);
  return {
    center: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    distance: distanceBetween(first, second),
  };
};

/** 손가락이 닿은 요소. 닿아 있는 동안 지워졌으면 지금 그 자리에 있는 요소 */
export const nodeUnder = ({ target, clientX, clientY }) =>
  target.isConnected ? target : document.elementFromPoint(clientX, clientY);

/** touchmove 는 브라우저의 스크롤을 막을 수 있어야 하므로 passive 로 등록하지 않는다 */
const optionsOf = (type) => ({ passive: type !== 'touchmove' });

/**
 * node 에 손가락이 닿은 뒤 뗄 때까지의 이벤트를 전달한다.
 * 손가락이 닿은 요소가 그사이 지워지면 나머지 이벤트는 node 까지 올라오지 않으므로, 지워진 요소에서 받는다.
 * @param {HTMLElement} node
 * @param {Record<string, (event: TouchEvent) => void>} listeners
 *   이벤트 이름별로 호출할 함수. touchstart 는 반드시 있어야 한다
 */
export const listenToTouch = (node, { touchstart, ...followers }) => {
  const types = Object.keys(followers);
  let touch = null;

  const onRemovedTarget = (event) => {
    if (!node.contains(event.target)) followers[event.type](event);
  };
  const onTouchStart = (event) => {
    touch?.abort(); // 앞의 터치에서 등록한 것을 취소한다
    touch = new AbortController();
    const { signal } = touch;
    types.forEach((type) =>
      event.target.addEventListener(type, onRemovedTarget, {
        ...optionsOf(type),
        signal,
      }),
    );
    touchstart(event);
  };
  node.addEventListener('touchstart', onTouchStart, optionsOf('touchstart'));
  types.forEach((type) =>
    node.addEventListener(type, followers[type], optionsOf(type)),
  );
};
