import { SPECIES } from '../../domain/notice.js';

/** 동물 종류 버튼. 조건 칩과 현황판이 같은 이름과 순서를 쓴다 */
export const SPECIES_CHOICES = [
  { value: SPECIES.DOG, label: '강아지' },
  { value: SPECIES.CAT, label: '고양이' },
];

const TURNS = [null, ...SPECIES_CHOICES.map(({ value }) => value)];

/** 휴대폰의 하단 바에서 버튼을 누를 때마다 바뀌는 순서: 전체, 강아지, 고양이 */
export const nextSpecies = (species) =>
  TURNS[(TURNS.indexOf(species) + 1) % TURNS.length];
