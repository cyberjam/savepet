/** 외형 조건. 조건을 추가하려면 APPEARANCE_CRITERIA 에 항목 하나를 추가한다 */
import { SPECIES } from './notice.js';

/** 유사도 점수. 보호소 표기에는 오기와 누락이 있어 모르는 값에도 점수를 준다 */
const SCORE = { MATCH: 2, UNKNOWN: 1, NEAR: 1, MISMATCH: 0 };

// ── 색상 ───────────────────────────────────────────────────

const CALICO = 'calico';
const CALICO_GROUPS = ['white', 'black', 'brown'];

const COLOR_OPTIONS = [
  { value: 'white', label: '흰색' },
  { value: 'black', label: '검정' },
  { value: 'brown', label: '갈색·노랑·크림' },
  { value: 'gray', label: '회색' },
  { value: 'striped', label: '줄무늬' },
  { value: CALICO, label: '삼색' },
];

const hasColor = ({ colorGroups }, color) =>
  color === CALICO
    ? CALICO_GROUPS.every((group) => colorGroups.includes(group))
    : colorGroups.includes(color);

// ── 크기 ───────────────────────────────────────────────────

const SIZE_OPTIONS = [
  { value: 'small', label: '10kg 미만', minKg: 0, maxKg: 10 },
  { value: 'medium', label: '10~25kg', minKg: 10, maxKg: 25 },
  { value: 'large', label: '25kg 이상', minKg: 25, maxKg: Infinity },
];

/** 체중은 이 비율만큼 벗어나도 비슷한 크기로 본다 */
const SIZE_TOLERANCE = 0.3;

const findSize = (size) => SIZE_OPTIONS.find(({ value }) => value === size);

const isInSizeRange = (weightKg, { minKg, maxKg }) =>
  weightKg >= minKg && weightKg < maxKg;

const widenRange = ({ minKg, maxKg }) => ({
  minKg: minKg * (1 - SIZE_TOLERANCE),
  maxKg: maxKg * (1 + SIZE_TOLERANCE),
});

// ── 성별 ───────────────────────────────────────────────────

const SEX_OPTIONS = [
  { value: 'male', label: '수컷' },
  { value: 'female', label: '암컷' },
];

// ── 조건의 표 ──────────────────────────────────────────────

/**
 * 외형 조건 하나
 * @typedef {object} AppearanceCriterion
 * @property {string} name  상태와 저장 형식에서 쓰는 이름
 * @property {string} label  화면에 표시하는 이름
 * @property {{ value: string, label: string }[]} options
 * @property {(notice: Notice) => boolean} isUnknown  공고에 값이 없는지
 * @property {(notice: Notice, value: string) => boolean} isMatch
 * @property {(notice: Notice, value: string) => boolean} isNear  일치하지 않아도 비슷한지
 * @property {number} matchScore  일치할 때의 유사도 점수
 * @property {(species: string|null) => boolean} isAskedFor  이 종류의 동물에게 묻는 조건인지
 */

/** 항목에 따로 적지 않은 규칙 */
const DEFAULT_RULES = {
  isUnknown: () => false,
  isNear: () => false,
  matchScore: SCORE.MATCH,
  isAskedFor: () => true,
};

/**
 * 화면에 나열하는 순서로 적는다.
 * @type {AppearanceCriterion[]}
 */
const APPEARANCE_CRITERIA = [
  {
    name: 'color',
    label: '색상',
    options: COLOR_OPTIONS,
    isUnknown: ({ colorGroups }) => colorGroups.length === 0,
    isMatch: hasColor,
  },
  {
    name: 'size',
    label: '크기',
    options: SIZE_OPTIONS,
    isUnknown: ({ weightKg }) => weightKg === null,
    isMatch: ({ weightKg }, size) => isInSizeRange(weightKg, findSize(size)),
    isNear: ({ weightKg }, size) =>
      isInSizeRange(weightKg, widenRange(findSize(size))),
    // 고양이는 크기로 구분되지 않는다
    isAskedFor: (species) => species !== SPECIES.CAT,
  },
  {
    name: 'sex',
    label: '성별',
    options: SEX_OPTIONS,
    isUnknown: ({ sex }) => sex === 'unknown',
    isMatch: (notice, sex) => notice.sex === sex,
    // 잘못 적힌 공고가 있어 다른 조건보다 낮춘다
    matchScore: 1.5,
  },
].map((criterion) => ({ ...DEFAULT_RULES, ...criterion }));

/** 이 종류의 동물에게 물을 조건. 종류를 선택하지 않았으면(null) 모두 묻는다 */
export const criteriaFor = (species) =>
  APPEARANCE_CRITERIA.filter(({ isAskedFor }) => isAskedFor(species));

/** 고를 수 있는 값인지 */
export const isSelectable = ({ options }, value) =>
  options.some((option) => option.value === value);

// ── 사용자가 고른 값 ───────────────────────────────────────

/**
 * 조건마다 값을 정해 { color, size, … } 를 만든다. 빈 문자열은 '선택 안 함'이다.
 * @param {(criterion: AppearanceCriterion) => string} selectValue
 */
export const createAppearance = (selectValue) =>
  Object.fromEntries(
    APPEARANCE_CRITERIA.map((criterion) => [
      criterion.name,
      selectValue(criterion),
    ]),
  );

export const NO_APPEARANCE = createAppearance(() => '');

/** 바꾼 종류의 동물에게도 묻는 값만 남긴다 */
export const keepForSpecies = (appearance, species) =>
  createAppearance(({ name, isAskedFor }) =>
    isAskedFor(species) ? appearance[name] : '',
  );

const selectedCriteria = (appearance) =>
  APPEARANCE_CRITERIA.filter(({ name }) => appearance[name]);

export const hasAppearance = (appearance) =>
  selectedCriteria(appearance).length > 0;

// ── 공고와 비교 ────────────────────────────────────────────

const scoreCriterion = (criterion, notice, value) => {
  if (criterion.isUnknown(notice)) return SCORE.UNKNOWN;
  if (criterion.isMatch(notice, value)) return criterion.matchScore;
  return criterion.isNear(notice, value) ? SCORE.NEAR : SCORE.MISMATCH;
};

/** 고른 조건과 어긋나는 값이 하나도 없는지. 공고에 값이 없거나 비슷하면 어긋나지 않는 것으로 본다 */
export const isSimilar = (notice, appearance) =>
  selectedCriteria(appearance).every(
    (criterion) =>
      scoreCriterion(criterion, notice, appearance[criterion.name]) >
      SCORE.MISMATCH,
  );

/** 외형 조건과 비슷한 정도. 보호소 표기에 오기가 있어 공고를 거르지 않고 정렬에만 쓴다 */
export const similarity = (notice, appearance) =>
  selectedCriteria(appearance).reduce(
    (total, criterion) =>
      total + scoreCriterion(criterion, notice, appearance[criterion.name]),
    0,
  );
