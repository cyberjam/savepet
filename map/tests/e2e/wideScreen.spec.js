import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';

const PC_SIZE = { width: 1366, height: 768 };
const TABLET_SIZE = { width: 820, height: 1180 };

const middleOf = ({ x, width }) => x + width / 2;

const bottomOf = ({ y, height }) => y + height;

const boxOf = (page, selector) => page.locator(selector).boundingBox();

test.use({ viewport: PC_SIZE, isMobile: false, hasTouch: false });

test('하단 바에 종류와 반경의 선택지를 펼쳐 둔다', async ({ map, page }) => {
  await map.searchPlace(CROWDED_TOWN);
  await expect(page.locator('#species-toggle')).toBeHidden();
  await expect(page.locator('#radius-toggle')).toBeHidden();
  await map.speciesButton('강아지').click();
  await expect(map.speciesButton('강아지')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('검색 범위 전체가 검색창과 하단 바 사이에 보인다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.radiusButton(30).click();
  const search = await boxOf(page, '#search-form');
  const panel = await boxOf(page, '#status-panel');
  await expect(async () => {
    const area = await boxOf(page, 'path.search-area');
    expect(area.y).toBeGreaterThanOrEqual(bottomOf(search));
    expect(bottomOf(area)).toBeLessThanOrEqual(panel.y);
  }).toPass();
});

test('카드를 열면 하단 바와 검색창이 남은 지도의 가운데로 옮겨 간다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  const sheet = await map.sheet.boundingBox();
  const dock = await boxOf(page, '#dock');
  const search = await boxOf(page, '#search-form');
  expect(middleOf(dock)).toBeCloseTo(sheet.x / 2, 0);
  expect(middleOf(search)).toBeCloseTo(sheet.x / 2, 0);
  expect(dock.x + dock.width).toBeLessThan(sheet.x);
  await expect(page.locator('#filter-chips')).toBeHidden();
});

test('검색 결과를 검색창 바로 아래에 맞춘다', async ({ map, page }) => {
  await map.waitUntilReady();
  await page.locator('#search-input').fill(CROWDED_TOWN);
  const results = page.locator('#search-results');
  await expect(results).toBeVisible();
  const form = await boxOf(page, '#search-form');
  expect((await results.boundingBox()).x).toBeCloseTo(form.x, 0);
});

test.describe('태블릿', () => {
  test.use({ viewport: TABLET_SIZE, isMobile: true, hasTouch: true });

  test('자리가 좁으면 휴대폰처럼 버튼을 눌러 선택지를 띄운다', async ({
    map,
    page,
  }) => {
    await map.searchPlace(CROWDED_TOWN);
    await expect(page.locator('#species-toggle')).toBeVisible();
    await map.selectSpecies('강아지');
    await expect(page.locator('#species-toggle')).toHaveText('강아지');
    await expect(page.locator('#species-choices')).toBeHidden();
  });
});
