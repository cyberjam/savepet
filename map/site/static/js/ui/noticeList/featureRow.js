import { criteriaFor } from '../../domain/appearance.js';
import { button, element, setChildren } from '../dom.js';

const COLOR = 'color';

/** 누를 때마다 다음 값을 고르고, 마지막 값에서는 선택을 해제한다 */
const nextValue = (options, value) => {
  const values = ['', ...options.map((option) => option.value)];
  return values[(values.indexOf(value) + 1) % values.length];
};

/** 색상 하나. 다시 누르면 선택을 해제한다 */
const createDot = ({ value, label }, { isSelected, onSelect }) => {
  const dot = button('color-dot', '', () => onSelect(isSelected ? '' : value));
  dot.name = `${COLOR}-${value}`;
  dot.setAttribute('aria-label', label);
  dot.setAttribute('aria-pressed', isSelected);
  dot.title = label;
  return dot;
};

const createDots = ({ options }, { value, onSelect }) =>
  element(
    'div',
    'color-dots',
    ...options.map((option) =>
      createDot(option, { isSelected: option.value === value, onSelect }),
    ),
  );

const createCycleButton = ({ name, label, options }, { value, onSelect }) => {
  const selected = options.find((option) => option.value === value);
  const node = button(
    selected ? 'feature selected' : 'feature',
    selected ? selected.label : label,
    () => onSelect(nextValue(options, value)),
  );
  node.name = name;
  node.setAttribute(
    'aria-label',
    `${label} ${selected?.label ?? '선택 안 함'}`,
  );
  return node;
};

/** 우리 아이의 특징을 고르는 줄. 고르면 비슷한 공고부터 보여 준다(searchedList.js) */
export class FeatureRow {
  #app;

  node = element('div', 'feature-row');

  constructor(app) {
    this.#app = app;
    this.node.setAttribute('role', 'group');
    this.node.setAttribute('aria-label', '우리 아이 특징');
  }

  render() {
    const { species } = this.#app.state;
    const focusedName = this.node.contains(document.activeElement)
      ? document.activeElement.name
      : '';
    setChildren(
      this.node,
      ...criteriaFor(species).map((criterion) =>
        this.#createControl(criterion),
      ),
    );
    // 버튼을 새로 만들면 초점이 사라지므로 같은 버튼으로 되돌린다
    this.node
      .querySelector(`[name="${focusedName}"]`)
      ?.focus({ preventScroll: true });
  }

  #createControl(criterion) {
    const { name } = criterion;
    const selection = {
      value: this.#app.state.appearance[name],
      onSelect: (value) => this.#app.setAppearance({ [name]: value }),
    };
    return name === COLOR
      ? createDots(criterion, selection)
      : createCycleButton(criterion, selection);
  }
}
