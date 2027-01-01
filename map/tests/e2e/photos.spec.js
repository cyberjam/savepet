import { CROWDED_TOWN } from './support/sampleSite.js';
import { animatedTest, expect, test } from './support/test.js';
import {
  centerOf,
  drag,
  moveFingers,
  spread,
  tapTwice,
} from './support/touch.js';

const FIRST_PHOTOS = '**/photo/*-1.webp';
const SECOND_PHOTOS = '**/photo/*-2.webp';
const FAILURE_MESSAGE = '사진을 불러오지 못했어요.';
const PINCH_MS = 300;

/** 찾는 내용이 있는 공고가 나올 때까지 카드를 넘긴다 */
const findCardWith = async (map, target) => {
  if (await target.isVisible()) return;
  await map.showNextNotice();
  await findCardWith(map, target);
};

/** 사진이 여러 장인 공고를 찾고, 다른 사진을 보는 버튼을 돌려준다 */
const findNoticeWithPhotos = async (map) => {
  const pageButton = map.sheet.getByRole('button', { name: /다른 사진 보기$/ });
  await findCardWith(map, pageButton);
  return pageButton;
};

/** 사진을 크게 보고 첫 사진을 돌려준다 */
const enlargeFirstPhoto = async (map) =>
  (await map.enlargePhoto()).locator('img').first();

/** 흐린 사진 위의 '사진 보기' 버튼 */
const revealButtonOf = (map) =>
  map.sheet.getByRole('button', { name: '사진 보기', exact: true });

const touchAt = (clientX) => {
  const touches = [{ identifier: 0, clientX, clientY: 600 }];
  return { touches, changedTouches: touches };
};

test.beforeEach(async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
});

test('사진이 없는 공고에서는 공식 공고를 열거나 보호소에 전화할 수 있다', async ({
  map,
  page,
}) => {
  await map.startReview();
  const message = page.locator('.photo-message', {
    hasText: '사진을 받지 못한 공고예요',
  });
  await findCardWith(map, message);
  await expect(
    message.getByRole('link', { name: '공식 사이트에서 사진 확인' }),
  ).toHaveAttribute('href', /protectionDtl\.do\?desertionNo=\d+$/);
  await expect(
    message.getByRole('link', { name: /전화 걸기$/ }),
  ).toHaveAttribute('href', /^tel:[\d-]+$/);
});

