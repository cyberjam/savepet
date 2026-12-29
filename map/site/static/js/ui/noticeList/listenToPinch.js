/** 사진 목록에서 두 손가락을 벌리거나 오므리는 동작. 노트북의 트랙패드도 같다 */
import { isPageZoomed } from '../pageZoom.js';
import { listenToTouch, positionOf } from '../touch.js';

/** 트랙패드에서 이만큼 오므리거나 벌리면 한 열을 바꾼다 */
const WHEEL_STEP = 40;

const measure = ({ touches }) => {
  const [a, b] = [...touches].map(positionOf);
  return {
    distance: Math.hypot(a.x - b.x, a.y - b.y),
    center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
  };
};

/**
 * @param {HTMLElement} node
 * @param {object} listeners
 * @param {(center: {x, y}) => void} listeners.onStart
 * @param {(ratio: number) => void} listeners.onMove  손가락 사이가 처음의 몇 배로 벌어졌는지
 * @param {() => void} listeners.onEnd
 */
export const listenToPinch = (node, { onStart, onMove, onEnd }) => {
  let startDistance = null;

  const finish = () => {
    if (startDistance === null) return;
    startDistance = null;
    onEnd();
  };
  listenToTouch(node, {
    touchstart: (event) => {
      finish();
      // 화면 전체를 확대했으면 브라우저가 화면을 옮기고 축소하게 한다
      if (event.touches.length !== 2 || isPageZoomed()) return;
      const { distance, center } = measure(event);
      startDistance = distance;
      onStart(center);
    },
    touchmove: (event) => {
      if (startDistance === null) return;
      // 화면 전체가 확대되거나 목록이 스크롤되지 않게 한다
      if (event.cancelable) event.preventDefault();
      onMove(measure(event).distance / startDistance);
    },
    touchend: finish,
    touchcancel: finish,
  });
};

/**
 * 트랙패드에서 두 손가락을 벌리면 브라우저는 Ctrl 을 누른 채 휠을 돌린 것으로 알린다.
 * @param {HTMLElement} node
 * @param {(change: number, center: {x, y}) => void} onStep  늘릴 열 수. 벌리면 -1, 오므리면 1
 */
export const listenToWheelPinch = (node, onStep) => {
  let sum = 0;
  node.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      sum += event.deltaY;
      if (Math.abs(sum) < WHEEL_STEP) return;
      onStep(Math.sign(sum), positionOf(event));
      sum = 0;
    },
    { passive: false },
  );
};
