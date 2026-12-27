import { EVENTS } from '../state/metrics.js';
import { shareMessage } from './shareMessage.js';
import { composeMapMessage } from './shareText.js';

/** 실종 조건이 담긴 현재 주소를 공유한다. 공고는 카드에 있는 버튼으로 공유한다 */
export class ShareButton {
  #app;

  constructor(app, node) {
    this.#app = app;
    node.addEventListener('click', () => this.#share());
  }

  /** 주소를 url 로 따로 넘기면 글을 버리고 주소만 보내는 앱이 있어 글에 붙인다 */
  #share() {
    const { metrics, state } = this.#app;
    metrics.track(EVENTS.SHARE);
    const text = `${composeMapMessage(state)}\n${window.location.href}`;
    return shareMessage(this.#app, text);
  }
}
