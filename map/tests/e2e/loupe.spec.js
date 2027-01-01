/** 돋보기를 막으면 브라우저 대신 click 을 보낸다(loupe.js). 탭과 끌기가 이전과 똑같이 동작하는지 확인한다 */
import { pretendIos } from './support/pretendIos.js';
import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';
import {
  centerOf,
  drag,
  moveFingers,
  tapAndHold,
  tapTwice,
} from './support/touch.js';

const DRAG_MS = 200;
/** 확대와 이동이 모두 끝나는 시간 */
const SETTLE_MS = 1500;
/** 돋보기는 나오지만 더블 탭으로 보기에는 늦은 간격 */
const LATE_GAP_MS = 320;
/** 두 번째로 누를 때만 기본 동작을 막는다. 첫 번째부터 막으면 입력창의 초점이 풀리지 않는다 */
const ONLY_SECOND = [false, true];

/** 화면에서 생기는 이벤트를 모은다. 기본 동작을 막았는지는 처리가 끝난 뒤에 확인한다 */
const collectEvents = (page, type) =>
  page.evaluateHandle((eventType) => {
    const events = [];
    window.addEventListener(eventType, (event) => events.push(event), {
      capture: true,
    });
    return events;
  }, type);

const countEvents = (events) => events.evaluate(({ length }) => length);

const listPrevented = (presses) =>
  presses.evaluate((events) =>
    events.map(({ defaultPrevented }) => defaultPrevented),
  );

/** 탭한 자리에서 shift 만큼 옆을 이어서 누르고, 손을 떼지 않은 채 끈다 */
const tapAndDrag = async (page, [x, y], { shift = 0, by: [dx, dy] }) => {
  await page.touchscreen.tap(x, y);
  await moveFingers(page, {
    from: [[x + shift, y]],
    to: [[x + shift + dx, y + dy]],
    durationMs: DRAG_MS,
  });
};

const findCrowdedPin = async (map) =>
  map.clusterPin(CROWDED_TOWN, await map.readCount());

test.beforeEach(async ({ map, page }) => {
  await pretendIos(page, { isHomeScreenApp: true });
  await map.reload();
  await map.searchPlace(CROWDED_TOWN);
});

test('지도를 더블 탭하면 두 번째 탭의 돋보기를 막고 확대한다', async ({
  map,
  page,
}) => {
  const initialWidth = await map.readSearchAreaWidth();
  const presses = await collectEvents(page, 'touchstart');
  await tapTwice(page, await map.findEmptyPoint());
  await expect
    .poll(() => map.readSearchAreaWidth())
    .toBeGreaterThan(initialWidth * 1.5);
  expect(await listPrevented(presses)).toEqual(ONLY_SECOND);
});

test('두 번째 탭에서 손가락이 조금 밀려도 확대한다', async ({ map, page }) => {
  const initialWidth = await map.readSearchAreaWidth();
  await tapAndDrag(page, await map.findEmptyPoint(), { by: [0, 12] });
  await expect
    .poll(() => map.readSearchAreaWidth())
    .toBeGreaterThan(initialWidth * 1.5);
});

test('핀을 두 번 탭해도 두 번째 탭의 돋보기를 막는다', async ({
  map,
  page,
}) => {
  const presses = await collectEvents(page, 'touchstart');
  await tapTwice(page, await centerOf(await findCrowdedPin(map)));
  expect(await listPrevented(presses)).toEqual(ONLY_SECOND);
});

test('크게 본 사진을 더블 탭하면 두 번째 탭의 돋보기를 막고 확대한다', async ({
  map,
  page,
}) => {
  await map.startReview();
  const photo = (await map.enlargePhoto()).locator('img').first();
  const { width, height } = await photo.boundingBox();
  const presses = await collectEvents(page, 'touchstart');
  await tapTwice(page, [width / 4, height / 4]);
  expect((await photo.boundingBox()).width).toBeGreaterThan(width * 2);
  expect(await listPrevented(presses)).toEqual(ONLY_SECOND);
});

test('사진을 넘긴 직후 되돌려 밀 수 있게, 길게 민 다음의 누르기는 막지 않는다', async ({
  map,
  page,
}) => {
  await map.startReview();
  const [x, y] = await centerOf(await map.enlargePhoto());
  const [left, right] = [x - 100, x + 100].map((edgeX) => [edgeX, y]);
  const presses = await collectEvents(page, 'touchstart');
  const startMs = Date.now();
  await drag(page, { from: right, to: left, durationMs: 200, startMs });
  // 손을 떼고 0.1초 뒤에 다시 민다
  await drag(page, { from: left, to: right, startMs: startMs + 300 });
  expect(await listPrevented(presses)).toEqual([false, false]);
});

test('지도를 탭한 직후 바로 옆의 핀을 탭하면 핀이 눌린다', async ({
  map,
  page,
}) => {
  const pin = await findCrowdedPin(map);
  const [x, y] = await centerOf(pin);
  // 크롬은 핀에서 가까운 곳을 탭하면 핀을 탭한 것으로 바꾼다
  await page.touchscreen.tap(x - 40, y);
  await page.touchscreen.tap(x, y);
  await expect(pin).toHaveCount(0);
});

test('지도를 탭한 직후 바로 옆의 핀에서 끌면 핀이 눌리지 않고 지도가 움직인다', async ({
  map,
  page,
}) => {
  const pin = await findCrowdedPin(map);
  const [x, y] = await centerOf(pin);
  const clicks = await collectEvents(page, 'click');
  await tapAndDrag(page, [x - 40, y], { shift: 40, by: [90, 0] });
  await page.waitForTimeout(SETTLE_MS);
  expect((await centerOf(pin))[0] - x).toBeGreaterThan(60);
  // 처음 탭한 것만 남는다
  expect(await countEvents(clicks)).toBe(1);
});

test('탭한 직후 같은 자리를 길게 누르면 길게 누른 것으로만 처리한다', async ({
  map,
  page,
}) => {
  const clicks = await collectEvents(page, 'click');
  const longPresses = await collectEvents(page, 'contextmenu');
  await tapAndHold(page, {
    at: await map.findEmptyPoint(),
    gapMs: LATE_GAP_MS,
  });
  await expect(map.toast).toContainText('실종 위치를 여기로 변경할까요?');
  expect(await countEvents(longPresses)).toBe(1);
  // 처음 탭한 것만 남는다
  expect(await countEvents(clicks)).toBe(1);
});

test('더블 탭한 손가락을 떼지 않고 끌면 끈 만큼만 확대된다', async ({
  map,
  page,
}) => {
  const initialWidth = await map.readSearchAreaWidth();
  await tapAndDrag(page, await map.findEmptyPoint(), { by: [0, 100] });
  await page.waitForTimeout(SETTLE_MS);
  const ratio = (await map.readSearchAreaWidth()) / initialWidth;
  expect(ratio).toBeGreaterThan(1.3);
  // 더블 탭의 확대까지 더해지면 이보다 커진다
  expect(ratio).toBeLessThan(2.2);
});
