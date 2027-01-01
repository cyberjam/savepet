/** 목록이 지도를 모두 덮은 동안, 보이지 않는 핀을 키보드나 화면 낭독기로 누르지 못하게 한다 */

/** 이 클래스가 있으면 목록을 가리고 지도를 보여 준다(noticeList.css) */
const MAP_SHOWN_CLASSES = ['sheet-open', 'searching'];

/**
 * @param {HTMLElement} list  닫혀 있으면 폭이 0 이다
 * @param {HTMLElement} root  화면 전체를 차지하고, 열린 화면을 클래스로 나타내는 요소
 */
export const blockCoveredMap = (list, root) => {
  const map = document.getElementById('map');
  let wasCovered = false;
  const update = () => {
    const isShown = MAP_SHOWN_CLASSES.some((it) => root.classList.contains(it));
    const isCovered = !isShown && list.offsetWidth === root.offsetWidth;
    // 크게 본 사진이 막아 둔 지도(coveredPage.js)를 풀지 않는다
    if (isCovered === wasCovered) return;
    wasCovered = isCovered;
    map.toggleAttribute('inert', isCovered);
  };
  new MutationObserver(update).observe(root, { attributeFilter: ['class'] });
  window.addEventListener('resize', update);
};
