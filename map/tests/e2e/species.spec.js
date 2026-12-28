import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';

/** 다른 테스트와 달리 아이콘이 튀어나오는 움직임을 보여 준다 */
const animatedTest = test.extend({
  contextOptions: { reducedMotion: 'no-preference' },
});

const speciesToggle = (page) => page.locator('#species-toggle');
const face = (page) => speciesToggle(page).locator('.species-face');
const rays = (page) => speciesToggle(page).locator('.ray');

/** 화면을 연 뒤 얼굴이 튀어나온 횟수를 센다 */
const countPops = (page) =>
  page.addInitScript(() => {
    window.popCount = 0;
    document.addEventListener('animationstart', ({ animationName }) => {
      if (animationName === 'face-pop') window.popCount += 1;
    });
  });
const readPops = (page) => page.evaluate(() => window.popCount);

test('종류는 강아지와 고양이만 고를 수 있다', async ({ map, page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  const chips = page.locator('#filter-chips button');
  await expect(chips).toHaveText([/^전체/, /^강아지/, /^고양이/]);
  const counts = await chips.locator('small').allTextContents();
  const [all, dogs, cats] = counts.map(Number);
  expect(all).toBe(dogs + cats);

  await map.searchPlace(CROWDED_TOWN);
  await expect(page.locator('#species-choices button')).toHaveText([
    '강아지',
    '고양이',
  ]);
});

animatedTest(
  '종류를 고르면 아이콘이 그 동물의 얼굴로 바뀌며 튀어나온다',
  async ({ map, page }) => {
    await countPops(page);
    await map.reload();
    await map.searchPlace(CROWDED_TOWN);
    await expect(face(page)).toHaveCount(0);
    await map.selectSpecies('고양이');
    await expect(face(page)).toBeVisible();
    // 버튼을 누르는 차례대로 강아지를 거쳐 고양이가 된다
    await expect.poll(() => readPops(page)).toBe(2);
    await expect(rays(page)).toHaveCount(0);

    await speciesToggle(page).click();
    await expect(face(page)).toHaveCount(0);
    await speciesToggle(page).click();
    await expect.poll(() => readPops(page)).toBe(3);
  },
);

animatedTest(
  '다시 열면 저장된 종류의 얼굴이 움직이지 않고 나온다',
  async ({ map, page }) => {
    await map.searchPlace(CROWDED_TOWN);
    await map.selectSpecies('고양이');
    await countPops(page);
    await map.reload();
    await expect(face(page)).toBeVisible();
    expect(await readPops(page)).toBe(0);
  },
);

const featureChips = (page) => page.locator('#filter-chips .chip');

const expectOneRow = async (page) => {
  const tops = await featureChips(page).evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().top),
  );
  expect(new Set(tops).size).toBe(1);
  await expect(featureChips(page).last()).toBeInViewport({ ratio: 1 });
};

[390, 360, 320].forEach((width) =>
  test(`폭 ${width}px 에서 특징 칩은 값을 모두 골라도 한 줄에 들어간다`, async ({
    map,
    page,
  }) => {
    await page.setViewportSize({ width, height: 640 });
    await map.searchPlace(CROWDED_TOWN);
    await map.openPopover('filter-chips');
    await expect(featureChips(page)).toHaveCount(5);
    await expectOneRow(page);

    const select = (label, option) =>
      page.getByLabel(label).selectOption(option);
    await select('색상', { label: '갈색·노랑·크림' });
    await select('크기', { index: 1 });
    await select('나이', { index: 1 });
    await select('성별', { index: 1 });
    await select('품종', { index: 1 });
    await expect(page.locator('#filter-chips .selected')).toHaveCount(5);
    await expectOneRow(page);
  }),
);
