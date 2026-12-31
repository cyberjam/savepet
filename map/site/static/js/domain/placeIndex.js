import { distanceKm } from './geo.js';
import { isDistrict, PLACE_TYPE } from './place.js';
import { NO_MATCH, PlaceEntry, SCORE } from './placeEntry.js';

const compareBusyness = (a, b) => b.busyness - a.busyness;

const isTownOrStation = ({ type }) =>
  type === PLACE_TYPE.TOWN || type === PLACE_TYPE.STATION;

/**
 * 리의 이름에는 읍·면이 없어 위치로 소속을 판단한다. 읍·면의 넓이가 달라 거리를 반경으로 나눠 비교한다.
 * NEAR_RATIO 안에 있거나, 가장 가까운 읍·면의 NEAREST_RATIO 배 안에 있으면 소속으로 본다.
 * 뒤의 조건은 본섬에서 먼 섬('흑산면 가거도리')을 찾는 데 필요하다.
 *
 * 법정동 목록의 읍·면과 리 14,811쌍을 행정구역 경계와 대조해 정했다. 소속이 맞는 14,479쌍 중 99.2%를
 * 찾고, 이름만 같은 다른 읍·면의 리 332쌍 중 286쌍을 거른다.
 */
const NEAR_RATIO = 1.4;
const NEAREST_RATIO = 2;

/**
 * 이웃 읍·면에 더 가까운 곳에 더하는 점수. 역과 리의 유형별 가중치 차이보다 크고,
 * 이름 일치 수준의 차이보다 작아 같은 수준으로 일치하는 곳끼리만 순서가 바뀐다
 */
const NEIGHBOR_PENALTY = 0.3;

const groupByRegion = (entries) => {
  const groups = new Map();
  entries.forEach((entry) => {
    const { region } = entry;
    if (!groups.has(region)) groups.set(region, []);
    groups.get(region).push(entry);
  });
  return groups;
};

/** 읍·면의 중심에서 떨어진 정도. 1 이면 읍·면의 가장자리쯤이다 */
const distanceRatio = (town, place) => distanceKm(town, place) / town.sizeKm;

const isRuralTown = (entry) => entry.isRuralTown;

/** town 과 같은 시·군·구의 지명(neighbors) 가운데 town 에 속한 것으로 볼 수 있는 곳 */
const findMembers = (town, neighbors, isCandidate) => {
  const towns = neighbors.filter(isRuralTown);
  return neighbors.filter(isCandidate).flatMap((place) => {
    const ratio = distanceRatio(town, place);
    const nearestRatio = Math.min(
      ...towns.map((other) => distanceRatio(other, place)),
    );
    const isMember =
      ratio <= Math.max(NEAR_RATIO, nearestRatio * NEAREST_RATIO);
    const penalty = ratio > nearestRatio ? NEIGHBOR_PENALTY : 0;
    return isMember ? [{ place, penalty }] : [];
  });
};

/** 검색 대상 지명 전체 */
export class PlaceIndex {
  #entries;

  /** 시·군·구마다 소속 지명 */
  #membersByRegion;

  #ruralTowns;

  /** @param {Array[]} records  places.json 의 내용 */
  constructor(records) {
    this.#entries = records.map((record) => new PlaceEntry(record));
    this.#ruralTowns = this.#entries.filter(isRuralTown);
    this.#membersByRegion = groupByRegion(this.#entries);
  }

  /**
   * 마지막 단어는 지명, 앞 단어는 모두 상위 지역으로 보고 검색한다.
   * 이름 중간의 글자만 일치하는 곳뿐이면 결과가 없는 것으로 처리한다.
   * @param {string[]} words  ['서울', '마포구', '연남동']
   */
  find(words) {
    const scoreOf = (entry) => entry.scoreAddress(words.at(-1));
    const matches = this.#rank(scoreOf, words.slice(0, -1));
    const isFound = matches.some((entry) => scoreOf(entry) < SCORE.PARTIAL);
    return isFound ? matches : [];
  }

  /** 상위 지역과 관계없이 이름이 같은 곳 */
  findNamesakes(name) {
    return this.#rank((entry) =>
      entry.isNamedSimilarly(name) ? entry.scoreName(name) : NO_MATCH,
    );
  }

  /** 입력한 상위 지역 안에서 이름이 prefix 로 시작하는 곳 */
  findByPrefix(prefix, regions) {
    return this.#rank(
      (entry) => (entry.startsWith(prefix) ? entry.typeWeight : NO_MATCH),
      regions,
    );
  }

  /**
   * 주소에 적은 읍·면과 바로 뒤에 적은 이름. 읍·면 뒤에 이름이 없으면 towns 는 비어 있다
   * @param {string[]} words  ['상주시', '외서면', '우산리'], ['상주시외서면우산리']
   * @returns {{ towns: PlaceEntry[], name: string }}
   */
  findTowns(words) {
    const addresses = this.#ruralTowns.flatMap((town) => {
      const name = town.findNameAfter(words);
      return name ? [{ town, name }] : [];
    });
    return {
      towns: addresses.map(({ town }) => town).sort(compareBusyness),
      name: addresses[0]?.name ?? '',
    };
  }

  /**
   * 읍·면 안에서 이름이 같거나 name 으로 시작하는 리와 역. 이웃 읍·면에 더 가까운 곳은 뒤에 둔다.
   * 동명 읍·면이 여러 곳이면 앞부분만으로 어느 읍·면인지 정할 수 없어 이름이 같은 곳만 찾는다.
   */
  findInTowns(towns, name) {
    const scoreLimit = towns.length > 1 ? SCORE.PREFIX : SCORE.PARTIAL;
    const isCandidate = (entry) =>
      entry.isVillageOrStation && entry.scoreName(name) < scoreLimit;
    const members = towns.flatMap((town) =>
      findMembers(town, this.#membersByRegion.get(town.region), isCandidate),
    );
    const scoreOf = ({ place, penalty }) => place.scoreName(name) + penalty;
    return members
      .sort(
        (a, b) => scoreOf(a) - scoreOf(b) || compareBusyness(a.place, b.place),
      )
      .map(({ place }) => place);
  }

  /** 전체 이름이 names 에 포함된 곳 */
  findByFullNames(names) {
    return this.#entries.filter(({ name }) => names.includes(name));
  }

  /** 시·도와 소속 시·군·구. 시·도 자체는 지명 자료에 있을 때만 포함한다 */
  listProvince(province) {
    const districts = this.#entries.filter(
      (entry) => isDistrict(entry) && entry.region === province,
    );
    return [
      ...this.findByFullNames([province]),
      ...districts.sort(compareBusyness),
    ];
  }

  /** 시·군·구와 소속 읍·면·동, 역 */
  listDistrict(district) {
    const members = this.#entries.filter(
      (entry) =>
        isTownOrStation(entry) && entry.name.startsWith(`${district.name} `),
    );
    return [district, ...members.sort(compareBusyness)];
  }

  /** 일치 점수가 낮은 순. 점수가 같으면 번화한 곳, 이름이 짧은 곳 순으로 정렬한다 */
  #rank(scoreOf, regions = []) {
    return this.#entries
      .filter(
        (entry) =>
          scoreOf(entry) < NO_MATCH &&
          regions.every((region) => entry.isWithin(region)),
      )
      .sort(
        (a, b) =>
          scoreOf(a) - scoreOf(b) ||
          compareBusyness(a, b) ||
          a.nameLength - b.nameLength,
      );
  }
}
