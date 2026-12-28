import { element, setChildren } from '../dom.js';

/** 휴대폰의 하단 바에서 조건 하나를 고르는 버튼. 지금 값을 아이콘 아래에 적는다 */
export class DockItem {
  #node;

  #name;

  #label = element('span');

  /** @param {{ iconNode: SVGElement, name: string }} options */
  constructor(node, { iconNode, name }) {
    this.#node = node;
    this.#name = name;
    setChildren(node, iconNode, this.#label);
  }

  /**
   * @param {string} value
   * @param {boolean} isSelected  사용자가 고른 값이라 강조할지
   * @param {string} [hint]       화면 낭독기로 덧붙여 읽을 안내
   */
  render(value, isSelected, hint) {
    const spokenValue = value === this.#name ? '' : value;
    this.#label.textContent = value;
    const spokenName = `${this.#name} ${spokenValue}`.trim();
    this.#node.setAttribute(
      'aria-label',
      hint ? `${spokenName}, ${hint}` : spokenName,
    );
    this.#node.classList.toggle('selected', isSelected);
  }
}
