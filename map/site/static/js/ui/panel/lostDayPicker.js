import { element, setChildren } from '../dom.js';
import { drawOnChange } from '../drawOnChange.js';
import { icon } from '../icons.js';
import { POPOVER_OPEN } from '../popovers.js';
import {
  describeElapsed,
  listLostDayOptions,
  lostDayLabel,
} from './lostDayOptions.js';
import { createCalendar, createDayStrip } from './lostDayViews.js';

const ARROW_SIZE = 16;

/** 실종일 버튼과 선택지. 날짜 띠로 열리고, 달력 버튼을 누르면 달력으로 바뀐다 */
export class LostDayPicker {
  #app;

  #button = document.getElementById('lost-day');

  #label = element('span');

  #choices = document.getElementById('lost-day-choices');

  #elapsed = document.getElementById('lost-day-elapsed');

  #calendarToggle = document.getElementById('calendar-toggle');

  #view = document.getElementById('lost-day-view');

  #isCalendar = false;

  /** 내용이 같으면 그대로 두어, 옆으로 넘긴 위치가 유지된다 */
  #drawView = drawOnChange(({ isCalendar, options }) => {
    const create = isCalendar ? createCalendar : createDayStrip;
    setChildren(
      this.#view,
      create(options, (option) => this.#select(option)),
    );
  });

  constructor(app) {
    this.#app = app;
    setChildren(
      this.#button,
      icon('calendar'),
      this.#label,
      icon('down', ARROW_SIZE),
    );
    this.#calendarToggle.append(icon('calendar'));
    this.#calendarToggle.addEventListener('click', () => {
      this.#showCalendar(!this.#isCalendar);
    });
    this.#choices.addEventListener(POPOVER_OPEN, () =>
      this.#showCalendar(false),
    );
  }

  render() {
    const { state } = this.#app;
    const label = lostDayLabel(state);
    const shortLabel = label.replace(/ 실종$/, '');
    const isSelected = state.lostDay !== '';
    this.#button.classList.toggle('selected', isSelected);
    this.#button.setAttribute(
      'aria-label',
      isSelected ? `실종일 ${shortLabel}` : label,
    );
    // 하단 바에서는 짧은 문구만 보인다. 어느 쪽을 보일지는 CSS 가 정한다
    setChildren(
      this.#label,
      element('span', 'wide-label', label),
      element('span', 'short-label', shortLabel),
    );
    this.#renderView();
  }

  #select(option) {
    this.#app.doubleTapGuard.start();
    this.#app.setLostDay(option);
  }

  #renderView() {
    const { state, catalog } = this.#app;
    this.#elapsed.textContent = describeElapsed(state);
    this.#drawView({
      isCalendar: this.#isCalendar,
      options: listLostDayOptions(catalog.meta, state),
    });
  }

  /** 누른 자리에 날짜가 놓이므로, 두 번 탭해도 그 날짜가 선택되지 않게 한다 */
  #showCalendar(isCalendar) {
    this.#app.doubleTapGuard.start();
    this.#isCalendar = isCalendar;
    this.#calendarToggle.setAttribute('aria-pressed', isCalendar);
    this.#renderView();
    if (isCalendar) this.#scrollCalendar();
    else this.#scrollStrip();
  }

  /** 선택한 날짜를 띠의 가운데에 둔다. 선택하지 않았으면 오늘이 있는 맨 앞을 보여 준다 */
  #scrollStrip() {
    const strip = this.#view.firstElementChild;
    const selected = strip.querySelector('[aria-pressed="true"]');
    const { offsetLeft = 0, offsetWidth = 0 } = selected ?? {};
    strip.scrollLeft = offsetLeft - (strip.clientWidth - offsetWidth) / 2;
  }

  /** 선택한 날짜를 달력의 가운데에 둔다. 선택하지 않았으면 오늘이 있는 맨 아래를 보여 준다 */
  #scrollCalendar() {
    const calendar = this.#view.querySelector('.calendar');
    const selected = calendar.querySelector('[aria-pressed="true"]');
    const { offsetTop, offsetHeight } = selected ?? calendar.lastElementChild;
    calendar.scrollTop = offsetTop - (calendar.clientHeight - offsetHeight) / 2;
  }
}
