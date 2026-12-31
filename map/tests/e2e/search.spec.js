import { CROWDED_TOWN } from './support/sampleSite.js';
import { LOW_SCREEN } from './support/screens.js';
import { expect, test } from './support/test.js';
import { centerOf, drag } from './support/touch.js';

test('동 이름으로 실종 위치를 지정하면 주변 공고를 보여 준다', async ({
  map,
  page,
}) => {
  await map.searchInput.fill(CROWDED_TOWN);
  await expect(map.searchResults.first()).toContainText(CROWDED_TOWN);
  await map.searchInput.press('Enter');

  await expect(map.title).toHaveText(`${CROWDED_TOWN} 반경 10km`);
  await expect(map.nextButton).toHaveText('공고 목록 보기');
  expect(await map.readCount()).toBeGreaterThan(0);
  await expect(page.locator('.lost-marker')).toBeVisible();
});

test('시·군·구로 검색하면 경계에서 잰 범위를 그리고 정확한 위치를 권한다', async ({
  map,
  page,
}) => {
  await map.searchPlace('서초구');
  await expect(map.title).toHaveText(/^서초구 및 반경 \d+km$/);
  await expect(map.toast).toContainText('동·역 이름으로 검색하면');
  await expect(page.locator('path.search-border')).toBeVisible();
  await expect(page.locator('.lost-marker')).toHaveCount(0);

  await map.selectRadius(3);
  const narrow = await map.readSearchAreaWidth();
  const border = await page.locator('path.search-border').boundingBox();
  expect(narrow).toBeGreaterThan(border.width);

  // 저장된 조건으로 다시 열어도 같은 범위를 그린다
  await map.reload();
  await expect(page.locator('path.search-border')).toBeVisible();
});

test('범위를 늦게 받는 동안 취소한 시·군·구는 나중에도 지정하지 않는다', async ({
  map,
  page,
}) => {
  let sendArea;
  const isReleased = new Promise((resolve) => {
    sendArea = resolve;
  });
  await page.route('**/base/areas/**', async (route) => {
    await isReleased;
    await route.continue();
  });
  await map.searchPlace(CROWDED_TOWN);
  await map.searchInput.fill('서초구');
  const response = page.waitForResponse('**/base/areas/**');
  await map.searchResults.first().click();
  await expect(map.searchInput).toHaveValue('서초구 (서울)');
  await page.locator('#clear-place').click();
  await expect(map.toast).toContainText('실종 위치를 초기화했어요');

  sendArea();
  await response;
  await expect(map.toast).toContainText('실종 위치를 초기화했어요');
  await expect(page.locator('path.search-area')).toHaveCount(0);
});

test.describe('시·군·구의 범위를 받지 못하면', () => {
  test.use({ failsOnProblem: false });

  test('중심에서 반경을 잰 원을 그린다', async ({ map, page }) => {
    await page.route('**/base/areas/**', (route) => route.abort());
    await map.searchPlace('서초구');
    await expect(page.locator('path.search-area')).toBeVisible();
    await expect(page.locator('path.search-border')).toHaveCount(0);
    await expect(page.locator('.lost-marker')).toBeVisible();
  });
});

test('찾을 수 없는 이름이면 다시 입력하도록 안내한다', async ({ map }) => {
  await map.searchInput.fill('없는지명');
  await expect(map.resultList).toContainText('검색 결과가 없어요');
});

test('읍·면까지 쓴 주소로 리를 찾고, 없는 리이면 읍·면을 제시한다', async ({
  map,
}) => {
  await map.searchInput.fill('상주시 외서면 없는리');
  await expect(map.resultList).toContainText('대신 외서면을 선택하세요');
  await expect(map.searchResults.first()).toContainText('외서면');

  await map.searchInput.fill('상주시 외서면 우산리');
  await expect(map.searchResults).toHaveCount(1);
  await map.searchInput.press('Enter');
  await expect(map.title).toHaveText(/^우산리 반경/);
});

