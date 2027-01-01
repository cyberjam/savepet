import { distanceBetween, positionOf } from './touch.js';

/** 화면이 바뀐 뒤 이 시간 안에 들어온 탭은 바뀌기 전 화면을 다시 누른 것으로 본다 */
const DOUBLE_TAP_MS = 800;
const SAME_PLACE_PX = 48;

const cancel = (event) => {
  event.preventDefault();
  event.stopPropagation();
};

/** 눌러서 화면이 바뀐 직후의 탭을 무시한다. 두 번째 탭이 새 화면의 버튼까지 누르는 것을 막는다 */
export class DoubleTapGuard {
  /** 마지막으로 누른 자리. 그 뒤에 뒤로 가기나 키보드를 썼으면 null */
  #lastTap = null;

  /** 이 시각까지 들어온 탭을 무시한다 */
  #endsAt = 0;

  #guardedArea = null;

  /** 두 번째 탭으로 알림의 '되돌리기'가 사라지지 않게 다른 처리보다 먼저 확인한다 */
  constructor() {
    const listen = (type, onEvent) =>
      window.addEventListener(type, onEvent, { capture: true });
    listen('click', (event) => this.#onClick(event));
    // 뒤로 가기나 키보드로 바꾼 화면에서는 앞서 누른 자리를 바로 다시 누를 수 있어야 한다
    ['popstate', 'keydown'].forEach((type) =>
      listen(type, () => {
        this.#lastTap = null;
      }),
    );
  }

  /**
   * 화면이 바뀔 때 호출한다. 잠시 같은 자리의 탭을 무시한다.
   * 느린 기기에서는 렌더링 전의 탭이 나중에 전달되므로, 렌더링이 끝난 시점부터 시간을 잰다.
   * @param {string|null} [guardedArea]  자리와 관계없이 탭을 무시할 요소의 선택자
   */
  start(guardedArea = null) {
    this.#guardedArea = guardedArea;
    this.#endsAt = Infinity;
    requestAnimationFrame(() => setTimeout(() => this.#startCountdown()));
  }

  /** 쓸어내려 닫거나 카드를 넘긴 뒤에는 앞서 누른 자리도 바로 누를 수 있게 한다 */
  stop() {
    this.#endsAt = 0;
  }

  /** 렌더링하는 사이에 stop() 을 호출했으면 그대로 둔다 */
  #startCountdown() {
    if (this.#endsAt !== Infinity) return;
    this.#endsAt = performance.now() + DOUBLE_TAP_MS;
  }

  /**
   * 오래 열어 둔 Safari 에서는 이벤트의 timeStamp 가 performance.now() 와 어긋날 수 있어 비교하지 않는다.
   * https://bugs.webkit.org/show_bug.cgi?id=217099
   */
  get #isOn() {
    return performance.now() < this.#endsAt;
  }

  /** 누르기 시작한 자리(pointerdown)로 두 번째 탭인지 확인한다 */
  isSecondTap(event) {
    if (!this.#isOn || this.#lastTap === null) return false;
    return distanceBetween(this.#lastTap, positionOf(event)) < SAME_PLACE_PX;
  }

  #onClick(event) {
    if (this.#isRepeated(event)) cancel(event);
    else this.#lastTap = positionOf(event);
  }

  #isRepeated(event) {
    if (!this.#isOn) return false;
    const isInArea =
      this.#guardedArea !== null &&
      event.target.closest(this.#guardedArea) !== null;
    // 키보드로 누른 click 은 좌표가 늘 (0, 0)이라 자리를 비교할 수 없다
    const isKeyboard = event.detail === 0;
    return isInArea || (!isKeyboard && this.isSecondTap(event));
  }
}
