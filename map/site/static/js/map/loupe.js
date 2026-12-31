/**
 * iOS 의 돋보기 막기. 같은 자리를 빠르게 두 번 누르면 글자 선택을 막은 곳에도 돋보기가 나온다.
 * WebKit 은 2026년 11월에 고쳤다. 고친 iOS 가 널리 쓰이면 이 파일을 지운다.
 * https://bugs.webkit.org/show_bug.cgi?id=296492
 */
import { nodeUnder, positionOf, TAP_SLOP_PX } from '../ui/touch.js';

/** 손을 뗀 뒤 이보다 빨리, 이보다 가까운 곳을 누르면 iOS 는 이어진 탭으로 본다 */
const MAX_GAP_MS = 350;
const MAX_DISTANCE_PX = 45;

const distanceBetween = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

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

  /** 마지막으로 손을 뗀 위치와 시각 */
  #release = null;

  /** 기본 동작을 막은 누르기의 위치. 막지 않았으면 null */
  #press = null;

  /** @param {HTMLElement} node  이어서 누른 채 밀면 스크롤되지 않으므로, 지도처럼 스크롤이 없는 요소 */
  constructor(node) {
    this.#node = node;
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
    this.#press = event.defaultPrevented ? positionOf(event.touches[0]) : null;
  }

  #isRepeated({ touches, timeStamp }) {
    if (this.#release === null || touches.length > 1) return false;
    const { position, time } = this.#release;
    return (
      timeStamp - time <= MAX_GAP_MS &&
      distanceBetween(position, positionOf(touches[0])) <= MAX_DISTANCE_PX
    );
  }

  #onTouchEnd(event) {
    const { timeStamp: time } = event;
    const [touch] = event.changedTouches;
    const position = positionOf(touch);
    const isTap =
      this.#press !== null &&
      distanceBetween(this.#press, position) < TAP_SLOP_PX;
    this.#press = null;
    this.#release = { position, time };
    if (!isTap) return;
    // 길게 누르기(longPress.js)가 click 을 막았는지는 이벤트가 모두 전달된 뒤에 알 수 있다
    setTimeout(() => {
      if (!event.defaultPrevented) sendClick(touch, time);
    });
  }

  #onTouchCancel() {
    this.#press = null;
  }
}
