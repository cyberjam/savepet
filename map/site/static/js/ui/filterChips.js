import { formatNumber } from '../domain/korean.js';
import { button, element, setChildren } from './dom.js';
import { drawOnChange } from './drawOnChange.js';
import { LIST } from './noticeList/listKind.js';
import { listSpeciesFilters } from './panel/speciesFilters.js';
import { summarizeAnswers } from './panel/statusText.js';

const setLabel = (chip, label, count) =>
  setChildren(
    chip,
    label,
    count > 0 && element('small', '', formatNumber(count)),
  );

/**
 * 하단 바가 없는 화면에서 검색창 아래에 보이는 칩. 동물 종류를 고르거나, 응답한 공고를 다시 본다.
 * 하단 바에는 같은 일을 하는 버튼이 있다(nearbyControls.js).
 */
export class FilterChips {
  #app;

  #container = document.getElementById('filter-chips');

  #answeredChip = button('chip', '', () => this.#app.toggleList(LIST.ANSWERED));

  /** 반경처럼 칩과 무관한 조건이 바뀌면 다시 만들지 않아, 옆으로 넘긴 위치가 유지된다 */
  #drawChips = drawOnChange((content) => this.#replaceChips(content));

  constructor(app) {
    this.#app = app;
  }

  render() {
    this.#drawChips({
      speciesFilters: listSpeciesFilters(this.#app),
      answers: summarizeAnswers(this.#app.finder),
    });
  }

  #replaceChips({ speciesFilters, answers }) {
    const focusedName = this.#findFocusedName();
    setChildren(
      this.#container,
      answers.hasAnswers && this.#renderAnsweredChip(answers),
      ...speciesFilters.map((filter) => this.#createSpeciesChip(filter)),
    );
    this.#restoreFocus(focusedName);
  }

  /** 초점이 있는 칩의 이름. 초점이 다른 곳에 있으면 '' */
  #findFocusedName() {
    const { activeElement } = document;
    return this.#container.contains(activeElement) ? activeElement.name : '';
  }

  /** 칩을 새로 만들면 초점이 사라지므로 같은 이름의 칩으로 되돌린다 */
  #restoreFocus(name) {
    if (!name) return;
    const chip = this.#container.querySelector(`[name="${name}"]`);
    chip?.focus({ preventScroll: true });
  }

  #createSpeciesChip({ value, label, count, isSelected }) {
    const chip = button('chip', '', () => this.#app.setSpecies(value));
    setLabel(chip, label, count);
    chip.name = `species-${value ?? 'all'}`;
    chip.setAttribute('aria-pressed', isSelected);
    return chip;
  }

  /**
   * 옆으로 넘기지 않아도 보이게 맨 앞에 둔다.
   * 목록을 닫으면 초점이 돌아올 자리라 새로 만들지 않는다
   */
  #renderAnsweredChip({ markedCount, vanishedCount }) {
    const chip = this.#answeredChip;
    chip.name = 'answered';
    chip.classList.toggle('needs-check', vanishedCount > 0);
    setLabel(chip, '저장', markedCount);
    return chip;
  }
}
