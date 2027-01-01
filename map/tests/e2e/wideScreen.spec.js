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
  await expect(page.locator('#radius-button')).toBeHidden();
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
});

test('크게 본 사진은 마우스로 한 번 눌러 닫는다', async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  const photo = map.sheet.getByRole('button', { name: /사진 크게 보기$/ });
  await photo.first().click();
  const viewer = map.sheet.locator('.photo-viewer.enlarged');
  await viewer.click();
  await expect(viewer).toHaveCount(0);
});

test('화면 전체를 확대한 채 연 사진은 원래 배율로 돌아오면 카드 옆에 놓인다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  const session = await page.context().newCDPSession(page);
  const zoomPage = (pageScaleFactor) =>
    session.send('Emulation.setPageScaleFactor', { pageScaleFactor });
  await zoomPage(2);
  const photo = map.sheet.getByRole('button', { name: /사진 크게 보기$/ });
  await photo.first().press('Enter');
  const viewer = map.sheet.locator('.photo-viewer.enlarged');
  await expect(viewer).toHaveAttribute('style', /width/);
  await zoomPage(1);
  await expect(viewer).not.toHaveAttribute('style');
  const { x, width } = await viewer.boundingBox();
  expect(x + width).toBeLessThan((await map.sheet.boundingBox()).x);
  // 사진 뒤의 지도를 누르면 카드가 닫힌다
  await expect(page.locator('#map')).toHaveAttribute('inert');
});

test('검색 결과를 검색창 바로 아래에 맞춘다', async ({ map, page }) => {
  await map.waitUntilReady();
  await page.locator('#search-input').fill(CROWDED_TOWN);
  const results = page.locator('#search-results');
  await expect(results).toBeVisible();
  const form = await boxOf(page, '#search-form');
  expect((await results.boundingBox()).x).toBeCloseTo(form.x, 0);
});

test('실종 위치를 지정하기 전에는 칩과 지역 핀을 함께 보여 준다', async ({
  map,
  page,
}) => {
  await map.waitUntilReady();
  await expect(page.locator('#filter-chips button')).toHaveText([
    /^전체/,
    /^강아지/,
    /^고양이/,
  ]);
  await expect(page.locator('.region-name')).toHaveCount(9);
  await expect(page.locator('#dock')).toBeHidden();

  const zoomHint = page.locator('#panel-lead');
  await expect(zoomHint).toBeVisible();
  await map.regionPin('수도권').click();
  await expect(zoomHint).toBeHidden();
});

test('하단 바의 공고 버튼은 태블릿에서도 PC 에서도 마리 수를 보여 준다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const count = await map.readCount();
  const readCountLabel = () =>
    map.nextButton.evaluate(
      (button) => getComputedStyle(button, '::before').content,
    );
  expect(await readCountLabel()).toBe(`"${count}마리"`);
  await page.setViewportSize(TABLET_SIZE);
  expect(await readCountLabel()).toBe(`"${count}"`);
});

test('새 공고가 반영됐다는 안내는 상태줄과 나란히 두지 않고 위에 둔다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await page
    .locator('#update-button')
    .evaluate((button) => button.removeAttribute('hidden'));
  const update = await boxOf(page, '#update-button');
  const status = await boxOf(page, '#panel-summary');
  expect(bottomOf(update)).toBeLessThanOrEqual(status.y);
  expect(middleOf(update)).toBeCloseTo(middleOf(status), 0);
});

/** 하단 바가 선택지를 펼치는 폭과 그보다 좁은 폭 */
[820, 932, 1036, 1060].forEach((width) => {
  test(`폭 ${width}px 에서 하단 바가 확대·축소 버튼을 가리지 않는다`, async ({
    map,
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    const zoom = await boxOf(page, '#zoom-controls');
    const expectClear = async (selector) => {
      const { x, width: barWidth } = await boxOf(page, selector);
      expect(x + barWidth).toBeLessThanOrEqual(zoom.x);
    };
    await expectClear('#status-panel');
    await map.searchPlace(CROWDED_TOWN);
    await map.selectSpecies('강아지');
    await map.selectLostDay(20);
    await expectClear('#dock');
  });
});

test('카드를 연 채 선택지를 띄우고 Escape 를 누르면 선택지만 닫는다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  await map.openPopover('lost-day-choices');
  await expect(map.lostDayChoices).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(map.lostDayChoices).toBeHidden();
  await expect(map.sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(map.sheet).toBeHidden();
});

test('카드를 연 채 창을 낮춰 실종일 버튼이 사라지면 선택지도 닫는다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  await map.openPopover('lost-day-choices');
  await expect(map.lostDayChoices).toBeVisible();
  await page.setViewportSize({ ...PC_SIZE, height: 500 });
  await expect(map.lostDayChoices).toBeHidden();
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
