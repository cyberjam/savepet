import { button, setChildren } from '../dom.js';
import { icon } from '../icons.js';

const createChoiceButton = ({ value, label, spokenLabel }, onSelect) => {
  const node = button('', label, () => onSelect(value));
  if (spokenLabel) node.setAttribute('aria-label', spokenLabel);
  return node;
};

/** 여러 값 중 하나를 고르는 버튼 묶음 */
export class ChoiceGroup {
  #buttons;

  /**
   * @param {HTMLElement} container
   * @param {object} options
   * @param {string} options.iconName  넓은 화면의 하단 바에서만 보인다(wideScreen.css)
   * @param {{ value, label: string, spokenLabel?: string }[]} options.choices
   * @param {(value) => void} options.onSelect
   */
  constructor(container, { iconName, choices, onSelect }) {
    this.#buttons = choices.map((choice) => ({
      value: choice.value,
      node: createChoiceButton(choice, onSelect),
    }));
    const nodes = this.#buttons.map(({ node }) => node);
    setChildren(container, icon(iconName), ...nodes);
  }

  /** 선택된 값을 표시한다 */
  render(selectedValue) {
    this.#buttons.forEach(({ value, node }) =>
      node.setAttribute('aria-pressed', value === selectedValue),
    );
  }
}
