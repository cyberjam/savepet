import { isDistrict } from './place.js';
import { SearchArea } from './searchArea.js';

/** 시·군·구의 검색 범위를 받아 둔다. 전국을 한 번에 받으면 첫 화면이 늦어져, 검색한 지역만 받는다 */
export class SearchAreas {
  #loadRecord;

  #areas = new Map();

  /** @param {(placeName: string) => Promise<object>} loadRecord  areas/ 의 파일을 받는 함수 */
  constructor(loadRecord) {
    this.#loadRecord = loadRecord;
  }

  /** 실종 위치가 시·군·구면 그 범위를 받는다. 받지 못하면 중심에서 반경을 재므로 검색은 계속된다 */
  async load(place) {
    if (!place || !isDistrict(place) || this.#areas.has(place.name)) return;
    try {
      const record = await this.#loadRecord(place.name);
      this.#areas.set(place.name, new SearchArea(record));
    } catch (error) {
      console.error(error);
    }
  }

  /** 받아 둔 범위. 시·군·구가 아니거나 받지 못했으면 null */
  find(place) {
    const isKnown = place && isDistrict(place);
    return (isKnown && this.#areas.get(place.name)) || null;
  }
}
