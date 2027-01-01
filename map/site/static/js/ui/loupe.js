/**
 * iOS 의 돋보기 막기. 같은 자리를 빠르게 두 번 누르면 글자 선택을 막은 곳에도 돋보기가 나온다.
 * WebKit 은 2026년 11월에 고쳤다. 고친 iOS 가 널리 쓰이면 이 파일을 지운다.
 * https://bugs.webkit.org/show_bug.cgi?id=296492
 */
import {
  distanceBetween,
  nodeUnder,
  positionOf,
  TAP_SLOP_PX,
} from './touch.js';

/** 손을 뗀 뒤 이보다 빨리, 이보다 가까운 곳을 누르면 iOS 는 이어진 탭으로 본다 */
const MAX_GAP_MS = 350;
const MAX_DISTANCE_PX = 45;

/** 브라우저의 click 처럼 한 번 누른 것(detail)으로, 손을 뗀 시각에 보낸다 */
const sendClick = (touch, timeStamp) => {
  const { clientX, clientY } = touch;
  const options = { bubbles: true, cancelable: true, clientX, clientY };
  const click = new MouseEvent('click', { ...options, detail: 1 });
  Object.defineProperty(click, 'timeStamp', { value: timeStamp });
  nodeUnder(touch)?.dispatchEvent(click);
};

/** 이어서 누를 때의 기본 동작을 막는다. 그러면 click 도 오지 않으므로 대신 보낸다 */
export class LoupeBlocker {
  #node;

  #isActive;

  /** 마지막으로 손을 뗀 위치와 시각. 길게 밀었으면 null */
  #release = null;

  /** 누르기 시작한 위치 */
  #start = null;

  /** 기본 동작을 막은 누르기인지 */
  #isPrevented = false;

  /**
   * @param {HTMLElement} node
   * @param {() => boolean} [isActive]  지금 막을지. 막는 동안에는 이어서 누른 채 밀어도 스크롤되지 않는다
   */
  constructor(node, isActive = () => true) {
    this.#node = node;
    this.#isActive = isActive;
  }

  listen() {
    // 한 손가락 확대가 이벤트의 전달을 멈춰도 받을 수 있게 먼저 받는다
    const listen = (type, onEvent, passive) =>
      this.#node.addEventListener(type, onEvent, { capture: true, passive });
    listen('touchstart', (event) => this.#onTouchStart(event), false);
    listen('touchend', (event) => this.#onTouchEnd(event), true);
    listen('touchcancel', () => this.#onTouchCancel(), true);
  }

  #onTouchStart(event) {
    if (this.#isRepeated(event)) event.preventDefault();
    this.#start = positionOf(event.touches[0]);
    this.#isPrevented = event.defaultPrevented;
  }

  #isRepeated({ touches, timeStamp }) {
    if (this.#release === null || touches.length > 1) return false;
    if (!this.#isActive()) return false;
    const { position, time } = this.#release;
    return (
      timeStamp - time <= MAX_GAP_MS &&
      distanceBetween(position, positionOf(touches[0])) <= MAX_DISTANCE_PX
    );
  }

  #onTouchEnd(event) {
    // 화면 전체를 확대한 동안에는 touchstart 를 받지 못한다(keepZoomedTouchFromMap)
    if (this.#start === null) return;
    const { timeStamp: time } = event;
    const [touch] = event.changedTouches;
    const position = positionOf(touch);
    const movedDistance = distanceBetween(this.#start, position);
    const isTap = this.#isPrevented && movedDistance < TAP_SLOP_PX;
    this.#isPrevented = false;
    // 길게 민 것은 탭이 아니다. 사진을 옆으로 넘기고 바로 되돌려 밀 수 있게 한다
    const isSwipe = movedDistance > MAX_DISTANCE_PX;
    this.#release = isSwipe ? null : { position, time };
    if (!isTap) return;
    // 길게 누르기(longPress.js)가 click 을 막았는지는 이벤트가 모두 전달된 뒤에 알 수 있다
    setTimeout(() => {
      if (!event.defaultPrevented) sendClick(touch, time);
    });
  }

  #onTouchCancel() {
    this.#isPrevented = false;
  }
}
