/** min 과 max 사이의 값으로 바꾼다 */
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
