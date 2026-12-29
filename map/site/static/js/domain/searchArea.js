import { SearchOutline } from './searchOutline.js';

/**
 * 시·군·구로 검색할 때의 검색 범위.
 * 시·군·구만 알면 그 안의 어디서 실종됐는지 모른다. 어디였든 그곳에서 반경 안에 있는 공고를
 * 빠뜨리지 않게, 경계를 반경만큼 바깥으로 넓힌 영역을 쓴다. 지도에도 같은 모양을 그린다.
 */
export class SearchArea {
  #outlines;

  /** @param {{ border: Ring[], outlines: Object<number, Ring[]> }} record  areas/ 의 파일 하나. Ring 은 [경도, 위도]의 배열 */
  constructor({ border, outlines }) {
    this.border = border;
    this.#outlines = new Map(
      Object.entries(outlines).map(([radiusKm, rings]) => [
        Number(radiusKm),
        new SearchOutline(rings),
      ]),
    );
  }

  /** 반경만큼 넓힌 영역의 윤곽 */
  outline(radiusKm) {
    return this.#outlines.get(radiusKm).rings;
  }

  /**
   * 영역 안이거나, 영역에서 marginKm 안인지
   * @param {{ lng: number, lat: number }} notice
   * @param {{ radiusKm: number, marginKm: number }} range  marginKm 은 공고마다 늘 같아야 한다
   */
  includes(notice, { radiusKm, marginKm }) {
    return this.#outlines.get(radiusKm).includes(notice, marginKm);
  }
}
