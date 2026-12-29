import { editResponse } from './support/editResponse.js';
import { MapPage } from './support/mapPage.js';
import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';
import { centerOf, moveFingers } from './support/touch.js';

const DESKTOP = {
  viewport: { width: 1280, height: 800 },
  isMobile: false,
  hasTouch: false,
};

const readColumns = (map) =>
  map.list
    .locator('.photo-grid')
    .evaluate(
      (grid) => getComputedStyle(grid).gridTemplateColumns.split(' ').length,
    );

const scrollerOf = (map) => map.list.locator('.list-scroller');

/** 화면 가운데에서 두 손가락의 사이를 from 에서 to 로 바꾼다 */
const pinch = async (page, map, { from, to }) => {
  const [x, y] = await centerOf(scrollerOf(map));
  const fingersApart = (distance) => [
    [x - distance / 2, y],
    [x + distance / 2, y],
  ];
  await moveFingers(page, {
    from: fingersApart(from),
    to: fingersApart(to),
    durationMs: 300,
  });
};

test('첫 화면에서도 공고 버튼을 누르면 전국의 공고를 사진 목록으로 본다', async ({
  map,
  page,
}) => {
  const total = await map.readCount();
  await map.openList();
  await expect(map.list).toContainText('보호 중인 동물');
  await expect(map.list.locator('h2 b')).toHaveText(
    total.toLocaleString('ko-KR'),
  );
  await expect(map.list).toContainText('최신순');
  expect(await map.tiles.count()).toBeGreaterThan(0);

  await map.reviewButton.click();
  await expect(map.searchInput).toBeFocused();
  await expect(map.list).toBeHidden();
  await map.searchPlace(CROWDED_TOWN);
  await expect(map.list).toContainText(`${CROWDED_TOWN} 근처 동물`);
  await expect(map.list).toContainText('거리순');

  await map.nextButton.click();
  await expect(map.list).toBeHidden();
  await expect(page.locator('#panel-summary')).toBeVisible();
});

test('사진을 누르면 그 공고의 카드가 열리고, 뒤로 가면 목록, 지도 순으로 돌아온다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const count = await map.readCount();
  await map.openList();
  await expect(map.tiles).toHaveCount(count);
  await map.tiles.nth(2).click();
  await expect(map.sheetTitle).toContainText(`거리순 3 / ${count}`);
  await expect(map.list).toBeHidden();

  await page.goBack();
  await expect(map.sheet).toBeHidden();
  await expect(map.list).toBeVisible();
  await expect(map.tiles.nth(2)).toBeFocused();
  await expect(map.reviewButton).toHaveText(`이어서 확인 (3 / ${count})`);

  await page.goBack();
  await expect(map.list).toBeHidden();
  await expect(map.title).toContainText(CROWDED_TOWN);
});

test('응답한 공고는 순서를 바꾸지 않고 표시만 남긴다', async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
  const count = await map.readCount();
  await map.openList();
  const names = () =>
    map.tiles.evaluateAll((nodes) =>
      nodes.map((node) => node.querySelector('.tile-text').textContent),
    );
  const before = await names();
  await map.tiles.first().click();
  await map.answer('우리 아이 아니에요');
  await map.answer('보류');
  await map.closeCard();

  await expect(map.tiles.nth(0)).toHaveClass('tile rejected');
  await expect(map.tiles.nth(0)).toContainText('아니에요');
  await expect(map.tiles.nth(1)).toHaveClass('tile held');
  expect(await names()).toEqual(before);
  await expect(map.list).toContainText(`미확인 ${count - 2}마리`);
});

test('목록을 연 채 종류를 바꾸면 목록도 바뀐다', async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.openList();
  await map.selectSpecies('고양이');
  await expect(map.list).toContainText(`${CROWDED_TOWN} 근처 고양이`);
  const count = await map.tiles.count();
  await expect(map.list.locator('h2 b')).toHaveText(`${count}`);
  await map.closeList();
  expect(await map.readCount()).toBe(count);
});

test('두 손가락을 벌리면 열이 줄고 오므리면 늘며, 화면 전체는 확대되지 않는다', async ({
  map,
  page,
}) => {
  await map.openList();
  expect(await readColumns(map)).toBe(3);
  await pinch(page, map, { from: 120, to: 190 });
  expect(await readColumns(map)).toBe(2);
  await pinch(page, map, { from: 240, to: 90 });
  expect(await readColumns(map)).toBe(5);
  expect(await page.evaluate(() => window.visualViewport.scale)).toBe(1);
  await expect(map.sheet).toBeHidden();
});

const POLL_FAST = { intervals: [50] };

