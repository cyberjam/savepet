import { UpdateChecker } from './data/updateChecker.js';
import { DataCoverage } from './domain/dataCoverage.js';
import { formatMonthDay, today } from './domain/dates.js';
import { NoticeFinder } from './domain/noticeFinder.js';
import { VERDICT } from './domain/verdict.js';
import { LostMarker } from './map/lostMarker.js';
import { MapView } from './map/mapView.js';
import { PinLayer } from './map/pinLayer.js';
import { ZoomSteps } from './map/zoomSteps.js';
import { EVENTS } from './state/metrics.js';
import {
  acknowledgeNotice,
  answerNotice,
  clearPlace,
  clearRejected,
  recordVerdict,
  resumeVisit,
  selectLostDay,
  selectPlace,
  selectRadius,
  selectSpecies,
} from './state/transitions.js';
import { AboutDialog } from './ui/aboutDialog.js';
import { AddressBar } from './ui/addressBar.js';
import { ANSWERED_TEXT } from './ui/answeredText.js';
import { BackButton } from './ui/backButton.js';
import { onDockLayoutChange } from './ui/dockLayout.js';
import { copyText } from './ui/dom.js';
import { DoubleTapGuard } from './ui/doubleTapGuard.js';
import { FilterChips } from './ui/filterChips.js';
import { isHomeScreenApp } from './ui/homeScreen.js';
import { describeOrder } from './ui/noticeList/listText.js';
import { NoticeList } from './ui/noticeList/noticeList.js';
import { Popovers } from './ui/popovers.js';
import { SearchBox } from './ui/searchBox.js';
import { ShareButton } from './ui/shareButton.js';
import { Sheet } from './ui/sheet/sheet.js';
import { StatusPanel } from './ui/statusPanel.js';
import { Toast } from './ui/toast.js';
import { ZoomButtons } from './ui/zoomButtons.js';

/** 돌아온 지 이보다 오래 지났으면 이미 사용 중일 수 있어 저절로 새로고침하지 않는다 */
const RETURN_MS = 3000;

const byId = (id) => document.getElementById(id);

/**
 * 화면 요소를 연결하고 사용자 동작을 처리한다.
 * 실종 조건과 공고별 응답은 이 클래스의 메서드로만 바꾸고, 바뀌면 화면 전체를 다시 그린다.
 */
export class App {
  #store;

  #updateChecker;

  #addressBar;

  doubleTapGuard = new DoubleTapGuard();

  #toast = new Toast(byId('toast'), this.doubleTapGuard);

  #renderedDay = today();

  /** 다시 방문했는데 그사이 신규 공고가 없었던 실종 위치. 해당하지 않으면 null */
  #placeWithoutNews = null;

  /** 검색 범위를 받는 중인 실종 위치 */
  #requestedPlace = null;

  /** 가림 처리했지만 '사진 보기'를 누른 공고. 카드를 다시 열거나 목록으로 돌아가도 가리지 않는다 */
  #revealedNotices = new Set();

  /** @param {{ store, catalog, buildInfo, metrics, baseMap }} dependencies */
  constructor({ store, catalog, buildInfo, metrics, baseMap }) {
    this.#store = store;
    this.#updateChecker = new UpdateChecker(buildInfo.buildId);
    this.#addressBar = new AddressBar(this, store);
    this.catalog = catalog;
    this.buildInfo = buildInfo;
    this.metrics = metrics;
    this.#updateQueries();
    this.#createViews(baseMap);
  }

  get state() {
    return this.#store.state;
  }

  /** 응답이 이 기기에 저장되고 있는지 */
  get isSaved() {
    return this.#store.isSaved;
  }

  get hasUpdate() {
    return this.#updateChecker.hasUpdate;
  }

  /** 지난 방문 이후 이 위치에 신규 공고가 없는지 */
  get hasNoNews() {
    return (
      this.state.place !== null && this.state.place === this.#placeWithoutNews
    );
  }

  /** 지도가 아닌 것을 보거나 조작하는 중인지 */
  get isBusy() {
    return (
      document.hidden ||
      this.sheet.isOpen ||
      this.noticeList.isOpen ||
      this.searchBox.isFocused ||
      this.popovers.isOpen ||
      this.aboutDialog.isOpen
    );
  }

  start() {
    this.metrics.trackVisit();
    this.#resumeVisit();
    const sharedNoticeId = this.#addressBar.openFirst();
    this.#showFirstView();
    this.#store.subscribe(() => this.#refresh());
    this.#connectMap();
    this.#connectWindow();
    if (sharedNoticeId) this.openSharedNotice(sharedNoticeId);
  }

