import { SPECIES_CHOICES } from './speciesChoices.js';

/** 종류를 가리지 않는 '전체'의 값은 null */
const SPECIES_FILTERS = [{ value: null, label: '전체' }, ...SPECIES_CHOICES];

/** 종류 칩에 적을 이름과 전국 공고 수 */
export const listSpeciesFilters = ({ catalog: { notices }, state }) =>
  SPECIES_FILTERS.map(({ value, label }) => ({
    value,
    label,
    count: notices.filter(({ species }) => value === null || species === value)
      .length,
    isSelected: state.species === value,
  }));