/** 공고가 total 건인 지도에서 목록을 열고 끝까지 스크롤한다 */
const openCrowdedList = async (page, total) => {
  await editResponse(page, 'core.json', (core) => ({
    ...core,
    notices: Array.from({ length: total }, (_, index) => ({
      ...core.notices[0],
      id: String(800000000000000 + index),
      photos: [],
    })),
  }));
  const map = new MapPage(page);
  await map.open();
  await map.openList();
  expect(await map.tiles.count()).toBeLessThan(total);
  await expect
    .poll(async () => {
      await scrollerOf(map).evaluate((node) =>
        node.scrollTo(0, node.scrollHeight),
      );
      return map.tiles.count();
    }, POLL_FAST)
    .toBe(total);
  return map;
};

test('공고가 많으면 나누어 만들고, 아래쪽에서 열 수를 바꿔도 손가락 아래의 사진이 제자리에 있다', async ({
  page,
}) => {
  const map = await openCrowdedList(page, 900);
  await scrollerOf(map).evaluate((node) => node.scrollBy(0, -800));
  const center = await centerOf(scrollerOf(map));
  const indexAtCenter = () =>
    page.evaluate((point) => {
      const tile = document.elementFromPoint(...point).closest('.tile');
      return [...tile.parentElement.children].indexOf(tile);
    }, center);
  const before = await indexAtCenter();
  await pinch(page, map, { from: 100, to: 300 });
  expect(await readColumns(map)).toBe(1);
  expect(await indexAtCenter()).toBe(before);
});

test('Escape 를 누르면 카드, 목록 순으로 닫고, 초점은 공고 버튼으로 돌아간다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.openList();
  await map.tiles.first().click();
  await expect(map.sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(map.sheet).toBeHidden();
  await expect(map.list).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(map.list).toBeHidden();
  await expect(map.nextButton).toBeFocused();
});

test('카드를 넘긴 뒤 닫으면 마지막으로 본 사진으로 돌아간다', async ({
  map,
  page,
}) => {
  await map.openList();
  await map.tiles.first().click();
  await expect(map.sheet).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(map.sheetTitle).toContainText('3 /');
  await page.keyboard.press('Escape');
  await expect(map.tiles.nth(2)).toBeFocused();
});

test('목록이 지도를 덮은 동안 지도의 핀에는 초점이 가지 않고, 검색을 마치면 목록 제목으로 간다', async ({
  map,
  page,
}) => {
  const mapNode = page.locator('#map');
  await map.openList();
  await expect(mapNode).toHaveAttribute('inert');
  await map.reviewButton.click();
  await expect(mapNode).not.toHaveAttribute('inert');
  await map.searchPlace(CROWDED_TOWN);
  await expect(map.list.locator('h2')).toBeFocused();
  await expect(mapNode).toHaveAttribute('inert');
  await map.closeList();
  await expect(mapNode).not.toHaveAttribute('inert');
});

test.describe('넓은 화면', () => {
  test.use(DESKTOP);

  test('지도 옆에 목록을 띄우고, 버튼으로 사진의 크기를 바꾼다', async ({
    map,
    page,
  }) => {
    await map.searchPlace(CROWDED_TOWN);
    await map.openList();
    const list = await map.list.boundingBox();
    const dock = await page.locator('#dock').boundingBox();
    expect(dock.x + dock.width).toBeLessThan(list.x);
    await map.list.getByRole('button', { name: '사진 크게' }).click();
    expect(await readColumns(map)).toBe(2);
    await map.tiles.first().click();
    const sheet = await map.sheet.boundingBox();
    expect(sheet.x).toBe(list.x);
  });
});

const expectAreaBesideList = ({ list, page }) =>
  expect
    .poll(async () => {
      const { x: listLeft } = await list.boundingBox();
      const area = await page.locator('path.search-area').boundingBox();
      return area.x + area.width <= listLeft;
    })
    .toBe(true);

test.describe('넓은 화면에서 목록을 연 동안', () => {
  test.use(DESKTOP);

  test('카드를 보다가 공고 버튼을 누르면 카드를 닫고 목록을 보여 준다', async ({
    map,
    page,
  }) => {
    await map.searchPlace(CROWDED_TOWN);
    await page.locator('#guide-button').click();
    await expect(map.sheet).toBeVisible();
    await map.nextButton.click();
    await expect(map.sheet).toBeHidden();
    await expect(map.list).toBeVisible();

    await map.waitForDoubleTapGuard();
    await map.tiles.first().click();
    await expect(map.sheet).toBeVisible();
    await map.nextButton.click();
    await expect(map.sheet).toBeHidden();
    await expect(map.list).toBeVisible();
    await page.goBack();
    await expect(map.list).toBeHidden();
  });
});

test.describe('태블릿', () => {
  test.use({ viewport: { width: 820, height: 1100 } });

  test('목록을 열거나 반경을 바꿔도 검색 범위가 목록에 가리지 않는다', async ({
    map,
  }) => {
    await map.searchPlace(CROWDED_TOWN);
    await map.openList();
    await expectAreaBesideList(map);
    await map.selectRadius(5);
    await expectAreaBesideList(map);
  });
});
