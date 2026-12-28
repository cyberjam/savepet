/**
 * 버튼 여러 개를 Tab 한 번으로 지나가고, 방향키로 옮겨 다니게 한다.
 * Tab 으로는 stop 버튼에 도착한다.
 * @param {HTMLElement} node
 * @param {{ stop: HTMLElement, rowLength: number }} options  rowLength 는 위아래 방향키로 건너뛸 버튼 수
 */
export const moveWithArrowKeys = (node, { stop, rowLength }) => {
  const buttons = [...node.querySelectorAll('button')];
  const setStop = (target) =>
    buttons.forEach((each) =>
      each.setAttribute('tabindex', each === target ? 0 : -1),
    );
  const steps = {
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -rowLength,
    ArrowDown: rowLength,
  };
  setStop(stop);
  // 다시 들어올 때는 stop 부터 시작한다. 다른 창에 다녀올 때는 초점이 node 안에 남아 있다
  node.addEventListener('focusout', ({ relatedTarget }) => {
    const isInside = [relatedTarget, document.activeElement].some((target) =>
      node.contains(target),
    );
    if (!isInside) setStop(stop);
  });
  node.addEventListener('keydown', (event) => {
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const index = buttons.indexOf(event.target) + step;
    const last = buttons.length - 1;
    const next = buttons[Math.min(Math.max(index, 0), last)];
    setStop(next);
    next.focus();
  });
};
