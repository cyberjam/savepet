/** 하단 바를 쓰는 화면을 구분한다. 모양은 #app.has-dock 으로 정한다(dock.css) */

/** CSS 의 휴대폰 구분과 같다(dockPhone.css) */
const phone = window.matchMedia('(max-width: 819px) and (min-height: 521px)');

export const isPhone = () => phone.matches;

/** 휴대폰은 처음부터, 그 밖의 화면은 실종 위치를 지정한 뒤에 하단 바를 쓴다 */
export const usesDock = ({ place }) => place !== null || isPhone();

export const onDockLayoutChange = (listener) =>
  phone.addEventListener('change', () => listener());
