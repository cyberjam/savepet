import { LARGEST_RADIUS_KM, RADIUS_STEPS_KM } from '../../config.js';
import { formatNumber } from '../../domain/korean.js';
import { SPECIES_LABEL } from '../../domain/notice.js';
import { nextRadius } from '../../domain/searchRadius.js';
import { ChoiceGroup } from './choiceGroup.js';
import { DockItem } from './dockItem.js';
import { element } from '../dom.js';
import { icon } from '../icons.js';
import { LIST } from '../noticeList/listKind.js';
import { LostDayPicker } from './lostDayPicker.js';
import { nextSpecies, SPECIES_CHOICES } from './speciesChoices.js';
import { SpeciesIcon } from './speciesIcon.js';
import {
  ACTION,
  badgeText,
  describeAnswers,
  summarizeAnswers,
} from './statusText.js';

/** 폭을 아끼려고 단위는 마지막 버튼에만 붙인다 */
const RADIUS_CHOICES = RADIUS_STEPS_KM.map((radiusKm) => ({
  value: radiusKm,
  label: radiusKm === LARGEST_RADIUS_KM ? `${radiusKm}km` : `${radiusKm}`,
  spokenLabel: `${radiusKm}킬로미터`,
}));

const ACTION_ICONS = {
  [ACTION.REVIEW]: 'notice',
  [ACTION.WIDEN]: 'range',
  [ACTION.GUIDE]: 'phone',
};

const ACTION_ICON_SIZE = 20;

/** 버튼의 아이콘 위에 얹는 수. 0 이거나 없으면 지운다(dock.css) */
const showBadge = (button, count) => {
  const { dataset } = button;
  if (count > 0) dataset.badge = badgeText(count);
  else delete dataset.badge;
};

/** 조건 선택과 다음 행동. 휴대폰에서는 실종 위치를 지정하기 전에도 하단 바로 보여 준다(dockLayout.js) */
export class NearbyControls {
  #app;

  #node = document.getElementById('nearby-controls');

  #question = document.getElementById('condition-question');

  #primaryButton = document.getElementById('primary-action');

  #secondaryButton = document.getElementById('secondary-action');

  /** 지금 버튼에 연결된 동작. nextActions 나 overviewActions 의 결과 */
  #actions;

  #speciesChoices;

  #radiusChoices;

  #lostDayPicker;

  #speciesIcon = new SpeciesIcon();

  /** 넓은 화면의 하단 바는 종류 버튼을 펼쳐 놓아 아이콘이 따로 있다 */
  #wideSpeciesIcon = new SpeciesIcon();

  #speciesButton = document.getElementById('species-toggle');

