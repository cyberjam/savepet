import { LARGEST_RADIUS_KM, RADIUS_STEPS_KM } from '../../config.js';
import { countAppearance } from '../../domain/appearance.js';
import { SPECIES_LABEL } from '../../domain/notice.js';
import { ChoiceGroup } from './choiceGroup.js';
import { DockItem } from './dockItem.js';
import { element } from '../dom.js';
import { icon } from '../icons.js';
import { LostDaySelect } from './lostDaySelect.js';
import { SPECIES_CHOICES } from './speciesChoices.js';
import { SpeciesIcon } from './speciesIcon.js';
import {
  ACTION,
  missingConditionText,
  nextActions,
  rejectedLabel,
} from './statusText.js';

/** 폭을 아끼려고 단위는 마지막 버튼에만 붙인다 */
const RADIUS_CHOICES = RADIUS_STEPS_KM.map((radiusKm) => ({
  value: radiusKm,
  label: radiusKm === LARGEST_RADIUS_KM ? `${radiusKm}km` : `${radiusKm}`,
  spokenLabel: `${radiusKm}킬로미터`,
}));

const PHONE_ICON_SIZE = 18;

/** 실종 위치를 지정한 뒤의 조건 선택과 다음 행동 */
export class NearbyControls {
  #app;

  #node = document.getElementById('nearby-controls');

  #question = document.getElementById('condition-question');

  #primaryButton = document.getElementById('primary-action');

  #secondaryButton = document.getElementById('secondary-action');

  /** 하단 바가 있는 화면에서만 보인다. 다른 화면에서는 조건 칩 앞에 있다(filterChips.js) */
  #rejectedButton = document.getElementById('rejected-button');

  /** 지금 버튼에 연결된 동작. nextActions 의 결과 */
  #actions;

  #speciesChoices;

  #radiusChoices;

  #lostDaySelect;

  #speciesIcon = new SpeciesIcon();

  /** 넓은 화면의 하단 바는 종류 버튼을 펼쳐 놓아 아이콘이 따로 있다 */
  #wideSpeciesIcon = new SpeciesIcon();

  #speciesItem = new DockItem(document.getElementById('species-toggle'), {
    iconNode: this.#speciesIcon.node,
    name: '종류',
  });

  #radiusItem = new DockItem(document.getElementById('radius-toggle'), {
    iconNode: icon('range'),
    name: '반경',
  });

  #featuresItem = new DockItem(document.getElementById('features-toggle'), {
    iconNode: icon('features'),
    name: '특징',
  });

  constructor(app) {
    this.#app = app;
    this.#speciesChoices = new ChoiceGroup(
      document.getElementById('species-choices'),
      {
        iconNode: this.#wideSpeciesIcon.node,
        choices: SPECIES_CHOICES,
        onSelect: (species) => app.toggleSpecies(species),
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
    this.#lostDaySelect = new LostDaySelect(app);
    this.#primaryButton.addEventListener('click', () =>
      this.#run(this.#actions.primary),
    );
    this.#secondaryButton.addEventListener('click', () =>
      this.#run(this.#actions.secondary),
    );
    this.#rejectedButton.addEventListener('click', () => app.openRejected());
  }

  hide() {
    this.#node.hidden = true;
  }

  /** @param {object} nearby  summarizeNearby 의 결과 */
  render(nearby) {
    const { state, finder } = this.#app;
    this.#node.hidden = false;
    this.#renderQuestion(missingConditionText(state));
    this.#speciesChoices.render(state.species);
    this.#speciesIcon.render(state.species);
    this.#wideSpeciesIcon.render(state.species);
    this.#radiusChoices.render(state.radiusKm);
    this.#lostDaySelect.render();
    this.#renderDockItems(state);
    this.#renderActions(nextActions(nearby));
    this.#renderRejected(finder.rejected().length);
  }

  #renderRejected(count) {
    this.#rejectedButton.hidden = count === 0;
    this.#rejectedButton.textContent = rejectedLabel(count);
  }

  #renderDockItems({ species, radiusKm, appearance }) {
    const featureCount = countAppearance(appearance);
    this.#speciesItem.render(SPECIES_LABEL[species] ?? '');
    this.#radiusItem.render(`${radiusKm}km`);
    this.#featuresItem.render(featureCount > 0 ? `${featureCount}개` : '');
  }

  /** 하단 바에서는 마리 수나 전화 아이콘을 함께 보여 준다(dock.css) */
  #renderPrimary({ type, label, count }) {
    const { classList, dataset } = this.#primaryButton;
    const opensGuide = type === ACTION.GUIDE;
    classList.toggle('opens-guide', opensGuide);
    if (opensGuide) {
      delete dataset.count;
      this.#primaryButton.replaceChildren(
        icon('phone', PHONE_ICON_SIZE),
        element('span', '', label),
      );
    } else {
      dataset.count = count;
      this.#primaryButton.textContent = label;
    }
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
    else this.#app.openNearby();
  }

  #renderQuestion(question) {
    this.#question.textContent = question;
    this.#question.hidden = question === '';
  }
}