test('목록은 흐린 사진에 이유를 적고, 사진 보기를 누른 뒤에는 원래 사진을 보여 준다', async ({
  map,
}) => {
  await map.openList();
  const missing = map.tiles.filter({ hasText: '사진 없음' }).first();
  await expect(missing).toHaveAccessibleName(/사진 없음/);
  await expect(missing.locator('img')).toHaveCount(0);

  const covered = map.tiles.filter({ hasText: '부상·질병' }).first();
  await expect(covered).toHaveAccessibleName(/부상·질병/);
  await expect(covered.locator('img')).toHaveAttribute('src', /^face\//);
  const tile = map.tiles.nth(
    await covered.evaluate((node) =>
      [...node.parentNode.children].indexOf(node),
    ),
  );
  await tile.click();
  const cover = map.sheet.locator('.photo-viewer .face');
  await expect(cover).toHaveCSS('background-image', /\/face\//);
  await revealButtonOf(map).click();
  await expect(cover).toHaveCount(0);

  await map.closeCard();
  await expect(tile).not.toContainText('부상·질병');
  await expect(tile.locator('img')).toHaveAttribute('src', /^photo\//);
});

test('사진 보기를 두 번 탭해도 그 자리에 나타난 사진은 커지지 않는다', async ({
  map,
  page,
}) => {
  await map.startReview();
  const revealButton = revealButtonOf(map);
  await findCardWith(map, revealButton);
  await map.waitForDoubleTapGuard();
  const [x, y] = await centerOf(revealButton);
  await page.touchscreen.tap(x, y);
  await expect(revealButton).toBeHidden();
  await page.touchscreen.tap(x, y);
  await map.waitForDoubleTapGuard();
  await expect(
    map.sheet.getByRole('button', { name: /사진 크게 보기$/ }),
  ).toBeVisible();
});

test('크게 본 사진을 더블 탭하면 그 자리가 커지고, 다시 더블 탭하면 돌아온다', async ({
  map,
  page,
}) => {
  await map.startReview();
  const photo = await enlargeFirstPhoto(map);
  const whole = await photo.boundingBox();
  const at = [whole.width * 0.75, whole.height / 2];
  await tapTwice(page, at);
  const zoomed = await photo.boundingBox();
  expect(zoomed.width).toBeGreaterThan(whole.width * 2);
  // 탭한 부분이 손가락 아래에 그대로 있다
  expect((at[0] - zoomed.x) / zoomed.width).toBeCloseTo(0.75);

  await tapTwice(page, at);
  expect(await photo.boundingBox()).toEqual(whole);
});

animatedTest('빠르게 세 번 탭해도 끝까지 커진다', async ({ map, page }) => {
  await map.startReview();
  const photo = await enlargeFirstPhoto(map);
  const { width } = await photo.boundingBox();
  const at = await centerOf(photo);
  await tapTwice(page, at);
  await page.touchscreen.tap(...at);
  await expect(async () => {
    const zoomed = await photo.boundingBox();
    expect(zoomed.width).toBeCloseTo(width * 2.5);
  }).toPass();
});

test('확대한 사진을 밀면 다음 사진으로 넘어가거나 닫히지 않고 움직인다', async ({
  map,
  page,
}) => {
  await map.startReview();
  const pageButton = await findNoticeWithPhotos(map);
  const photo = await enlargeFirstPhoto(map);
  const [x, y] = await centerOf(photo);
  await spread(page, { center: [x, y], gaps: [60, 180], durationMs: PINCH_MS });
  const { x: left } = await photo.boundingBox();
  await drag(page, { from: [x, y], to: [x - 100, y + 200] });
  expect((await photo.boundingBox()).x).toBeCloseTo(left - 100);
  await expect(pageButton).toBeHidden();

  await tapTwice(page, [x, y]);
  await expect(pageButton).toHaveText(/^1 \//);
});

test('크게 본 사진에서 순번 버튼을 빠르게 두 번 눌러도 확대하지 않는다', async ({
  map,
  page,
}) => {
  await map.startReview();
  const pageButton = await findNoticeWithPhotos(map);
  await map.enlargePhoto();
  await tapTwice(page, await centerOf(pageButton));
  // 확대하면 순번 버튼이 사라진다
  await expect(pageButton).toBeVisible();
});

test('크게 본 사진도 옆으로 밀어 넘긴다', async ({ map, page }) => {
  await map.startReview();
  const pageButton = await findNoticeWithPhotos(map);
  const [x, y] = await centerOf(await map.enlargePhoto());
  await drag(page, { from: [x + 120, y], to: [x - 120, y] });
  await expect(pageButton).toHaveText(/^2 \//);
});

test('확대한 채 휴대폰을 돌리면 다시 사진 전체가 보인다', async ({
  map,
  page,
}) => {
  await map.startReview();
  const photo = await enlargeFirstPhoto(map);
  await tapTwice(page, await centerOf(photo));
  await expect(photo).not.toHaveCSS('transform', 'none');
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: height, height: width });
  await expect(photo).toHaveCSS('transform', 'none');
});

test('태블릿을 쥔 손가락이 옆의 카드에 닿아 있어도, 사진을 밀 때 확대되지 않는다', async ({
  map,
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await map.startReview();
  const photo = await enlargeFirstPhoto(map);
  const thumb = await centerOf(map.sheetTitle);
  const [x, y] = await centerOf(photo);
  await moveFingers(page, {
    from: [thumb, [x, y]],
    to: [thumb, [x - 150, y]],
    durationMs: PINCH_MS,
  });
  await expect(photo).toHaveCSS('transform', 'none');
});

test('스와이프하는 사이에 카드를 닫아도 오류가 나지 않는다', async ({
  map,
  page,
}) => {
  await map.startReview();
  const profile = page.locator('#sheet .profile');
  await profile.dispatchEvent('touchstart', touchAt(300));
  await page.keyboard.press('Escape');
  await profile.dispatchEvent('touchend', touchAt(100));
  await expect(map.sheet).toBeHidden();
});

test.describe('사진을 받지 못했을 때', () => {
  test.use({ failsOnProblem: false });

  test('그 사진으로 넘기면 다시 받는다', async ({ map, page }) => {
    await page.route(SECOND_PHOTOS, (route) => route.abort());
    await map.startReview();
    const pageButton = await findNoticeWithPhotos(map);
    await expect(map.sheet.getByText(FAILURE_MESSAGE)).toBeAttached();

    await page.unroute(SECOND_PHOTOS);
    await pageButton.click();
    await expect(pageButton).toHaveText(/^2 \//);
    await expect(map.sheet.getByText(FAILURE_MESSAGE)).toHaveCount(0);
  });

  test('다시 시도를 누르면 크게 보기로 바뀌지 않고 사진을 다시 받는다', async ({
    map,
    page,
  }) => {
    await page.route(FIRST_PHOTOS, (route) => route.abort());
    await map.startReview();
    await findNoticeWithPhotos(map);
    const retryButton = map.sheet.getByRole('button', { name: '다시 시도' });
    await expect(retryButton).toBeVisible();

    await page.unroute(FIRST_PHOTOS);
    await retryButton.tap();
    await expect(retryButton).toHaveCount(0);
    await expect(
      map.sheet.getByRole('button', { name: /사진 크게 보기$/ }).first(),
    ).toBeVisible();
  });
});