  #speciesItem = new DockItem(this.#speciesButton, {
    iconNode: this.#speciesIcon.node,
    name: '종류',
  });

  /** 실종 위치를 지정하기 전에는 반경 버튼 자리에 보인다 */
  #placeButton = document.getElementById('place-button');

  #placeItem = new DockItem(this.#placeButton, {
    iconNode: icon('pin'),
    name: '위치',
  });

  /** 휴대폰의 하단 바에서는 누를 때마다 반경이 한 단계씩 커진다 */
  #radiusButton = document.getElementById('radius-button');

  #radiusItem = new DockItem(this.#radiusButton, {
    iconNode: icon('range'),
    name: '반경',
  });

  /** 응답한 공고를 다시 본다. 하단 바가 없는 화면에서는 조건 칩 앞에 있다(filterChips.js) */
  #answeredButton = document.getElementById('answered-button');

  #answeredItem = new DockItem(this.#answeredButton, {
    iconNode: icon('bookmark'),
    name: '저장',
  });

  constructor(app) {
    this.#app = app;
    this.#speciesChoices = new ChoiceGroup(
      document.getElementById('species-choices'),
      {
        iconNode: this.#wideSpeciesIcon.node,
        choices: SPECIES_CHOICES,
        onSelect: (species) => this.#toggleSpecies(species),
      },
    );
    this.#radiusChoices = new ChoiceGroup(
      document.getElementById('radius-choices'),
      {
        iconNode: icon('range'),
        choices: RADIUS_CHOICES,
        onSelect: (radiusKm) => app.setRadius(radiusKm),
      },
    );
    this.#lostDayPicker = new LostDayPicker(app);
    this.#connectButtons();
  }

  #connectButtons() {
    const onClick = (button, action) =>
      button.addEventListener('click', () => action());
    onClick(this.#speciesButton, () =>
      this.#app.setSpecies(nextSpecies(this.#app.state.species)),
    );
    onClick(this.#placeButton, () => this.#app.searchBox.focus());
    onClick(this.#radiusButton, () =>
      this.#app.setRadius(nextRadius(this.#app.state.radiusKm)),
    );
    onClick(this.#primaryButton, () => this.#run(this.#actions.primary));
    onClick(this.#secondaryButton, () => this.#run(this.#actions.secondary));
    onClick(this.#answeredButton, () => this.#app.toggleList(LIST.ANSWERED));
  }

  hide() {
    this.#node.hidden = true;
  }

  /**
   * @param {object} options
   * @param {string} options.question  고르지 않은 조건을 묻는 말. 없으면 ''
   * @param {object} options.actions   nextActions 나 overviewActions 의 결과
   */
  render({ question, actions }) {
    const { state, finder } = this.#app;
    this.#node.hidden = false;
    this.#renderQuestion(question);
    this.#speciesChoices.render(state.species);
    this.#speciesIcon.render(state.species);
    this.#wideSpeciesIcon.render(state.species);
    this.#radiusChoices.render(state.radiusKm);
    this.#lostDayPicker.render();
    this.#renderDockItems(state);
    this.#renderActions(actions);
    this.#renderAnswered(summarizeAnswers(finder));
  }

  /** 선택된 종류를 다시 누르면 선택을 해제한다 */
  #toggleSpecies(selected) {
    const { species } = this.#app.state;
    this.#app.setSpecies(species === selected ? null : selected);
  }

  #renderAnswered(answers) {
    const { markedCount, vanishedCount } = answers;
    this.#answeredItem.render('저장', false, describeAnswers(answers));
    this.#answeredButton.classList.toggle('needs-check', vanishedCount > 0);
    showBadge(this.#answeredButton, markedCount);
  }

  #renderDockItems({ place, species, radiusKm }) {
    this.#speciesItem.render(
      SPECIES_LABEL[species] ?? '전체',
      species !== null,
    );
    this.#radiusButton.hidden = place === null;
    this.#radiusItem.render(`${radiusKm}km`, false);
    this.#placeButton.hidden = place !== null;
    this.#placeItem.render('위치', false, '실종 위치 검색');
  }

  /** 하단 바에서는 아이콘과 마리 수를 함께 보여 준다(dock.css, wideScreen.css) */
  #renderPrimary({ type, label, shortLabel, count }) {
    const { classList, dataset } = this.#primaryButton;
    classList.toggle('opens-guide', type === ACTION.GUIDE);
    dataset.shortLabel = shortLabel;
    if (count === undefined) delete dataset.count;
    else dataset.count = formatNumber(count);
    showBadge(this.#primaryButton, count);
    this.#primaryButton.setAttribute(
      'aria-label',
      count === undefined ? label : `${label}, ${count}마리`,
    );
    this.#primaryButton.replaceChildren(
      icon(ACTION_ICONS[type], ACTION_ICON_SIZE),
      element('span', '', label),
    );
  }

  #renderActions(actions) {
    const { primary, secondary } = actions;
    this.#actions = actions;
    this.#renderPrimary(primary);
    this.#secondaryButton.hidden = secondary === null;
    if (secondary) {
      this.#secondaryButton.textContent = secondary.label;
      // 하단 바가 있는 화면에서는 '더보기'에 같은 버튼이 있어 숨긴다(dock.css)
      this.#secondaryButton.classList.toggle(
        'opens-guide',
        secondary.type === ACTION.GUIDE,
      );
    }
  }

  #run({ type, radiusKm }) {
    if (type === ACTION.GUIDE) this.#app.openGuide();
    else if (type === ACTION.WIDEN) this.#app.setRadius(radiusKm);
    else this.#app.toggleList(LIST.SEARCHED);
  }

  #renderQuestion(question) {
    this.#question.textContent = question;
    this.#question.hidden = question === '';
  }
}
