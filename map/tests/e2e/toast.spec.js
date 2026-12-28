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
  await page.locator('.thumb').last().click();
  await page.keyboard.press('ArrowRight');
  await expect(map.toast).toContainText('마지막 공고예요');
  const toast = await map.toast.boundingBox();
  const sheet = await map.sheet.boundingBox();
  expect(toast.x + toast.width).toBeLessThanOrEqual(sheet.x);
  const panel = await page.locator('#status-panel').boundingBox();
  expect(toast.y + toast.height).toBeLessThanOrEqual(panel.y);
});

test('휴대폰에서는 알림을 가운데에 띄우고 실종 위치 지정 버튼을 가리지 않는다', async ({
  map,
  page,
}) => {
  const expectCentered = async () => {
    const { x, width } = await map.toast.boundingBox();
    expect(x + width / 2).toBeCloseTo(page.viewportSize().width / 2, 0);
  };
  await map.shareMap();
  await expect(map.toast).toBeVisible();
  await expectCentered();

  await page.getByRole('button', { name: '실종 위치 초기화' }).click();
  await expect(map.toast).toContainText('초기화했어요');
  await expectCentered();
  const toast = await map.toast.boundingBox();
  const startButton = await page.locator('#start-search').boundingBox();
  expect(toast.y + toast.height).toBeLessThanOrEqual(startButton.y);
});
