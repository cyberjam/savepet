/** 실종 위치와 검색 반경 표시 */
import { METERS_PER_KM } from '../domain/geo.js';
import { element } from '../ui/dom.js';
import { L } from './leaflet.js';

/** 공고 핀을 가리지 않게 항상 맨 아래에 둔다 */
const Z_INDEX_OFFSET = -5000;

const createRing = (place, radiusKm) =>
  L.circle(place, {
    radius: radiusKm * METERS_PER_KM,
    className: 'search-area',
    interactive: false,
  });

const toLatLngs = (ring) => ring.map(([lng, lat]) => [lat, lng]);

/** @param {Ring[]} rings  섬이 있으면 고리가 여러 개다 */
const createShape = (rings, className) =>
  L.polygon(
    rings.map((ring) => [toLatLngs(ring)]),
    { className, interactive: false },
  );

const createDot = (place) =>
  L.marker(place, {
    icon: L.divIcon({
      className: '',
      iconSize: [0, 0],
      html: element('div', 'lost-marker'),
    }),
    interactive: false,
    keyboard: false,
    zIndexOffset: Z_INDEX_OFFSET,
  });

/** 시·군·구만으로는 실종된 지점을 모르므로 점을 찍지 않고, 반경을 재는 경계를 함께 그린다 */
const createAreaLayers = (searchArea, radiusKm) => [
  createShape(searchArea.outline(radiusKm), 'search-area'),
  createShape(searchArea.border, 'search-border'),
];

export class LostMarker {
  #layers;

  #place = null;

  #radiusKm = 0;

  /** @param {MapView} mapView */
  constructor(mapView) {
    this.#layers = L.layerGroup().addTo(mapView.leaflet);
  }

  /**
   * 상태가 바뀔 때마다 불리므로 위치와 반경이 그대로면 다시 그리지 않는다
   * @param {Place|null} place
   * @param {number} radiusKm
   * @param {SearchArea|null} searchArea  시·군·구로 검색했을 때의 범위
   */
  render(place, radiusKm, searchArea) {
    if (place === this.#place && radiusKm === this.#radiusKm) return;
    this.#place = place;
    this.#radiusKm = radiusKm;
    this.#layers.clearLayers();
    if (!place) return;
    const layers = searchArea
      ? createAreaLayers(searchArea, radiusKm)
      : [createRing(place, radiusKm), createDot(place)];
    layers.forEach((layer) => this.#layers.addLayer(layer));
  }
}
