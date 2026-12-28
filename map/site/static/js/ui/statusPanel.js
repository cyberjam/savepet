import { formatNumber } from '../domain/korean.js';
import { isMarked } from '../domain/verdict.js';
import { usesDock } from './dockLayout.js';
import { element, setChildren } from './dom.js';
import { drawOnChange } from './drawOnChange.js';
import { icon } from './icons.js';
import { describeNearby, describeOverview } from './panel/headline.js';
import { MarkedNotices } from './panel/markedNotices.js';
import { NearbyControls } from './panel/nearbyControls.js';
import { PanelFold } from './panel/panelFold.js';
import {
  missingConditionText,
  nextActions,
  overviewActions,
  summarizeNearby,
} from './panel/statusText.js';

const START_ICON_SIZE = 16;

/**
 * 화면 아래 현황판.
 * 실종 위치를 지정하기 전에는 신규 공고를, 지정한 뒤에는 인근 공고 수와 다음 행동을 보여 준다.
 */
export class StatusPanel {
  #app;

  #root = document.getElementById('app');

  #node = document.getElementById('status-panel');

  #updateButton = document.getElementById('update-button');

  #title = document.getElementById('panel-title');

  #status = document.getElementById('panel-status');

  #count = document.getElementById('panel-count');

  #lead = document.getElementById('panel-lead');

  /** 실종 위치를 지정하기 전에만 보인다 */
  #startButton = document.getElementById('start-search');

  #drawHeadline = drawOnChange((headline) => {
    const { title, status, count, unit, isRemaining = false } = headline;
    this.#title.textContent = title;
    this.#status.textContent = status;
    const remaining = isRemaining && element('span', '', ' 남음');
    setChildren(
      this.#count,
      formatNumber(count),
      element('small', '', unit, remaining),
    );
  });

  #fold = new PanelFold();

  #renderedPlace = null;

  #renderedMarkCount = 0;

  #markedNotices;

  #nearbyControls;

  constructor(app) {
    this.#app = app;
    this.#markedNotices = new MarkedNotices(app);
    this.#nearbyControls = new NearbyControls(app);
    this.#updateButton.addEventListener('click', () =>
      window.location.reload(),
    );
    this.#startButton.prepend(icon('pin', START_ICON_SIZE));
    this.#startButton.addEventListener('click', () => app.searchBox.focus());
    this.#publishHeight();
  }

  /** 지역 핀을 보여 주는 동안에만 확대하라고 안내한다 */
  showZoomHint(isShown) {
    this.#lead.hidden = !isShown;
  }

  fold() {
    this.#fold.fold();
  }

  unfold() {
    this.#fold.unfold();
  }

  /** 하단 바에 가리지 않게 지도를 맞추려면 먼저 본래 높이로 되돌려야 한다 */
  restoreDock() {
    this.#fold.restoreDock();
  }

  /** 지도가 멈췄을 때 */
  settle() {
    this.#fold.settle();
  }

  render() {
    const { state } = this.#app;
    const hasPlace = state.place !== null;
    this.#root.classList.toggle('has-place', hasPlace);
    this.#root.classList.toggle('has-dock', usesDock(state));
    this.#unfoldForNews();
    this.#updateButton.hidden = !this.#app.hasUpdate;
    this.#markedNotices.render();
    this.#startButton.hidden = hasPlace;
    if (hasPlace) this.#renderNearby();
    else this.#renderOverview();
  }

  /** 접어 둔 현황판도 실종 위치가 바뀌거나 후보와 보류가 늘면 펼친다. 접혀 있으면 어디에 저장됐는지 알 수 없다 */
  #unfoldForNews() {
    const { place, verdicts } = this.#app.state;
    const markCount = Object.values(verdicts).filter(isMarked).length;
    const isNewPlace = place !== this.#renderedPlace;
    const isNewlyMarked = markCount > this.#renderedMarkCount;
    if (isNewPlace || isNewlyMarked) this.#fold.unfold();
    this.#renderedPlace = place;
    this.#renderedMarkCount = markCount;
  }

  #renderNearby() {
    const nearby = summarizeNearby(this.#app);
    this.#drawHeadline(describeNearby(nearby));
    this.#nearbyControls.render({
      question: missingConditionText(this.#app.state),
      actions: nextActions(nearby),
    });
  }

  #renderOverview() {
    const headline = describeOverview(this.#app);
    this.#drawHeadline(headline);
    if (usesDock(this.#app.state)) {
      const actions = overviewActions(headline.count);
      this.#nearbyControls.render({ question: '', actions });
    } else {
      this.#nearbyControls.hide();
    }
  }

  /** 지도 위의 버튼과 출처를 현황판 위로 띄울 수 있게 높이를 CSS 변수로 알린다 */
  #publishHeight() {
    const { style } = this.#root;
    const observer = new ResizeObserver(() =>
      style.setProperty('--panel-height', `${this.#node.offsetHeight}px`),
    );
    observer.observe(this.#node);
  }
}
