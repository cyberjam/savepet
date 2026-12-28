/** 사진 목록의 열 수. 두 손가락을 벌리면 줄고 오므리면 는다 */

export const DEFAULT_COLUMNS = 3;
const MIN_COLUMNS = 1;
/** 더 늘리면 휴대폰에서 어떤 동물인지 알아보기 어렵다 */
const MAX_COLUMNS = 5;

/** 가장 크거나 작을 때 더 벌리거나 오므리면 이만큼만 따라가고, 손을 떼면 되돌아온다 */
const OVERSTRETCH = 0.12;

/** 손가락을 대기만 했는데 열이 늘지 않게 두는 여유 */
const COLUMN_SLACK = 0.08;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const clampColumns = (columns) =>
  clamp(columns, MIN_COLUMNS, MAX_COLUMNS);

/** 손가락 사이가 ratio 배로 벌어졌을 때, 사진 크기에 맞는 열 수. 정수가 아닐 수 있다 */
const idealColumns = (startColumns, ratio) =>
  clamp(
    startColumns / ratio,
    MIN_COLUMNS * (1 - OVERSTRETCH),
    MAX_COLUMNS * (1 + OVERSTRETCH),
  );

/**
 * 손가락을 움직이는 동안의 열 수와 배율. 배율을 곱하면 사진이 손가락을 따라 끊김 없이 커지고 작아진다.
 * 화면 옆이 비지 않게, 열을 넉넉히 두고 확대한다.
 */
export const whilePinching = (startColumns, ratio) => {
  const ideal = idealColumns(startColumns, ratio);
  const columns = clampColumns(Math.ceil(ideal - COLUMN_SLACK));
  return { columns, scale: columns / ideal };
};

/** 손을 뗐을 때의 열 수와, 제자리로 줄이거나 늘리기 시작할 배율 */
export const afterPinch = (startColumns, ratio) => {
  const ideal = idealColumns(startColumns, ratio);
  const columns = clampColumns(Math.round(ideal));
  return { columns, scale: columns / ideal };
};
