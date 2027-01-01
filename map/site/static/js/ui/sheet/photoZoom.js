/**
 * 크게 본 사진의 확대. 더블 탭하거나 두 손가락으로 벌리면 커지고, 커진 사진은 손가락을 따라 움직인다.
 * 브라우저의 확대에 맡기면 화면 전체가 커져 닫기 버튼이 화면 밖으로 나가고, 사진을 닫아도 확대된 채 남는다.
 */
import { prefersReducedMotion } from '../dom.js';
import { listenToDoubleTap } from '../doubleTap.js';
import { isIos } from '../homeScreen.js';
import { LoupeBlocker } from '../loupe.js';
import { gripOf, listenToTouch } from '../touch.js';
import { follow, settle, toggle, velocityOf, WHOLE } from './photoPlacement.js';

/** 화면에서 읽은 배율은 반올림되어 있어, 이만큼 달라도 같은 배율로 본다 */
const SCALE_TOLERANCE = 0.01;

const STILL = { x: 0, y: 0 };

export class PhotoZoom {
  #viewer;

  #roll;

  #isActive;

  /** 지금의 배율과 위치 */
  #placement = WHOLE;

  /** 확대한 사진. 휴대폰을 돌리다 다른 사진으로 넘어가도 되돌릴 수 있게 기억한다 */
  #image = null;

  /** 손가락을 댔을 때의 자리와 사진의 위치. 확대하거나 옮기는 중이 아니면 null */
  #grip = null;

  /**
   * @param {HTMLElement} viewer
   * @param {object} options
   * @param {PhotoRoll} options.roll
   * @param {() => boolean} options.isActive  사진을 크게 보고 있는지
   */
  constructor(viewer, { roll, isActive }) {
    this.#viewer = viewer;
    this.#roll = roll;
    this.#isActive = isActive;
    listenToTouch(viewer, {
      touchstart: (event) => this.#grab(event),
      touchmove: (event) => this.#onMove(event),
      touchend: (event) => this.#onRelease(event),
      touchcancel: (event) => this.#onRelease(event),
    });
    listenToDoubleTap(viewer, {
      isActive,
      onDoubleTap: (position) => this.#toggle(position),
    });
    if (isIos()) new LoupeBlocker(viewer, isActive).listen();
    // 휴대폰을 돌리면 맞춰 둔 위치가 어긋난다
    new ResizeObserver(() => this.reset()).observe(viewer);
  }

  get isZoomed() {
    return this.#placement.scale > WHOLE.scale;
  }

  /** 사진 전체가 보이게 되돌린다. 손가락이 아직 닿아 있어도 더 따라가지 않는다 */
  reset() {
    this.#grip = null;
    this.#viewer.classList.remove('held');
    this.#show(WHOLE);
  }

  /** 사진을 받지 못했으면 크기가 0 이다 */
  get #hasPhoto() {
    return this.#roll.currentImage.naturalWidth > 0;
  }

  get #sizes() {
    const { clientWidth, clientHeight } = this.#viewer;
    const { naturalWidth, naturalHeight } = this.#roll.currentImage;
    return {
      screen: { width: clientWidth, height: clientHeight },
      photo: { width: naturalWidth, height: naturalHeight },
    };
  }

  /** 화면 가운데에서 잰 자리 */
  #fromCenter({ x, y }) {
    const { left, top, width, height } = this.#viewer.getBoundingClientRect();
    return { x: x - left - width / 2, y: y - top - height / 2 };
  }

  #toggle(position) {
    if (!this.#hasPhoto) return;
    const point = this.#fromCenter(position);
    this.#show(toggle(this.#placement, point, this.#sizes));
  }

  /**
   * 확대하지 않은 사진에 한 손가락을 대면 옆으로 넘기거나 쓸어내려 닫는 것이므로 그대로 둔다.
   * 버튼을 누르며 조금 움직인 손가락까지 막으면 iOS 가 click 을 보내지 않는다.
   */
  #grab(event) {
    const touches = this.#touchesOnPhoto(event);
    const isPinching = touches.length > 1;
    const isMoving =
      touches.length === 1 && this.isZoomed && !event.target.closest('button');
    const canGrab =
      (isPinching || isMoving) && this.#isActive() && this.#hasPhoto;
    // held 를 먼저 붙이면 움직이던 사진이 멈출 자리로 튄다
    if (canGrab) this.#show(this.#readPlacement());
    this.#viewer.classList.toggle('held', canGrab);
    this.#grip = canGrab
      ? { ...gripOf(touches), placement: this.#placement, moves: [] }
      : null;
  }

  /** 넓은 화면에서는 사진 옆의 카드에도 손가락이 닿을 수 있다 */
  #touchesOnPhoto({ touches }) {
    return [...touches].filter(({ target }) => this.#viewer.contains(target));
  }

  /** 밀어서 움직이던 중이면 지금 보이는 자리에서 멈춘다. 배율이 바뀌던 중이면 다 바뀐 것으로 본다 */
  #readPlacement() {
    const { transform } = getComputedStyle(this.#roll.currentImage);
    const { a: scale, e: x, f: y } = new DOMMatrix(transform);
    const isScaling = Math.abs(scale - this.#placement.scale) > SCALE_TOLERANCE;
    return isScaling ? this.#placement : { ...this.#placement, x, y };
  }

  #onMove(event) {
    if (this.#grip === null) return;
    if (event.cancelable) event.preventDefault();
    const { center: from, distance: startDistance } = this.#grip;
    const { center: to, distance } = gripOf(this.#touchesOnPhoto(event));
    this.#grip.moves.push({ ...to, time: event.timeStamp });
    const fingers = {
      from: this.#fromCenter(from),
      to: this.#fromCenter(to),
      ratio: startDistance > 0 ? distance / startDistance : 1,
    };
    this.#show(follow(this.#grip.placement, fingers, this.#sizes));
  }

  /** 두 손가락 중 하나만 뗐으면 남은 손가락으로 이어서 옮긴다 */
  #onRelease(event) {
    if (this.#grip === null) return;
    const { moves } = this.#grip;
    this.#grab(event);
    if (this.#grip !== null) return;
    // 동작을 줄인 기기에서는 미끄러지지 않고 순간 이동하므로 손을 뗀 자리에 둔다
    const velocity = prefersReducedMotion()
      ? STILL
      : velocityOf(moves, event.timeStamp);
    this.#show(settle(this.#placement, velocity, this.#sizes));
  }

  #show(placement) {
    const wasZoomed = this.isZoomed;
    if (!wasZoomed) this.#image = this.#roll.currentImage;
    this.#placement = placement;
    this.#viewer.classList.toggle('zoomed', this.isZoomed);
    // 옆으로 넘기던 중에 두 손가락을 벌렸어도 보던 사진이 제자리에 오게 한다
    if (this.isZoomed && !wasZoomed) this.#roll.realign();
    const { scale, x, y } = placement;
    this.#image.style.transform = this.isZoomed
      ? `translate3d(${x}px, ${y}px, 0) scale(${scale})`
      : '';
  }
}
