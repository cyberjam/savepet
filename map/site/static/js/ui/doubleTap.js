import {
  distanceBetween,
  listenToTouch,
  positionOf,
  TAP_SLOP_PX,
} from './touch.js';

/** 두 탭의 간격과 거리가 이보다 짧으면 더블 탭으로 본다 */
const MAX_INTERVAL_MS = 500;
const MAX_DISTANCE_PX = 30;
/** 두 번째 탭을 누르기까지. 빠르게 탭하고 바로 지도를 끄는 것과 구분한다 */
const MAX_PRESS_DELAY_MS = 300;

/** 잇따른 탭이 더블 탭인지 판단한다 */
export class DoubleTap {
  #previous = null;

  /**
   * 탭을 기록한다. 세 번째 탭은 새로 센다.
   * @param {{ x: number, y: number, time: number }} tap  화면 좌표(px)와 시각(ms)
   * @returns {boolean} 이번 탭으로 더블 탭이 되었는지
   */
  record(tap) {
    const isDoubleTap = this.#previous !== null && this.#followsPrevious(tap);
    this.#previous = isDoubleTap ? null : tap;
    return isDoubleTap;
  }

  /** 앞의 탭에 이어 같은 자리를 다시 누르기 시작했는지. 기록하지는 않는다 */
  isSecondPress(press) {
    return (
      this.#previous !== null &&
      this.#followsPrevious(press) &&
      press.time - this.#previous.time <= MAX_PRESS_DELAY_MS
    );
  }

  #followsPrevious(tap) {
    return (
      tap.time - this.#previous.time <= MAX_INTERVAL_MS &&
      distanceBetween(tap, this.#previous) <= MAX_DISTANCE_PX
    );
  }
}

/**
 * 손가락으로 같은 자리를 빠르게 두 번 탭하면 알린다. 잇따라 누른 버튼은 세지 않는다.
 * 화면이 바뀐 직후의 click 은 DoubleTapGuard 가 막으므로 click 으로 세지 않는다.
 * @param {HTMLElement} node
 * @param {object} options
 * @param {() => boolean} options.isActive  지금 누르는 것을 셀지
 * @param {(position: { x: number, y: number }) => void} options.onDoubleTap
 */
export const listenToDoubleTap = (node, { isActive, onDoubleTap }) => {
  const doubleTap = new DoubleTap();
  let press = null;

  listenToTouch(node, {
    touchstart: ({ touches, target }) => {
      const isCounted =
        isActive() && touches.length === 1 && !target.closest('button');
      press = isCounted ? positionOf(touches[0]) : null;
    },
    touchend: ({ changedTouches, timeStamp: time }) => {
      if (press === null) return;
      const release = positionOf(changedTouches[0]);
      const isTap = distanceBetween(press, release) < TAP_SLOP_PX;
      press = null;
      if (isTap && doubleTap.record({ ...release, time })) onDoubleTap(release);
    },
  });
};
