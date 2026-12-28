import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';
import { centerOf } from './support/touch.js';

const TABLET_SIZE = { width: 820, height: 1180 };

test.beforeEach(async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
});

/** PC 에서 마우스로 고르면 change 에 이어 click 도 온다 */
test('특징을 고른 클릭으로는 알림이 사라지지 않고, 다른 곳을 누르면 바로 사라진다', async ({
  map,
  page,
}) => {
  await map.openPopover('filter-chips');
  const color = page.getByLabel('색상');
  await color.selectOption({ label: '흰색' });
  await color.dispatchEvent('click');
  await expect(map.toast).toBeVisible();
  await page.keyboard.press('Escape');
  await map.dismissToast();
});

test('되돌리기를 두 번 탭해도 그 자리에 다시 나타난 버튼은 눌리지 않는다', async ({
  map,
  page,
}) => {
  const heldButton = page.getByRole('button', {
    name: '보류한 1마리 다시 보기',
  });
  await map.startReview();
  await map.answer('보류');
  await map.closeSheet();
  await heldButton.click();
  await map.answer('우리 아이 아니에요');
  await expect(heldButton).toBeHidden();

  await map.waitForDoubleTapGuard();
  const undoButton = map.toast.getByRole('button', { name: '되돌리기' });
  const [x, y] = await centerOf(undoButton);
  await page.touchscreen.tap(x, y);
  await expect(heldButton).toBeVisible();
  await page.touchscreen.tap(x, y);
  await map.waitForDoubleTapGuard();
  await expect(map.sheet).toBeHidden();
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

test('휴대폰에서는 알림을 하단 바 바로 위의 안내 자리에 같은 높이로 띄운다', async ({
  map,
  page,
}) => {
  const expectInPlaceOfStatus = async () => {
    const summary = page.locator('#panel-summary');
    await expect(summary).toHaveCSS('opacity', '0');
    const toast = await map.toast.boundingBox();
    const status = await summary.boundingBox();
    expect(toast.y).toBeCloseTo(status.y, 0);
    expect(toast.height).toBeCloseTo(status.height, 0);
    expect(toast.x + toast.width / 2).toBeCloseTo(
      page.viewportSize().width / 2,
      0,
    );
  };
  await map.shareMap();
  await expect(map.toast).toBeVisible();
  await expectInPlaceOfStatus();

  await page.getByRole('button', { name: '실종 위치 초기화' }).click();
  await expect(map.toast).toContainText('초기화했어요');
  await expectInPlaceOfStatus();
});

[
  { width: 320, height: 664 },
  { width: 390, height: 664 },
  { width: 1000, height: 768 },
].forEach(({ width, height }) =>
  test(`폭 ${width}px 에서 알림이 후보와 보류 버튼을 가리지 않는다`, async ({
    map,
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await map.startReview();
    await map.answer('보류');
    await map.answer('우리 아이 같아요');
    await map.closeSheet();
    await map.shareMap();
    await expect(map.toast).toBeVisible();
    const toast = await map.toast.boundingBox();
    const buttons = page.locator('#marked-notices button');
    await expect(buttons).toHaveCount(2);
    const bottoms = await buttons.evaluateAll((nodes) =>
      nodes.map((node) => node.getBoundingClientRect().bottom),
    );
    bottoms.forEach((bottom) => expect(bottom).toBeLessThanOrEqual(toast.y));
  }),
);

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
