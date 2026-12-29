import { centerOf, drag } from './support/touch.js';
import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';

const badges = (page) => page.locator('.region-pin b');
const regionNames = (page) => page.locator('.region-name');

const sumBadges = async (page) => {
  const counts = await badges(page).allTextContents();
  return counts.map(Number).reduce((sum, count) => sum + count, 0);
};

test('지역 핀의 마리 수를 더하면 전체 공고 수이고, 종류를 바꾸면 함께 바뀐다', async ({
  map,
  page,
}) => {
  expect(await sumBadges(page)).toBe(await map.readCount());
  await map.selectSpecies('고양이');
  expect(await sumBadges(page)).toBe(await map.readCount());
});

test('실종일을 고르면 그 뒤에 발견한 공고만 핀과 목록에 남는다', async ({
  map,
  page,
}) => {
  const totalCount = await map.readCount();
  await map.selectLostDay(3);
  await expect(page.locator('#panel-summary')).toContainText('실종 기준');
  const count = await map.readCount();
  expect(count).toBeGreaterThan(0);
  expect(count).toBeLessThan(totalCount);
  expect(await sumBadges(page)).toBe(count);

  await map.openList();
  await expect(map.tiles).toHaveCount(count);
});

test('지역 핀을 누르면 그 지역을 확대해 발견 위치의 핀으로 나누고, 뒤로 가면 돌아온다', async ({
  map,
  page,
}) => {
  await map.regionPin('경북·대구').click();
  await expect(regionNames(page)).toHaveCount(0);
  await expect(map.pins.first()).toBeVisible();
  await expect(map.title).toHaveText('보호 중인 동물');
  await page.goBack();
  await expect(regionNames(page)).toHaveCount(9);
});

test('실종 위치를 지정하면 지역 핀을 없애고, 초기화하면 다시 보여 준다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await expect(regionNames(page)).toHaveCount(0);
  await page.getByRole('button', { name: '실종 위치 초기화' }).click();
  await expect(regionNames(page)).toHaveCount(9);
});

const boxesOf = (locator) =>
  locator.evaluateAll((nodes) =>
    nodes.map((node) => {
      const { left, right, top, bottom } = node.getBoundingClientRect();
      return { left, right, top, bottom };
    }),
  );

/** 글자 둘레의 여백보다 좁게 겹치면 글자를 가리지 않는다 */
const TEXT_MARGIN = 3;

const isOverlapping = (a, b) =>
  Math.min(a.right, b.right) - Math.max(a.left, b.left) > TEXT_MARGIN &&
  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > TEXT_MARGIN;

