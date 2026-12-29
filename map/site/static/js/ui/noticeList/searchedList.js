import { hasAppearance } from '../../domain/appearance.js';
import { button, element } from '../dom.js';
import { summarizeNearby } from '../panel/statusText.js';
import {
  describeList,
  describeReview,
  describeSearched,
  describeSection,
} from './listText.js';

const OTHERS_NOTE = '등록 정보가 다를 수 있으니 함께 확인하세요';

const createSection = (title, notices, note) => ({
  heading: element(
    'h3',
    'list-section',
    describeSection(title, notices.length),
    note && element('small', '', note),
  ),
  notices,
});

/** 특징을 골랐으면 비슷한 공고와 나머지로 나눈다. 보호소가 특징을 잘못 적을 수 있어 나머지도 숨기지 않는다 */
const divide = ({ state, finder }) => {
  const notices = finder.browsable();
  const isDivided =
    state.place !== null &&
    hasAppearance(state.appearance) &&
    notices.length > 0;
  if (!isDivided) {
    return [{ heading: null, notices }];
  }
  const similar = notices.filter((notice) => finder.isSimilar(notice));
  const others = notices.filter((notice) => !finder.isSimilar(notice));
  return [
    createSection('비슷한 공고', similar),
    ...(others.length > 0 ? [createSection('그 외', others, OTHERS_NOTE)] : []),
  ];
};

/**
 * 실종 조건에 맞는 공고 목록. 조건이 그대로면 응답해도 순서를 바꾸지 않는다.
 * AnsweredList 와 같은 속성과 메서드를 두어 NoticeList 가 번갈아 보여 준다.
 */
export class SearchedList {
  #app;

  #searchKey;

  /** 목록을 만들 때 신규였던 공고. 카드로 보고 나면 신규가 아니게 된다 */
  #newNotices;

  /** 사진에 응답을 표시하는지 */
  showsVerdict = true;

  emptyText = '조건에 맞는 공고가 없어요';

  constructor(app) {
    const { finder } = app;
    this.#app = app;
    this.#searchKey = finder.searchKey;
    this.sections = divide(app);
    this.notices = this.sections.flatMap(({ notices }) => notices);
    this.#newNotices = new Set(this.notices.filter((it) => finder.isNew(it)));
  }

  get isOutdated() {
    return this.#app.finder.searchKey !== this.#searchKey;
  }

  get title() {
    return describeList(this.#app.state);
  }

  /** 제목 옆에 적는 공고 수 */
  get count() {
    return this.notices.length;
  }

  /** 우리 아이의 특징을 고를 수 있는지. 실종 위치가 없으면 전국의 공고를 최신순으로만 보여 준다 */
  get hasFeatures() {
    return this.#app.state.place !== null;
  }

  /** @returns {{ text: string, action: HTMLElement }}  제목 아래의 안내와, 이어서 할 일의 버튼 */
  get note() {
    const { state } = this.#app;
    if (!state.place) {
      return {
        text: '최신순 · 위치를 지정하면 거리순',
        action: button('', '위치 지정', () => this.#app.searchBox.focus()),
      };
    }
    const nearby = summarizeNearby(this.#app);
    return {
      text: describeSearched(state, {
        totalCount: this.count,
        unansweredCount: nearby.unansweredCount,
      }),
      action: this.#createNextButton(nearby),
    };
  }

  /** @param {number} index  notices 의 순번 */
  open(index) {
    this.#app.openListed(this.notices, {
      startIndex: index,
      newNotices: this.#newNotices,
    });
  }

  #createNextButton(nearby) {
    return nearby.unansweredCount > 0
      ? button('', describeReview(nearby), () => this.#app.openNearby())
      : button('', '보호소 연락처', () => this.#app.openGuide());
  }
}
