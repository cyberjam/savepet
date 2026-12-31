import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';
import { centerOf } from './support/touch.js';

const FIRST_PHOTOS = '**/photo/*-1.webp';
const SECOND_PHOTOS = '**/photo/*-2.webp';
const FAILURE_MESSAGE = '사진을 불러오지 못했어요.';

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
