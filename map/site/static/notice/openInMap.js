/** 공유받은 공고를 지도에서 연다. 공고별 공유 페이지와, 공고가 내려간 뒤 대신 열리는 404.html 이 쓴다 */
const NOTICE_PATH = /\/notice\/(\d{15})(\.html)?$/;

const [, noticeId] = window.location.pathname.match(NOTICE_PATH) ?? [];

// 뒤로 가기로 이 페이지에 돌아와 다시 지도로 넘어가지 않게, 방문 기록을 남기지 않는다
if (noticeId) {
  window.location.replace(
    new URL(`../../#notice=${noticeId}`, import.meta.url),
  );
}
