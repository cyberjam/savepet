const popoverOf = (toggle) =>
  document.getElementById(toggle.getAttribute('aria-controls'));

/** 선택지가 화면에 나타난 뒤 선택지에 보내는 이벤트 */
export const POPOVER_OPEN = 'popoveropen';

const show = (toggle, isOpen) => {
  toggle.setAttribute('aria-expanded', isOpen);
  popoverOf(toggle).classList.toggle('open', isOpen);
};

/**
 * 하단 바와 '더보기'의 버튼을 누르면 뜨는 선택지. 버튼(.popover-toggle)의 aria-controls 가 선택지의 id 다.
 * 자리가 넉넉한 화면에서는 CSS 가 버튼을 숨기고 선택지를 늘 보여 준다(dock.css, wideScreen.css).
 */
export class Popovers {
  #toggles = [...document.querySelectorAll('.popover-toggle')];

  #openToggle = null;

  #onOpen;

  #doubleTapGuard;

  /**
   * @param {DoubleTapGuard} doubleTapGuard
   * @param {() => void} onOpen  선택지를 띄울 때마다 호출한다
   */
  constructor(doubleTapGuard, onOpen) {
    this.#doubleTapGuard = doubleTapGuard;
    this.#onOpen = onOpen;
    this.#toggles.forEach((toggle) => this.#connect(toggle));
    window.addEventListener('pointerdown', (event) =>
      this.#closeOutside(event),
    );
    // 함께 열려 있는 공고 카드까지 닫히지 않게 먼저 받는다
    window.addEventListener('keydown', (event) => this.#onKeydown(event), {
      capture: true,
    });
    window.addEventListener('resize', () => this.#closeHidden());
  }

  get isOpen() {
    return this.#openToggle !== null;
  }

  close() {
    if (!this.#openToggle) return;
    const toggle = this.#openToggle;
    const popover = popoverOf(toggle);
    // 숨기는 선택지에 초점이 있으면 사라지므로 버튼으로 옮긴다
    if (popover.contains(document.activeElement)) toggle.focus();
    show(toggle, false);
    this.#openToggle = null;
  }

  #connect(toggle) {
    toggle.addEventListener('click', () => {
      const isOpen = toggle === this.#openToggle;
      this.close();
      if (!isOpen) this.#open(toggle);
    });
    // 하나를 고르면 닫는다. 외형 조건은 버튼이 아니라 select 라서 이어서 고를 수 있다.
    // 모양만 바꾸는 버튼(data-keeps-open)을 누르면 그대로 둔다
    // 고른 버튼이 대화상자를 열기 전에 닫아야, 대화상자를 닫을 때 초점이 돌아올 곳이 있다
    popoverOf(toggle).addEventListener(
      'click',
      ({ target }) => {
        if (target.closest('button:not([data-keeps-open])')) this.close();
      },
      { capture: true },
    );
  }

  #open(toggle) {
    this.#openToggle = toggle;
    show(toggle, true);
    // 버튼에서 먼 선택지(tabindex)는 다음 Tab 으로 이어지도록 초점을 옮긴다
    const popover = popoverOf(toggle);
    if (popover.hasAttribute('tabindex')) {
      popover.focus({ preventScroll: true });
    }
    popover.dispatchEvent(new Event(POPOVER_OPEN));
    this.#onOpen();
  }

  #onKeydown(event) {
    if (event.key !== 'Escape' || !this.#openToggle) return;
    event.stopPropagation();
    this.close();
  }

  /** 창을 넓혀 버튼이 사라지면 선택지는 하단 바에 펼쳐진다 */
  #closeHidden() {
    if (this.#openToggle?.offsetWidth === 0) this.close();
  }

  /** 선택지가 줄어들어 두 번째 탭이 바깥에 닿을 수 있다 */
  #closeOutside(event) {
    if (!this.#openToggle || this.#doubleTapGuard.isSecondTap(event)) return;
    const isInside = [this.#openToggle, popoverOf(this.#openToggle)].some(
      (node) => node.contains(event.target),
    );
    if (!isInside) this.close();
  }
}
