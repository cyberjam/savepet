/**
 * 크게 본 사진의 배율과 위치 계산.
 * x, y 는 사진의 가운데가 화면 가운데에서 벗어난 거리(px)다. 손가락의 자리도 화면 가운데에서 잰다.
 */

import { clamp } from '../clamp.js';

/** 확대하지 않아 사진 전체가 보이는 상태 */
export const WHOLE = { scale: 1, x: 0, y: 0 };

const DOUBLE_TAP_SCALE = 2.5;

/** 저장한 사진은 긴 변이 720px 이하라서, 더 확대해도 흐려지기만 한다 */
const MAX_SCALE = 4;

/** 손을 뗐을 때 이보다 작으면 되돌린다. 조금만 커져 있으면 사진이 옆으로 넘어가지 않는 이유를 알 수 없다 */
const MIN_ZOOMED_SCALE = 1.15;

/** 손을 뗀 순간의 속도가 CSS 의 0.3초 ease-out 으로 이어지는 시간 */
const GLIDE_MS = 175;

/** 손을 떼기 전 이 시간 동안 움직인 거리로 속도를 잰다 */
const RECENT_MS = 100;

/** 이보다 짧게 움직였으면 이만큼 걸린 것으로 본다. 손을 떼며 흔들린 것이 빠르게 민 것으로 계산되지 않는다 */
const MIN_DURATION_MS = 50;

/** 비율을 유지한 채 화면을 벗어나지 않게 맞춘 사진의 크기 */
const fitPhoto = ({ photo, screen }) => {
  const ratio = Math.min(
    screen.width / photo.width,
    screen.height / photo.height,
  );
  return { width: photo.width * ratio, height: photo.height * ratio };
};

/** 사진의 가장자리가 화면 안으로 들어오지 않게 한다. 화면보다 작은 쪽은 가운데에 둔다 */
const keepOnScreen = ({ scale, x, y }, sizes) => {
  const { screen } = sizes;
  const fitted = fitPhoto(sizes);
  const maxX = Math.max(0, (fitted.width * scale - screen.width) / 2);
  const maxY = Math.max(0, (fitted.height * scale - screen.height) / 2);
  return { scale, x: clamp(x, -maxX, maxX), y: clamp(y, -maxY, maxY) };
};

/**
 * 손가락이 닿은 부분이 손가락을 따라가게 확대하고 옮긴다.
 * @param {{ scale: number, x: number, y: number }} placement  손가락을 댔을 때의 배율과 위치
 * @param {object} fingers
 * @param {{ x: number, y: number }} fingers.from  손가락을 댄 자리. 두 손가락이면 그 가운데
 * @param {{ x: number, y: number }} fingers.to  옮긴 자리
 * @param {number} fingers.ratio  손가락 사이가 처음의 몇 배로 벌어졌는지
 * @param {{ photo: { width, height }, screen: { width, height } }} sizes
 */
export const follow = (placement, { from, to, ratio }, sizes) => {
  const scale = clamp(placement.scale * ratio, WHOLE.scale, MAX_SCALE);
  const growth = scale / placement.scale;
  const x = to.x - (from.x - placement.x) * growth;
  const y = to.y - (from.y - placement.y) * growth;
  return keepOnScreen({ scale, x, y }, sizes);
};

/** 더블 탭한 자리를 확대한다. 이미 확대했으면 되돌린다 */
export const toggle = (placement, point, sizes) =>
  placement.scale > WHOLE.scale
    ? WHOLE
    : follow(
        placement,
        { from: point, to: point, ratio: DOUBLE_TAP_SCALE },
        sizes,
      );

/**
 * 손을 뗄 때의 속도(px/ms).
 * @param {{ x: number, y: number, time: number }[]} moves  손가락이 지난 자리와 시각
 * @param {number} releasedAt
 */
export const velocityOf = (moves, releasedAt) => {
  const recent = moves.filter(({ time }) => releasedAt - time <= RECENT_MS);
  if (recent.length === 0) return { x: 0, y: 0 };
  const [first, last] = [recent.at(0), recent.at(-1)];
  const duration = Math.max(last.time - first.time, MIN_DURATION_MS);
  return {
    x: (last.x - first.x) / duration,
    y: (last.y - first.y) / duration,
  };
};

/** 손을 뗀 뒤 멈출 배율과 위치 */
export const settle = (placement, velocity, sizes) => {
  if (placement.scale < MIN_ZOOMED_SCALE) return WHOLE;
  const x = placement.x + velocity.x * GLIDE_MS;
  const y = placement.y + velocity.y * GLIDE_MS;
  return keepOnScreen({ ...placement, x, y }, sizes);
};
