/** 공고 카드의 외형: 털색, 성별, 나이, 체중을 짧게 적은 표 */
import { SEX_LABEL } from '../../domain/notice.js';
import { element } from '../dom.js';
import { icon } from '../icons.js';
import { describeAge, describeColor, listSwatches } from './noticeText.js';

const SEX_ICON_SIZE = 16;
const SEX_ICONS = { male: 'male', female: 'female' };

const createTrait = (label, picture) =>
  label && element('li', '', picture, label);

const createSwatches = (swatches) =>
  swatches.length > 0 &&
  element(
    'span',
    'swatches',
    ...swatches.map((name) => element('i', `swatch-${name}`)),
  );

const createSexIcon = (sex) =>
  SEX_ICONS[sex] && icon(SEX_ICONS[sex], SEX_ICON_SIZE);

/** 표기가 없는 항목은 뺀다 */
export const createTraits = (notice) => {
  const { sex, weightKg } = notice;
  return element(
    'ul',
    'traits',
    createTrait(describeColor(notice), createSwatches(listSwatches(notice))),
    createTrait(SEX_LABEL[sex], createSexIcon(sex)),
    createTrait(describeAge(notice)),
    createTrait(weightKg && `${weightKg}kg`),
  );
};