[
  { width: 320, height: 568 },
  { width: 375, height: 553 },
  { width: 360, height: 610 },
  { width: 360, height: 640 },
  { width: 390, height: 664 },
  { width: 430, height: 932 },
  { width: 820, height: 1180 },
  { width: 820, height: 540 },
  { width: 1280, height: 601 },
  { width: 1366, height: 650 },
  { width: 1280, height: 720 },
  { width: 1366, height: 768 },
  { width: 1920, height: 960 },
  { width: 2560, height: 1440 },
  { width: 1080, height: 1920 },
].forEach(({ width, height }) =>
  test(`${width}×${height} 화면에서 지역 이름과 마리 수가 가려지지 않는다`, async ({
    map,
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await map.reload();
    await expect(regionNames(page)).toHaveCount(9);
    // 실제 공고 수는 예시와 달리 세 자리까지 는다
    await badges(page).evaluateAll((nodes) =>
      nodes.forEach((node) => node.replaceChildren('888')),
    );
    const names = await boxesOf(regionNames(page));
    const counts = await boxesOf(badges(page));
    const controls = await boxesOf(
      page.locator(
        '#search-form, .chip:visible, #dock:visible, #panel-summary, #start-search, #zoom-controls',
      ),
    );
    const texts = [...names, ...counts];
    const hidden = texts.filter((text) =>
      [...texts, ...controls].some(
        (other) => other !== text && isOverlapping(text, other),
      ),
    );
    expect(hidden).toEqual([]);
  }),
);

test('가로로 든 작은 휴대폰에서도 지역 핀의 마리 수가 가려지지 않는다', async ({
  map,
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await map.reload();
  await expect(regionNames(page)).toHaveCount(9);
  const others = await boxesOf(page.locator('.chip:visible, #zoom-controls'));
  const counts = await boxesOf(badges(page));
  const hidden = counts.filter((count) =>
    [...counts, ...others].some(
      (other) => other !== count && isOverlapping(count, other),
    ),
  );
  expect(hidden).toEqual([]);
});

test('지역 핀을 키보드로 눌러 확대하면 초점이 지도로 옮겨 간다', async ({
  map,
  page,
}) => {
  await map.waitUntilReady();
  await page.getByRole('button', { name: /^수도권/ }).press('Enter');
  await expect(regionNames(page)).toHaveCount(0);
  await expect(page.locator('#map')).toBeFocused();
});

test('선택지를 띄운 채 휴대폰을 가로로 돌리면 선택지를 닫는다', async ({
  map,
  page,
}) => {
  await map.openPopover('lost-day-choices');
  await expect(map.lostDayChoices).toBeVisible();
  await page.setViewportSize({ width: 839, height: 412 });
  await expect(map.lostDayChoices).toBeHidden();
  await expect(regionNames(page)).toHaveCount(9);
});

/** 다른 테스트와 달리 움직임을 보여 준다 */
const animatedTest = test.extend({
  contextOptions: { reducedMotion: 'no-preference' },
});

/** 화면을 연 뒤 지역 핀이 움직인 순서를 적는다 */
const recordMotions = (page) =>
  page.addInitScript(() => {
    window.motions = [];
    document.addEventListener('animationstart', ({ animationName, target }) => {
      const pin = target.closest('.region-pin');
      if (!pin || animationName === 'region-name-show') return;
      const name = pin.querySelector('.region-name').textContent;
      window.motions.push([animationName, name]);
    });
  });
const readMotions = (page, animation) =>
  page.evaluate(
    (name) =>
      window.motions
        .filter(([motion]) => motion === name)
        .map(([, pin]) => pin),
    animation,
  );

animatedTest(
  '지역 핀이 차례로 튀어나온 뒤 하나씩 사진을 바꾼다',
  async ({ map, page }) => {
    await recordMotions(page);
    await map.reload();
    await expect
      .poll(async () => (await readMotions(page, 'region-pop')).length)
      .toBe(9);
    const [first, second] = await readMotions(page, 'region-pop');
    expect([first, second]).toEqual(['경남·부산', '수도권']);
    await expect.poll(() => sumBadges(page)).toBe(await map.readCount());
    await expect
      .poll(async () => new Set(await readMotions(page, 'region-bounce')).size)
      .toBeGreaterThan(1);
  },
);

animatedTest(
  '튀어나오는 도중에 종류를 바꿔도 순서대로 나온다',
  async ({ map, page }) => {
    await recordMotions(page);
    await map.reload();
    await page.locator('#species-toggle').click();
    await page.locator('#species-toggle').click();
    await expect
      .poll(async () => (await readMotions(page, 'region-pop')).at(-1))
      .toBe(await regionNames(page).last().innerText());
    const bounced = await readMotions(page, 'region-bounce');
    expect(bounced).not.toContain('전북');
  },
);

animatedTest(
  '지도를 끄는 동안과 실종 위치를 입력하는 동안에는 사진을 바꾸지 않는다',
  async ({ map, page }) => {
    await recordMotions(page);
    await map.reload();
    const readTurns = async () =>
      (await readMotions(page, 'region-bounce')).length;
    await expect.poll(readTurns).toBeGreaterThan(0);
    await map.searchInput.focus();
    const count = await readTurns();
    await page.waitForTimeout(2500);
    expect(await readTurns()).toBeLessThanOrEqual(count + 1);

    await page.keyboard.press('Escape');
    await map.searchInput.blur();
    await expect.poll(readTurns).toBeGreaterThan(count + 1);
    const [x, y] = await centerOf(page.locator('#map'));
    await drag(page, { from: [x, y], to: [x + 40, y] });
    await expect(regionNames(page)).toHaveCount(9);
  },
);

test('움직임을 줄인 기기에서는 사진과 마리 수를 바로 보여 주고 바꾸지 않는다', async ({
  map,
  page,
}) => {
  await recordMotions(page);
  await map.reload();
  expect(await sumBadges(page)).toBe(await map.readCount());
  await page.waitForTimeout(3500);
  expect(await readMotions(page, 'region-bounce')).toEqual([]);
});