  // ── 실종 조건 ──────────────────────────────────────────

  /**
   * 시·군·구면 검색 범위의 모양을 받은 뒤에 지정한다
   * @returns {Promise<boolean>}  받는 사이에 다른 곳을 지정하거나 취소했으면 false
   */
  async setPlace(place) {
    this.#requestedPlace = place;
    await this.catalog.searchAreas.load(place);
    if (this.#requestedPlace !== place) return false;
    this.#requestedPlace = null;
    this.closeSheet();
    this.#store.update(selectPlace(this.catalog, this.state, place));
    this.flyToSearchArea();
    this.metrics.track(EVENTS.PLACE_SET);
    return true;
  }

  /** 범위를 받는 중인 위치는 지정하지 않는다 */
  cancelPlaceRequest() {
    this.#requestedPlace = null;
  }

  clearPlace() {
    this.cancelPlaceRequest();
    const previous = this.state;
    this.closeSheet();
    this.#store.update(clearPlace(previous));
    this.#fitMap();
    this.#toastWithUndo('실종 위치를 초기화했어요', () =>
      this.#restoreSearch(previous),
    );
  }

  /** @param {string|null} species  SPECIES 값. 가리지 않으면 null */
  setSpecies(species) {
    this.closeSheet();
    this.#updateAndFit(selectSpecies(this.catalog, this.state, species));
  }

  /** @param {{ lostDay: string, isLostEarlier: boolean }} selection */
  setLostDay(selection) {
    this.closeSheet();
    this.#updateAndFit(selectLostDay(this.catalog, this.state, selection));
    const { lostDay } = selection;
    const { firstDay } = this.catalog.meta;
    if (lostDay && lostDay < firstDay) {
      this.toast(`${formatMonthDay(firstDay)} 이후에 발견된 동물만 있어요`);
    }
  }

  setRadius(radiusKm) {
    this.closeSheet();
    this.#store.update(selectRadius(radiusKm));
    this.flyToSearchArea();
  }

