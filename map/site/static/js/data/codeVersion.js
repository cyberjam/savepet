/** 이 코드가 들어 있는 폴더. 배포한 코드가 바뀌면 폴더 이름도 바뀐다 */
const RUNNING_URL = new URL('../../', import.meta.url).href;
/** 새로고침해도 이전 페이지를 받을 때 무한히 반복하지 않도록 시도한 버전을 적어 둔다 */
const TRIED_KEY = 'danyang-map-tried-version';

/** 저장할 수 없으면 반복을 막을 수 없으므로 새로고침하지 않는다 */
const isFirstTry = (version) => {
  try {
    if (sessionStorage.getItem(TRIED_KEY) === version) return false;
    sessionStorage.setItem(TRIED_KEY, version);
    return true;
  } catch {
    return false;
  }
};

export const isOldCode = ({ staticPath }, runningUrl, baseUrl) =>
  new URL(`${staticPath}/`, baseUrl).href !== runningUrl;

/**
 * 브라우저가 보관한 이전 페이지로 열렸으면 최신 페이지로 새로고침한다.
 * 특히 홈 화면 앱은 새로고침 버튼이 없어 사용자가 직접 바꿀 수 없다.
 * @returns {boolean} 새로고침을 시작했는지
 */
export const reloadIfOld = (buildInfo) => {
  if (!isOldCode(buildInfo, RUNNING_URL, document.baseURI)) return false;
  if (!isFirstTry(buildInfo.staticPath)) return false;
  window.location.reload();
  return true;
};
