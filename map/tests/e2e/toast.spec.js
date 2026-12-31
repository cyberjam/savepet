import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';
import { centerOf, moveFingers } from './support/touch.js';

const TABLET_SIZE = { width: 820, height: 1180 };

const bottomOf = ({ y, height }) => y + height;

test.beforeEach(async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
});

test('알림은 다른 곳을 누르면 바로 사라진다', async ({ map }) => {
  await map.shareMap();
  await expect(map.toast).toBeVisible();
  await map.dismissToast();
});

test('되돌리기를 두 번 탭해도 뒤에 있던 하단 바와 사진은 눌리지 않는다', async ({
  map,
  page,
}) => {
  const answeredButton = page.locator('#answered-button');
  await map.startReview();
  await map.answer('저장');
  await map.closeSheet();
  await map.openAnswered();
  await map.tiles.first().click();
  await map.answer('우리 아이 아니에요');
  await expect(answeredButton).toHaveAccessibleName('저장');

  await map.waitForDoubleTapGuard();
  const undoButton = map.toast.getByRole('button', { name: '되돌리기' });
  const [x, y] = await centerOf(undoButton);
  await page.touchscreen.tap(x, y);
  await expect(answeredButton).toHaveAccessibleName('저장, 1마리');
  await page.touchscreen.tap(x, y);
  await map.waitForDoubleTapGuard();
  await expect(map.sheet).toBeHidden();
  await expect(map.list).toContainText('저장한 공고');
});

test('카드가 오른쪽에 뜨는 넓은 화면에서는 알림이 카드를 가리지 않는다', async ({
  map,
  page,
}) => {
  await page.setViewportSize(TABLET_SIZE);
  await map.startReview();
  await map.waitForDoubleTapGuard();
  await page.locator('.thumb').last().click();
  await page.keyboard.press('ArrowRight');
  await expect(map.toast).toContainText('마지막 공고예요');
  const toast = await map.toast.boundingBox();
  const sheet = await map.sheet.boundingBox();
  expect(toast.x + toast.width).toBeLessThanOrEqual(sheet.x);
  const panel = await page.locator('#status-panel').boundingBox();
  expect(toast.y + toast.height).toBeLessThanOrEqual(panel.y);
});

test('휴대폰에서는 알림이 하단 바의 첫 줄을 대신하고, 글이 길면 위로만 늘어난다', async ({
  map,
  page,
}) => {
  const panel = page.locator('#status-panel');
  await map.shareMap();
  await expect(map.toast).toBeVisible();
  await expect(page.locator('#panel-summary')).toHaveCSS('opacity', '0');
  const bar = await panel.boundingBox();
  expect(await map.toast.boundingBox()).toEqual(bar);

  const message = map.toast.locator('p');
  await message.evaluate((node) =>
    node.replaceChildren('두 줄로 적어야 하는 긴 알림 '.repeat(3)),
  );
  const long = await map.toast.boundingBox();
  expect(long.y).toBeLessThan(bar.y);
  expect(bottomOf(long)).toBeCloseTo(bottomOf(bar), 0);
  const dock = await page.locator('#dock').boundingBox();
  expect(bottomOf(await message.boundingBox())).toBeLessThanOrEqual(dock.y);
});

test('알림이 떠 있어도 하단 바의 버튼을 누를 수 있고, 지도를 움직여도 줄어들지 않는다', async ({
  map,
  page,
}) => {
  await map.selectRadius(3);
  await map.shareMap();
  await moveFingers(page, {
    from: [[60, 300]],
    to: [[100, 340]],
    durationMs: 200,
    onMoved: () =>
      expect(page.locator('#status-panel')).not.toHaveClass(/folded/),
  });
  await expect(map.toast).toBeVisible();
  // 알림이 버튼을 가리면 저절로 사라질 때까지 기다렸다가 누르게 되므로 짧게 잡는다
  await page.locator('#radius-button').click({ timeout: 2000 });
  await expect(map.toast).toBeHidden();
  await expect(page.locator('#radius-button')).toHaveText('5km');
});

test('넓은 화면에서도 알림을 하단 바 위의 안내 자리에 띄운다', async ({
  map,
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await map.searchPlace(CROWDED_TOWN);
  await map.shareMap();
  await expect(map.toast).toBeVisible();
  const toast = await map.toast.boundingBox();
  const status = await page.locator('#panel-summary').boundingBox();
  expect(toast.y).toBeCloseTo(status.y, 0);
});
