import { isSamePosition } from '../domain/place.js';
import { isKnownAddress, rememberAddress } from '../state/knownAddresses.js';
import {
  fromShareHash,
  hasSameSearch,
  readNoticeId,
  toNoticeHash,
  toShareHash,
} from '../state/shareLink.js';
import {
  addSharedCandidates,
  applySharedSearch,
} from '../state/transitions.js';
import { isHomeScreenApp, isIos } from './homeScreen.js';
import { describeAppliedLink, describeKeptSearch } from './linkText.js';

/**
 * 주소에 실종 조건과 우리 아이 후보를 담고, 주소에 담긴 조건으로 화면을 연다.
 * 그래서 북마크, 홈 화면 추가, 링크 공유로 같은 화면이 열린다.
 */
export class AddressBar {
  #app;

  #store;

  /** 마지막으로 연 링크. 검색 범위를 받는 사이에 다른 링크를 열면 앞의 것을 버린다 */
  #latestHash = '';

  constructor(app, store) {
    this.#app = app;
    this.#store = store;
  }

  /**
   * iOS 홈 화면 앱은 늘 추가할 때의 주소로 열린다. 연 적이 있는 주소면 저장된 조건이 더 최근이다.
   * 처음 여는 주소면 이전 기록이 남아 있어도 새로 추가한 앱이다.
   */
  get #isReopenedApp() {
    return (
      isIos() &&
      isHomeScreenApp() &&
      isKnownAddress(this.#store.state, window.location.hash)
    );
  }

  /**
   * 지금 조건을 담은 주소로 바꾼다. 공유받은 공고를 보는 동안에는 메신저의 브라우저에서
   * 다른 브라우저로 옮겨도 같은 공고가 열리게 그 공고의 주소를 둔다.
   */
  write() {
    const { pathname, search, hash } = window.location;
    const { sharedNoticeId } = this.#app.sheet;
    const address =
      pathname +
      (sharedNoticeId
        ? toNoticeHash(sharedNoticeId)
        : toShareHash(this.#store.state));
    // Safari 는 방문 기록을 30초에 100번 넘게 고치면 오류를 낸다
    if (address === pathname + search + hash) return;
    window.history.replaceState(window.history.state, '', address);
  }

  /**
   * 사이트를 처음 열 때 주소에 담긴 조건을 적용한다
   * @returns {string|null}  공유받은 공고의 id. 지도를 맞춘 뒤에 열어야 해서 돌려준다
   */
  openFirst() {
    const { hash } = window.location;
    if (this.#isReopenedApp) {
      this.#remember(hash);
      return null;
    }
    const noticeId = readNoticeId(hash);
    if (noticeId) {
      this.#remember(hash);
      return noticeId;
    }
    this.#open(hash, { isOwnAddress: this.#app.backButton.isReopenedTab });
    return null;
  }

  /** 사이트를 연 채 주소창에 링크를 붙여 넣었거나, 그 뒤에 뒤로 가기로 돌아왔을 때 */
  watch() {
    let isOwnAddress = false;
    // hashchange 보다 먼저 온다. BackButton 이 남긴 표시가 있으면 돌아온 주소다
    window.addEventListener('popstate', ({ state }) => {
      isOwnAddress = state !== null;
    });
    window.addEventListener('hashchange', async () => {
      const { hash } = window.location;
      const options = { isOwnAddress };
      this.#latestHash = hash;
      const noticeId = readNoticeId(hash);
      if (noticeId) {
        this.#app.openSharedNotice(noticeId);
        return;
      }
      await this.#loadSearchArea(hash);
      if (this.#latestHash !== hash) return;
      const previous = this.#store.state;
      this.#open(hash, options);
      if (hasSameSearch(this.#store.state, previous)) return;
      this.#app.flyToSearchArea();
    });
  }

  /** 링크의 위치가 지금과 같으면 받지 않는다. 화면을 다시 그리지 않은 채 범위만 달라진다 */
  async #loadSearchArea(hash) {
    const place = fromShareHash(hash)?.place;
    if (!place || isSamePosition(this.#store.state.place, place)) return;
    await this.#app.catalog.searchAreas.load(place);
  }

  /**
   * 이 기기에서 쓰거나 연 적이 있는 주소는 새로 받은 링크가 아니라 북마크로 보고,
   * 그 뒤에 바꾼 조건을 유지한다. 이 탭이 쓴 주소(isOwnAddress)면 알리지 않고 그 조건으로 되돌린다.
   */
  #open(hash, { isOwnAddress }) {
    const shared = fromShareHash(hash);
    if (!shared) return;
    const { catalog } = this.#app;
    const { state } = this.#store;
    const searchChanges = applySharedSearch(catalog, state, shared);
    if (isOwnAddress) this.#return(searchChanges);
    else if (isKnownAddress(state, hash)) this.#offer(searchChanges);
    else {
      this.#apply({
        ...searchChanges,
        ...addSharedCandidates(catalog, state, shared.candidateIds),
      });
    }
    // 링크를 적용한 뒤에 기억해야, 되돌리기를 누른 사용자가 같은 링크를 다시 열 수 있다
    this.#remember(hash);
  }

  #remember(hash) {
    this.#store.record(rememberAddress(this.#store.state, hash));
  }

  /** 다른 탭이 저장한 조건으로 열렸으면 이 탭의 조건으로 되돌린다 */
  #return(searchChanges) {
    const { state } = this.#store;
    if (hasSameSearch(state, { ...state, ...searchChanges })) return;
    this.#store.update(searchChanges);
  }

  /** 북마크에 담긴 조건이 저장된 조건과 다르면 알리고, 원하면 북마크의 조건으로 바꾼다 */
  #offer(searchChanges) {
    const { state } = this.#store;
    const message = describeKeptSearch(state, { ...state, ...searchChanges });
    if (!message) return;
    this.#app.toast(message, {
      label: '링크 조건 적용',
      onSelect: () => {
        this.#apply(searchChanges);
        this.#app.flyToSearchArea();
      },
    });
  }

  #apply(changes) {
    const { state } = this.#store;
    const message = describeAppliedLink(state, { ...state, ...changes });
    if (message) this.#app.applyLink(changes, message);
  }
}
