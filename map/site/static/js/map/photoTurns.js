/** 한 핀이 움직임을 마친 뒤에 다음 핀이 움직이는 간격 */
const TURN_MS = 1000;

/** 지역 핀의 사진을 한 번에 하나씩 차례로 바꾼다 */
export class PhotoTurns {
  #timer = null;

  #turn = 0;

  #isPaused;

  /** @param {() => boolean} isPaused  다른 것을 보고 있어 사진을 바꾸지 않을 때인지 */
  constructor(isPaused) {
    this.#isPaused = isPaused;
  }

  /** @param {RegionPin[]} pins  바꿀 순서대로 */
  start(pins, delayMs) {
    this.stop();
    if (pins.length === 0) return;
    this.#timer = setTimeout(() => this.#play(pins), delayMs);
  }

  stop() {
    clearTimeout(this.#timer);
  }

  #play(pins) {
    if (!this.#isPaused()) {
      pins[this.#turn % pins.length].turnPhoto();
      this.#turn += 1;
    }
    this.#timer = setTimeout(() => this.#play(pins), TURN_MS);
  }
}