test('같은 이름이 여러 곳이면 한 번 더 묻는다', async ({ map }) => {
  await map.searchInput.fill('신사동');
  await expect(map.searchResults.first()).toBeVisible();
  await map.searchInput.press('Enter');
  await expect(map.resultList).toContainText('동일한 지명이 여러 곳에 있어요');

  await map.searchInput.press('Enter');
  await expect(map.title).toHaveText(/^신사동 반경/);
});

test('동물 종류와 실종일을 고르면 해당하는 공고만 남는다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const totalCount = await map.readCount();
  await expect(page.getByText('동물 종류와 실종일을 선택하세요')).toBeVisible();

  await map.selectSpecies('강아지');
  await expect(map.speciesButton('강아지')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const dogCount = await map.readCount();
  expect(dogCount).toBeLessThan(totalCount);

  await map.selectLostDay(5);
  await expect(page.locator('#lost-day')).toHaveText(/^\s*\d+\/\d+ 실종/);
  await expect(page.locator('#condition-question')).toBeHidden();
  expect(await map.readCount()).toBeLessThan(dogCount);
});

test('반경을 바꿀 수 있다', async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.selectRadius(30);
  await expect(map.radiusButton(30)).toHaveAttribute('aria-pressed', 'true');
  await expect(map.title).toHaveText(`${CROWDED_TOWN} 반경 30km`);
});

test('버튼으로 지도를 확대하고 축소할 수 있다', async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
  const initialWidth = await map.readSearchAreaWidth();
  await map.pressZoom('지도 확대');
  expect(await map.readSearchAreaWidth()).toBeGreaterThan(initialWidth);
  await map.pressZoom('지도 축소');
  expect(await map.readSearchAreaWidth()).toBeCloseTo(initialWidth, 0);
});

test('실종 위치를 초기화하고 되돌릴 수 있다', async ({ map, page }) => {
  await map.searchPlace(CROWDED_TOWN);
  await page.getByRole('button', { name: '실종 위치 초기화' }).click();
  await expect(map.title).toHaveText('보호 중인 동물');

  await map.toast.getByRole('button', { name: '되돌리기' }).click();
  await expect(map.title).toContainText(CROWDED_TOWN);
});

test('되돌리기 알림은 다른 버튼을 누르면 사라진다', async ({ map, page }) => {
  await map.searchPlace(CROWDED_TOWN);
  await page.getByRole('button', { name: '실종 위치 초기화' }).click();
  await expect(map.toast).toContainText('되돌리기');
  await map.openPopover('lost-day-choices');
  await expect(map.toast).toBeHidden();
});

test('지도를 오른쪽 클릭해 실종 위치를 지정할 수 있다', async ({
  map,
  page,
}) => {
  await page.mouse.click(60, 400, { button: 'right' });
  await expect(map.title).toHaveText(/근처 반경 \d+km$/);
  await expect(map.toast).toContainText('실종 위치를 지정했어요');
});

test('조건 칩을 옆으로 밀면 가려진 칩이 보인다', async ({ map, page }) => {
  await page.setViewportSize(LOW_SCREEN);
  // 펼친 현황판은 칩 자리까지 쓴다
  await map.panelHandle.press('Enter');
  const chips = page.locator('#filter-chips .chip');
  const swipeToEnd = async () => {
    const [x, y] = await centerOf(chips.first());
    const start = [x + 180, y];
    await drag(page, { from: start, to: [start[0] - 280, y] });
    await drag(page, { from: start, to: [start[0] - 280, y] });
    await expect(chips.last()).toBeInViewport({ ratio: 1 });
  };
  await swipeToEnd();
});

test('PC 에서 칩 옆의 빈 자리는 지도로 이어진다', async ({ map, page }) => {
  await map.waitUntilReady();
  await page.setViewportSize({ width: 1280, height: 800 });
  const chips = page.locator('#filter-chips .chip');
  const [, y] = await centerOf(chips.last());
  const isMap = await page.evaluate(
    (top) => document.elementFromPoint(120, top).closest('#map') !== null,
    y,
  );
  expect(isMap).toBe(true);
  await chips.first().click();
});
