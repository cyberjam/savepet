/** 두 손가락으로 벌려 화면 전체를 확대한 상태. 크게 본 사진은 사진만 확대한다(photoZoom.js) */

/** 확대를 되돌려도 배율이 정확히 1 이 되지 않을 수 있어 여유를 둔다 */
const MIN_ZOOMED_SCALE = 1.01;

export const isPageZoomed = () =>
  window.visualViewport.scale > MIN_ZOOMED_SCALE;

/** @param {(isZoomed: boolean) => void} onChange  확대 배율이 바뀔 때마다 호출한다 */
export const watchPageZoom = (onChange) =>
  window.visualViewport.addEventListener('resize', () =>
    onChange(isPageZoomed()),
  );

/**
 * 화면 전체를 확대한 채 크게 본 사진을 화면 중 보이는 부분에 맞춘다. 그러지 않으면 닫기 버튼이 보이지 않을 수 있다.
 * @param {HTMLElement} photo
 * @returns {() => void}  사진을 닫을 때 되돌리는 함수
 */
export const fitToZoomedPage = (photo) => {
  if (!isPageZoomed()) return () => {};
  const { visualViewport } = window;
  const listening = new AbortController();
  const fit = () => {
    if (!isPageZoomed()) {
      photo.removeAttribute('style');
      return;
    }
    const { offsetLeft, offsetTop, width, height } = visualViewport;
    const frame = { left: offsetLeft, top: offsetTop, width, height };
    Object.entries(frame).forEach(([name, length]) =>
      photo.style.setProperty(name, `${length}px`),
    );
  };
  ['resize', 'scroll'].forEach((type) =>
    visualViewport.addEventListener(type, fit, { signal: listening.signal }),
  );
  fit();
  return () => {
    listening.abort();
    photo.removeAttribute('style');
  };
};

/**
 * 지도는 손가락 동작을 모두 직접 처리하므로, 확대한 채 카드를 닫으면 화면을 원래 크기로 되돌릴 수 없다.
 * 확대한 동안에는 카드 밖의 터치를 지도에 전달하지 않고, 브라우저가 화면을 옮기고 축소하게 한다.
 * @param {HTMLElement} sheet
 */
export const keepZoomedTouchFromMap = (sheet) => {
  const onTouchStart = (event) => {
    if (isPageZoomed() && !sheet.contains(event.target)) {
      event.stopPropagation();
    }
  };
  window.addEventListener('touchstart', onTouchStart, {
    capture: true,
    passive: true,
  });
};
