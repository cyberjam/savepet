import { VERDICT } from '../../domain/verdict.js';
import { button, element } from '../dom.js';
import { describeSection, VERDICT_LABEL } from './listText.js';

/** 보여 주는 순서 */
const VERDICTS = [VERDICT.CANDIDATE, VERDICT.HELD, VERDICT.REJECTED];

/** 우리 아이 후보와 저장한 공고는 지도에서 빠졌어도 현재 상태를 알려 주고, 제외한 공고는 더 볼 일이 없어 뺀다 */
const listVanished = (finder, verdict) =>
  verdict === VERDICT.REJECTED ? [] : finder.vanished(verdict);

const createHeading = (app, verdict, { protectedCount, vanishedCount }) => {
  const title = describeSection(
    VERDICT_LABEL[verdict],
    protectedCount + vanishedCount,
  );
  const vanishedButton =
    vanishedCount > 0 &&
    button('', `지도에서 빠진 ${vanishedCount}마리 상태 확인`, () =>
      app.sheet.openVanished(verdict),
    );
  return element(
    'div',
    'list-section',
    element('h3', '', title),
    vanishedButton,
  );
};

const createSections = (app) =>
  VERDICTS.flatMap((verdict) => {
    const notices = app.finder.answeredWith(verdict);
    const vanishedCount = listVanished(app.finder, verdict).length;
    if (notices.length + vanishedCount === 0) return [];
    const counts = { protectedCount: notices.length, vanishedCount };
    return [{ heading: createHeading(app, verdict, counts), notices }];
  });

const toKey = ({ verdicts }) => JSON.stringify(verdicts);

/** 사용자가 응답한 공고 목록. 응답을 바꾸면 그 응답의 묶음으로 옮긴다. 속성은 SearchedList 와 같다 */
export class AnsweredList {
  #app;

  #key;

  /** 묶음의 제목으로 알 수 있다 */
  showsVerdict = false;

  title = '저장한 공고';

  count = null;

  hasFeatures = false;

  emptyText = "'우리 아이 같아요'나 '저장'을 누른 공고가 여기에 모여요";

  constructor(app) {
    this.#app = app;
    this.#key = toKey(app.state);
    this.sections = createSections(app);
    this.notices = this.sections.flatMap(({ notices }) => notices);
  }

  get isOutdated() {
    return toKey(this.#app.state) !== this.#key;
  }

  get note() {
    if (this.sections.length === 0) return { text: '', action: null };
    const text = this.#app.isSaved
      ? '누르면 응답을 바꿀 수 있어요'
      : '이 브라우저에서는 창을 닫으면 기록이 지워져요';
    return { text, action: null };
  }

  open(index) {
    this.#app.openAnswered(this.notices[index]);
  }
}
