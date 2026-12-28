/** 지도의 공고 핀. 가까이 겹치는 공고는 한 핀에 모으고, 확대하면 나눈다. 전국을 볼 때는 지역별로 모은다 */
import { groupByRegion, REGIONS } from '../domain/regionGroup.js';
import { prefersReducedMotion } from '../ui/dom.js';
import { clusterBySearchArea } from './noticeClusters.js';
import { PhotoTurns } from './photoTurns.js';
import { createSelectedMarker, Pin } from './pin.js';
import { describePin } from './pinContent.js';
import { RegionPin } from './regionPin.js';
import { isRegionView, layoutRegionPin } from './regionView.js';

/** 지도를 조금 옮겨도 빈 곳이 보이지 않게 화면 밖 30%까지 핀을 만든다 */
const RENDER_PADDING = 0.3;

/** 새 핀은 차례로 나타나되, 핀이 많아도 오래 기다리지 않게 한다 */
const POP_INTERVAL_MS = 22;
const MAX_POP_DELAY_MS = 420;

/** 지역 핀은 하나씩 알아볼 수 있게 천천히 나타난다 */
const REGION_POP_INTERVAL_MS = 170;
/** 지역 핀이 모두 나타난 뒤 사진을 바꾸기 시작할 때까지 */
const FIRST_TURN_DELAY_MS = 2600;

/** map.css 의 pin-gone 애니메이션이 끝난 뒤 요소를 지운다 */
const FADE_OUT_MS = 240;

const TARGETED_REGION_PIN = '.region-pin:hover, :focus > .region-pin';

/** 핀을 다시 그려도 같은 핀인지 구분하는 값 */
const keyOf = ({ region, representative }) => region?.name ?? representative.id;

/** 화면에 필요한 핀만 만들고, 이미 있는 핀은 다시 쓴다 */
export class PinLayer {
  #app;

  /** keyOf 의 값별 Pin 이나 RegionPin */
  #pins = new Map();

  #selectedMarker = null;

  #photoTurns;

  constructor(app) {
    this.#app = app;
    this.#photoTurns = new PhotoTurns(
      () => app.isBusy || this.#isRegionPinTargeted,
    );
    this.#leaflet.on('movestart', () => this.#photoTurns.stop());
  }

  /** 핀이 놓인 위치와 여러 공고가 묶인 핀인지. 지명을 겹치지 않게 적을 때 쓴다. 지역 핀에는 이름이 있어 뺀다 */
  get anchors() {
    if (this.isRegionView) return [];
    return [...this.#pins.values()].map(({ cluster }) => {
      const { mapX, mapY } = cluster.representative;
      return { mapX, mapY, isGroup: cluster.notices.length > 1 };
    });
  }

  get isRegionView() {
    const { mapView, state } = this.#app;
    return isRegionView({ hasPlace: state.place !== null, zoom: mapView.zoom });
  }

  /**
   * @param {object} [animation]
   * @param {boolean} [animation.pop]   새로 생긴 핀이 튀어나온다
   */
  render({ pop = true } = {}) {
    const clusters = this.#visibleClusters();
    const added = clusters.filter((cluster) => !this.#pinOf(cluster));

    this.#removePinsExcept(clusters);
    added.forEach((cluster) => this.#addPin(cluster));
    this.#updatePins(clusters);
    if (prefersReducedMotion()) return;
    if (pop) this.#pop(added);
    this.#turnPhotos();
  }

  /** 상세 화면에 열린 공고를 큰 핀으로 표시한다 */
  select(notice) {
    this.#fadeOutSelection();
    this.#selectedMarker = createSelectedMarker(notice).addTo(this.#leaflet);
  }

  clearSelection() {
    this.#selectedMarker?.remove();
    this.#selectedMarker = null;
  }

  /** 마우스나 키보드로 지역 핀을 고르는 중인지. 보고 있는 사진이 바뀌지 않게 한다 */
  get #isRegionPinTargeted() {
    const container = this.#leaflet.getContainer();
    return container.querySelector(TARGETED_REGION_PIN) !== null;
  }

  get #leaflet() {
    return this.#app.mapView.leaflet;
  }

  #visibleClusters() {
    const { finder, mapView } = this.#app;
    const notices = finder.listed();
    if (this.isRegionView) return groupByRegion(notices);
    return clusterBySearchArea(notices, {
      zoom: mapView.zoom,
      isInside: (notice) => finder.isInside(notice),
    }).filter(({ representative }) =>
      mapView.contains(representative, RENDER_PADDING),
    );
  }

  #pinOf(cluster) {
    return this.#pins.get(keyOf(cluster));
  }

  #removePinsExcept(clusters) {
    const visibleKeys = new Set(clusters.map(keyOf));
    this.#pins.forEach((pin, key) => {
      if (visibleKeys.has(key)) return;
      pin.remove();
      this.#pins.delete(key);
    });
  }

  #addPin(cluster) {
    const { region, representative } = cluster;
    const options = { map: this.#leaflet, onSelect: () => this.#open(cluster) };
    const pin = region
      ? new RegionPin(region, options)
      : new Pin(representative, options);
    this.#pins.set(keyOf(cluster), pin);
  }

  #updatePins(clusters) {
    const { finder, mapView, sheet, state } = this.#app;
    const regionLayout = layoutRegionPin(mapView.zoom);
    const context = {
      finder,
      selectedNotice: sheet.currentNotice,
      hasPlace: state.place !== null,
    };
    clusters.forEach((cluster) => {
      const content = cluster.region
        ? regionLayout
        : describePin(cluster, context);
      this.#pinOf(cluster).show(cluster, content);
    });
  }

  #pop(clusters) {
    if (this.isRegionView) this.#popInTurn(clusters);
    else this.#popFromCenter(clusters);
  }

  /** 여기저기서 하나씩 튀어나온다 */
  #popInTurn(clusters) {
    clusters.forEach((cluster, order) =>
      this.#pinOf(cluster).pop(order * REGION_POP_INTERVAL_MS),
    );
  }

  /** 지도 중심에서 가까운 핀부터 차례로 나타난다 */
  #popFromCenter(clusters) {
    const center = this.#leaflet.getCenter();
    const distanceFromCenter = ({ representative }) =>
      center.distanceTo(representative);
    [...clusters]
      .sort((a, b) => distanceFromCenter(a) - distanceFromCenter(b))
      .forEach((cluster, order) => {
        const delayMs = Math.min(order * POP_INTERVAL_MS, MAX_POP_DELAY_MS);
        this.#pinOf(cluster).pop(delayMs);
      });
  }

  #turnPhotos() {
    const pins = this.isRegionView
      ? REGIONS.map((region) => this.#pinOf({ region })).filter(Boolean)
      : [];
    this.#photoTurns.start(pins, FIRST_TURN_DELAY_MS);
  }

  /** 핀을 만든 뒤에 모인 공고가 달라지거나 핀이 없어졌을 수 있어 다시 찾는다 */
  #open(createdCluster) {
    const pin = this.#pinOf(createdCluster);
    const { region, notices } = pin ? pin.cluster : createdCluster;
    if (notices.length === 1) this.#app.openNotice(notices[0]);
    else if (region) this.#app.openRegion(notices);
    else this.#app.openCluster(notices);
  }

  #fadeOutSelection() {
    const marker = this.#selectedMarker;
    if (!marker) return;
    marker.getElement().firstChild.classList.add('fading');
    setTimeout(() => marker.remove(), FADE_OUT_MS);
  }
}
