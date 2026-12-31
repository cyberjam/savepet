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
  await map.answer('저장');
  await map.closeCard();

  await expect(map.tiles.nth(0)).toHaveClass('tile rejected');
  await expect(map.tiles.nth(0)).toContainText('제외');
  await expect(map.tiles.nth(1)).toHaveClass('tile held');
  expect(await names()).toEqual(before);
  await expect(map.nextButton).toHaveAttribute('data-count', String(count - 2));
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

const sectionTitles = (map) =>
  map.list.getByRole('heading', { level: 3 }).allTextContents();

const sectionCounts = async (map) =>
  (await sectionTitles(map)).map((title) => Number(title.match(/ (\d+)/)[1]));

test('특징을 고르면 공고를 빼지 않고 비슷한 공고부터 나누어 보여 준다', async ({
  map,
}) => {
  await map.openList();
  await expect(map.featureButton('흰색')).toBeHidden();
  await map.closeList();
  await map.searchPlace(CROWDED_TOWN);
  const count = await map.readCount();
  await map.openList();
  await map.featureButton('성별').click();
  await expect(map.featureButton('성별')).toHaveText('수컷');
  await expect(map.list).toContainText(`비슷한 순 · ${count}마리 모두 표시`);
  const [similar, others] = await sectionCounts(map);
  expect(similar).toBeGreaterThan(0);
  expect(similar + others).toBe(count);
  await expect(map.tiles).toHaveCount(count);

  await map.tiles.nth(similar).click();
  await expect(map.sheetTitle).toContainText(
    `비슷한 순 ${similar + 1} / ${count}`,
  );
  await map.closeCard();
  await expect(map.tiles.nth(similar)).toBeFocused();
});

test('같은 색상을 다시 누르거나 크기와 성별을 끝까지 넘기면 선택이 풀린다', async ({
  map,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.openList();
  await map.waitForDoubleTapGuard();
  const white = map.featureButton('흰색');
  await white.click();
  await expect(white).toHaveAttribute('aria-pressed', 'true');
  await expect(white).toBeFocused();
  await white.click();
  await expect(white).toHaveAttribute('aria-pressed', 'false');

  const sex = map.featureButton('성별');
  await sex.click();
  await sex.click();
  await expect(sex).toHaveText('암컷');
  await sex.click();
  await expect(sex).toHaveText('성별');
  await expect(map.list).toContainText('특징을 고르면 비슷한 순');
  expect(await sectionTitles(map)).toEqual([]);

  await map.selectSpecies('고양이');
  await expect(map.featureButton('크기')).toBeHidden();
});

[390, 360, 320].forEach((width) =>
  test(`폭 ${width}px 에서 특징은 값을 골라도 한 줄에 들어가고 글자가 잘리지 않는다`, async ({
    map,
    page,
  }) => {
    await page.setViewportSize({ width, height: 640 });
    await map.searchPlace(CROWDED_TOWN);
    await map.openList();
    await map.featureButton('크기').click();
    await map.featureButton('성별').click();
    const row = page.locator('.feature-row');
    const buttons = await row.locator('button').evaluateAll((nodes) =>
      nodes.map((node) => ({
        middle: node.offsetTop + node.offsetHeight / 2,
        hiddenPx: node.scrollWidth - node.clientWidth,
      })),
    );
    expect(new Set(buttons.map(({ middle }) => middle)).size).toBe(1);
    buttons.forEach(({ hiddenPx }) => expect(hiddenPx).toBe(0));
    expect(await row.evaluate((it) => it.scrollWidth - it.clientWidth)).toBe(0);
  }),
);

test('저장 버튼은 응답한 공고를 응답별로 모아 보여 주고, 응답을 바꾸면 옮긴다', async ({
  map,
  page,
}) => {
  await map.openAnswered();
  await expect(map.list).toContainText('누른 공고가 여기에 모여요');
  await map.searchPlace(CROWDED_TOWN);
  await expect(map.list).toContainText(`${CROWDED_TOWN} 근처 동물`);
  await map.tiles.first().click();
  await map.answer('저장');
  await map.answer('우리 아이 아니에요');
  await map.closeCard();

  await map.waitForDoubleTapGuard();
  await map.openAnswered();
  expect(await sectionTitles(map)).toEqual(['저장 1', '제외 1']);
  await expect(map.tiles.first()).toHaveClass(/^tile( new| urgent)?$/);
  await map.tiles.first().click();
  await map.answer('우리 아이 맞아요');
  await map.closeCard();
  expect(await sectionTitles(map)).toEqual(['맞아요 1', '제외 1']);
  await expect(map.tiles.first()).toBeFocused();

  await page.locator('#answered-button').click();
  await expect(map.list).toBeHidden();
});

test('여러 후보 중 하나를 저장으로 바꿀 수 있다', async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  await map.answer('우리 아이 맞아요');
  await map.waitForDoubleTapGuard();
  await map.sheet.getByRole('button', { name: '다음 공고' }).last().click();
  await map.answer('우리 아이 맞아요');
  await map.closeSheet();
  await map.openAnswered();
  await map.tiles.nth(1).click();
  await map.answer('저장으로 변경');
  await expect(map.toast).toContainText('저장으로 변경했어요');
  expect(await sectionTitles(map)).toEqual(['맞아요 1', '저장 1']);
});

test('응답한 공고를 보다가 공고 버튼을 누르거나 조건을 바꾸면 조건에 맞는 공고를 보여 준다', async ({
  map,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.openAnswered();
  await map.nextButton.click();
  await expect(map.list).toContainText(`${CROWDED_TOWN} 근처 동물`);
  await map.waitForDoubleTapGuard();
  await map.openAnswered();
  await map.selectSpecies('고양이');
  await expect(map.list).toContainText(`${CROWDED_TOWN} 근처 고양이`);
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
