/** iOS 에만 있는 navigator.standalone 을 흉내 낸다. 홈 화면에서 열었을 때만 true 다 */
export const pretendIos = (page, { isHomeScreenApp }) =>
  page.addInitScript((standalone) => {
    Object.defineProperty(navigator, 'standalone', { value: standalone });
  }, isHomeScreenApp);