  setAppearance(changes) {
    this.closeSheet();
    this.#store.update({
      appearance: { ...this.state.appearance, ...changes },
    });
  }

  /** 링크에 담긴 실종 조건과 우리 아이 후보로 바꾼다 */
  applyLink(changes, message) {
    this.cancelPlaceRequest();
    const previous = this.state;
    this.closeSheet();
    this.#store.update(changes);
    this.metrics.track(EVENTS.SHARED_LINK_OPENED);
    if (!previous.place) return;
    this.#toastWithUndo(message, () => this.#restoreSearch(previous));
  }

  flyToSearchArea() {
    if (this.state.place) this.#fitMap();
  }

  // ── 공고 확인 ──────────────────────────────────────────

  /** 범위 안의 공고를 순서대로 확인하고, 다 보면 대응 방법으로 이어간다. 신규 공고나 보던 공고부터 연다 */
  openNearby() {
    const { firstRecordedIndex, ...start } = this.finder.reviewStart();
    this.#openInOrder(this.finder.unanswered(), {
      ...start,
      endsWithGuide: true,
      onView: ({ current, index }) => {
        this.#followInList(current);
        if (index >= firstRecordedIndex) this.#recordLastViewed(current);
      },
    });
  }

  /**
   * 사진 목록을 열거나 닫는다. 넓은 화면에서 카드에 가려져 있으면 카드를 닫고 보여 준다
   * @param {string} kind  LIST 의 값
   */
  toggleList(kind) {
    const isShown = this.noticeList.isShowing(kind) && !this.sheet.isOpen;
    this.closeSheet();
    if (isShown) this.noticeList.close();
    else this.noticeList.open(kind);
  }

  /**
   * 사진 목록에서 누른 공고부터 이어서 확인한다.
   * 신규만 보고 닫으면 전에 보던 순번이 남도록, 신규 공고는 '마지막으로 본 공고'로 기록하지 않는다
   * @param {ProtectedNotice[]} notices
   * @param {{ startIndex: number, newNotices: Set<ProtectedNotice> }} options
   */
  openListed(notices, { startIndex, newNotices }) {
    const hasPlace = this.state.place !== null;
    this.#openInOrder(notices, {
      startIndex,
      endsWithGuide: hasPlace,
      onView: ({ current }) => {
        this.#followInList(current);
        const isRecorded = hasPlace && !newNotices.has(current);
        if (isRecorded) this.#recordLastViewed(current);
      },
    });
  }

  /** 응답한 공고 목록에서 누른 공고부터, 같은 응답을 한 공고를 이어서 본다 */
  openAnswered(notice) {
    const verdict = this.finder.verdictOf(notice);
    const notices = this.finder.answeredWith(verdict);
    this.sheet.openReview(notices, ANSWERED_TEXT[verdict].reviewTitle, {
      startIndex: notices.indexOf(notice),
      isRejectedList: verdict === VERDICT.REJECTED,
      canChangeAnswer: true,
      onView: ({ current }) => this.#followInList(current),
    });
  }

  /** 핀을 눌러 연 카드는 그 공고만 보여 준다. 다른 공고로 이어가면 보던 곳에서 지도가 멀어진다 */
  openNotice(notice) {
    this.sheet.openReview([notice], '');
  }

  openSharedNotice(noticeId) {
    this.metrics.track(EVENTS.SHARED_NOTICE_OPENED);
    this.sheet.openShared(noticeId);
  }

  /** 공고가 발견된 곳을 실종 위치로 지정해 인근 공고를 모두 보여 준다 */
  searchAround(notice) {
    this.#setPlaceAt(notice, '실종 위치를 지정했어요');
  }

  /** 묶인 핀은 확대해서 나누고, 더 확대할 수 없으면 목록으로 연다 */
  openCluster(notices) {
    if (this.mapView.canSplit(notices)) {
      this.#prepareZoom();
      this.mapView.zoomToSplit(notices);
      return;
    }
    const sorted = [...notices].sort(
      (a, b) =>
        this.finder.similarityOf(b) - this.finder.similarityOf(a) ||
        a.daysLeft() - b.daysLeft(),
    );
    this.sheet.openReview(sorted, '동일 위치 공고');
  }

  /** 지역 핀을 누르면 그 지역으로 확대해 동네별 핀을 보여 준다 */
  openRegion(notices) {
    this.#prepareZoom();
    this.mapView.zoomToRegion(notices);
    this.mapView.keepKeyboardFocus();
  }

  /** 우리 아이 후보나 저장한 공고를 다시 연다. 지도에서 빠진 공고가 있으면 그 상태부터 알린다 */
  openMarked(verdict) {
    const hasVanished = this.finder.vanished(verdict).length > 0;
    if (hasVanished) this.sheet.openVanished(verdict);
    else this.reviewMarked(verdict);
  }

  /** 우리 아이 후보나 저장한 공고 중 보호 중인 공고를 확인한다 */
  reviewMarked(verdict) {
    const { reviewTitle } = ANSWERED_TEXT[verdict];
    this.sheet.openReview(this.finder.answeredWith(verdict), reviewTitle);
  }

  openGuide() {
    this.sheet.openGuide();
  }

  closeSheet() {
    this.sheet.close();
  }

  /** 반경을 넓히고 바로 공고 확인으로 이어간다 */
  expandRadius(radiusKm) {
    this.setRadius(radiusKm);
    this.openNearby();
  }

  answer(notice, verdict) {
    this.#store.update(answerNotice(this.state, notice, verdict));
    if (verdict === VERDICT.CANDIDATE) this.metrics.track(EVENTS.CANDIDATE);
  }

  /** @param {string|undefined} previousVerdict  없으면 응답을 지운다 */
  restoreVerdict(notice, previousVerdict) {
    this.#store.update(recordVerdict(this.state, notice, previousVerdict));
  }

  restoreRejected() {
    const previous = this.state;
    const count = this.finder.answeredWith(VERDICT.REJECTED).length;
    this.closeSheet();
    this.#store.update(clearRejected(previous));
    this.#toastWithUndo(`제외한 ${count}마리를 모두 복원했어요`, () =>
      this.#store.update(previous),
    );
  }

  /** 지도에서 빠진 공고의 응답을 지운다 */
  removeMarked(notice) {
    const previous = this.state;
    this.#store.update(recordVerdict(previous, notice, undefined));
    this.sheet.refresh();
    this.#toastWithUndo('저장한 공고에서 지웠어요', () => {
      this.#store.update(previous);
      this.sheet.refresh();
    });
  }

  /** 부상·질병이 보일 수 있어 사진을 흐리게 보여 줄지 */
  isPhotoCovered(notice) {
    const { hasPhoto, hasGraphicPhoto = false } = notice;
    return hasPhoto && hasGraphicPhoto && !this.#revealedNotices.has(notice);
  }

  revealPhoto(notice) {
    this.#revealedNotices.add(notice);
    this.noticeList.render();
  }

  markSeen(notice) {
    this.metrics.trackNoticeView(notice, this.state);
    if (!this.finder.isNew(notice)) return;
    this.#store.update(acknowledgeNotice(this.state, notice));
  }

  // ── 지도 ───────────────────────────────────────────────

  /**
   * 핀을 그리고, 핀에 가리지 않는 자리에 지명을 다시 적는다.
   * @param {object} [animation]  PinLayer.render 의 옵션
   */
  renderPins(animation) {
    this.mapView.runAfterRelease(() => {
      this.pins.render(animation);
      this.statusPanel.showZoomHint(this.pins.isRegionView);
      this.mapView.renderPlaceNames(this.pins.anchors, {
        hasPlace: this.state.place !== null,
        isSheetOpen: this.sheet.isOpen,
        isRegionView: this.pins.isRegionView,
      });
    });
  }

  // ── 알림 ───────────────────────────────────────────────

  toast(message, action) {
    this.#toast.show(message, action);
  }

  get isToastOpen() {
    return this.#toast.isOpen;
  }

  /** @param {string} what  조사까지 붙인 대상. '전화번호를' */
  async copy(text, what) {
    const isCopied = await copyText(text);
    this.toast(
      isCopied
        ? `${what} 복사했어요`
        : '복사 권한이 없어요. 길게 눌러 복사하세요',
    );
  }

  /** 열린 화면에 맞춰 주소창의 주소를 바꾼다 */
  writeAddress() {
    this.#addressBar.write();
  }

  // ── 화면 연결 ──────────────────────────────────────────

  #createViews(baseMap) {
    const sheetNode = byId('sheet');
    this.mapView = new MapView({
      container: byId('map'),
      panel: byId('status-panel'),
      sheet: sheetNode,
      noticeList: byId('notice-list'),
      baseMap,
    });
    this.lostMarker = new LostMarker(this.mapView);
    this.pins = new PinLayer(this);
    this.searchBox = new SearchBox(this);
    this.filterChips = new FilterChips(this);
    this.statusPanel = new StatusPanel(this);
    this.popovers = new Popovers(this.doubleTapGuard, () =>
      this.statusPanel.unfold(),
    );
    this.noticeList = new NoticeList(this);
    this.sheet = new Sheet(this, sheetNode);
    // 돌아온 주소에는 화면을 열 때의 실종 조건이 담겨 있다
    this.backButton = new BackButton(() => this.#addressBar.write());
    this.zoomSteps = new ZoomSteps(this);
    this.aboutDialog = new AboutDialog(this);
    byId('guide-button').addEventListener('click', () => this.openGuide());
    this.shareButton = new ShareButton(this, byId('share-button'));
    this.zoomButtons = new ZoomButtons(this);
  }

  #connectMap() {
    this.mapView.onMoveEnd(() => {
      this.renderPins();
      this.statusPanel.settle();
    });
    this.mapView.onRefitNeeded(() => this.#fitMap());
    this.mapView.onBackgroundTap(() => this.closeSheet());
    this.mapView.onDragStart(() => {
      this.popovers.close();
      this.statusPanel.fold();
    });
    this.mapView.onLongPress((point) => this.#onLongPress(point));
  }

  #connectWindow() {
    this.#addressBar.watch();
    onDockLayoutChange(() => {
      this.popovers.close();
      this.#refresh();
    });
    window.addEventListener('storage', () => this.#syncAnswers());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.#onReturn();
    });
  }

  // ── 그리기 ─────────────────────────────────────────────

  #updateQueries() {
    this.finder = new NoticeFinder(this.catalog, this.state);
    this.coverage = new DataCoverage(this.catalog.meta, this.state.lostDay);
  }

  /** @param {object} [pinAnimation]  PinLayer.render 의 옵션 */
  #refresh(pinAnimation) {
    this.#updateQueries();
    const { place, radiusKm } = this.state;
    this.lostMarker.render(place, radiusKm, this.#searchArea);
    this.searchBox.render();
    this.filterChips.render();
    this.statusPanel.render();
    this.noticeList.render();
    this.renderPins(pinAnimation);
    this.#addressBar.write();
  }

  /** 카드를 넘길 때마다 부른다. 빨리 넘어가게 지도는 두고 순번을 적은 현황판만 다시 그린다 */
  #recordLastViewed({ id }) {
    const { searchKey } = this.finder;
    this.#store.record({ lastViewed: { noticeId: id, searchKey } });
    this.#updateQueries();
    this.statusPanel.render();
    this.noticeList.render();
  }

  /** 카드를 닫으면 목록에서 마지막으로 본 사진으로 돌아가게 한다 */
  #followInList(notice) {
    const tile = this.noticeList.reveal(notice);
    if (tile) this.sheet.returnFocusTo(tile);
  }

  #openInOrder(notices, options) {
    this.sheet.openReview(notices, describeOrder(this.state), options);
  }

  /** 현황판의 높이가 정해져야 그만큼 여백을 두고 지도를 맞출 수 있다 */
  #showFirstView() {
    this.#updateQueries();
    this.statusPanel.render();
    this.#fitMap({ animate: false });
    this.#refresh({ pop: this.pins.isRegionView });
  }

  /** 상태를 바꾸고, 그 결과 반경이 달라졌을 때만 지도를 다시 맞춘다 */
  #updateAndFit(changes) {
    const { radiusKm } = this.state;
    this.#store.update(changes);
    if (this.state.radiusKm !== radiusKm) this.flyToSearchArea();
  }

  /** @param {{ animate: boolean }} [motion] */
  #fitMap(motion) {
    this.zoomSteps.clear();
    this.statusPanel.restoreDock();
    const { place, radiusKm } = this.state;
    if (!place) {
      this.mapView.showCountry(motion);
      return;
    }
    const searchArea = this.#searchArea;
    this.mapView.showSearchArea({ place, radiusKm, searchArea }, motion);
  }

  /** 시·군·구로 검색했을 때의 범위. 그 밖에는 null */
  get #searchArea() {
    return this.catalog.searchAreas.find(this.state.place);
  }

  /** 핀을 눌러 확대하기 전에, 뒤로 가면 지금 지도로 돌아오게 하고 가리는 것을 치운다 */
  #prepareZoom() {
    this.closeSheet();
    this.zoomSteps.add();
    this.statusPanel.restoreDock();
  }

  // ── 방문과 알림 ────────────────────────────────────────

  #resumeVisit() {
    this.#store.update(resumeVisit(this.catalog, this.state));
    if (!this.state.place) return;
    this.#updateQueries();
    const hasNews = this.finder.newOnes().length > 0;
    this.#placeWithoutNews = hasNews ? null : this.state.place;
  }

  /** 이미 지정한 실종 위치는 실수로 바꾸지 않게 먼저 확인한다 */
  #onLongPress(point) {
    if (this.sheet.isOpen) return;
    if (!this.state.place) {
      this.#setPlaceAt(point, '실종 위치를 지정했어요');
      return;
    }
    this.toast('실종 위치를 여기로 변경할까요?', {
      label: '변경',
      onSelect: () => this.#setPlaceAt(point, '실종 위치를 변경했어요'),
    });
  }

  async #setPlaceAt(point, message) {
    const previous = this.state;
    const place = this.catalog.regionIndex.placeAt(point);
    if (!(await this.setPlace(place))) return;
    this.#toastWithUndo(message, () => this.#restoreSearch(previous));
  }

  /** 다른 곳을 누르면 알림이 사라지므로, 그 전의 상태를 통째로 되돌려도 다른 변경이 없어지지 않는다 */
  #toastWithUndo(message, onUndo) {
    this.toast(message, { label: '되돌리기', onSelect: onUndo });
  }

  #restoreSearch(previous) {
    this.cancelPlaceRequest();
    this.closeSheet();
    this.#store.update(previous);
    this.#fitMap();
  }

  /** 다른 탭에서 한 응답을 반영한다. 되돌리기는 그 전의 상태를 통째로 되돌리므로 알림도 닫는다 */
  #syncAnswers() {
    if (!this.#store.syncAnswers()) return;
    this.#toast.hide();
    this.sheet.refresh();
  }

  /** 다른 앱이나 탭에 있다가 돌아왔을 때 응답과 날짜가 바뀌었거나 새 빌드가 나왔는지 확인한다 */
  async #onReturn() {
    const returnedAt = Date.now();
    // 가려진 탭은 멈춰 있어 storage 이벤트를 아직 받지 못했을 수 있다
    this.#syncAnswers();
    if (this.#renderedDay !== today()) {
      this.#renderedDay = today();
      this.#refresh();
      this.sheet.refresh();
    }
    await this.#updateChecker.check();
    const isJustBack = Date.now() - returnedAt < RETURN_MS;
    if (isJustBack && this.#canReload) window.location.reload();
    else this.statusPanel.render();
  }

  /** 홈 화면 앱은 닫아도 이전 화면이 남아 있고 새로고침 버튼도 없어, 하던 일이 없으면 새 빌드로 바꾼다 */
  get #canReload() {
    const isTyping = document.activeElement !== document.body;
    const isViewing = this.sheet.isOpen || this.noticeList.isOpen;
    return this.hasUpdate && isHomeScreenApp() && !isViewing && !isTyping;
  }
}
