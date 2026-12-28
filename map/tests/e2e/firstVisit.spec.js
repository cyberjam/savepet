import { MapPage } from './support/mapPage.js';
import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';

const GO_TO_SEARCH = ['#place-button', '#primary-action'];

test('보호 중인 동물 수와 지역마다 모은 핀을 보여 준다', async ({
  map,
  page,
}) => {
  await expect(page).toHaveTitle(/^구해줘 댕냥쓰/);
  await expect(map.title).toHaveText('보호 중인 동물');
  await expect(map.status).toHaveText(/신규 (\d+마리|없음)$/);
  await expect(map.count).toHaveText(/^\d+마리$/);
  await expect(page.locator('.region-name')).toHaveCount(9);
  await expect(map.regionPin('수도권')).toBeVisible();
});

test('검색한 뒤와 같은 하단 바에 반경 대신 위치 버튼을 두고, 위쪽에는 검색창만 둔다', async ({
  map,
  page,
}) => {
  await map.waitUntilReady();
  const readDock = () =>
    page
      .locator('#dock button:visible')
      .evaluateAll((nodes) => nodes.map(({ id }) => id));
  const others = ['species-toggle', 'lost-day', 'features-toggle'];
  const expectDock = async (third) =>
    expect(await readDock()).toEqual(
      [...others, 'primary-action'].toSpliced(2, 0, third),
    );
  await expectDock('place-button');
  await expect(page.locator('#species-toggle')).toHaveText('전체');
  await expect(page.locator('#place-button')).toHaveText('위치');
  await expect(page.locator('#start-search')).toBeHidden();
  await expect(page.locator('#filter-chips')).toBeHidden();
  await expect(page.locator('#panel-lead')).toBeHidden();

  await map.searchPlace(CROWDED_TOWN);
  await expectDock('radius-button');
});

GO_TO_SEARCH.forEach((selector) =>
  test(`${selector} 버튼을 누르면 실종 위치를 입력할 수 있다`, async ({
    map,
    page,
  }) => {
    await page.locator(selector).click();
    await expect(map.searchInput).toBeFocused();
    await expect(map.resultList).toContainText('동 또는 역 이름을 입력하세요');
  }),
);

test('종류 버튼을 누를 때마다 전체 공고를 강아지, 고양이, 전체로 거른다', async ({
  map,
  page,
}) => {
  const total = await map.readCount();
  const toggle = page.locator('#species-toggle');
  await toggle.click();
  await expect(map.title).toHaveText('보호 중인 강아지');
  const dogs = await map.readCount();
  await toggle.click();
  await expect(map.title).toHaveText('보호 중인 고양이');
  expect(dogs + (await map.readCount())).toBe(total);
  await toggle.click();
  await expect(map.title).toHaveText('보호 중인 동물');
  expect(await map.readCount()).toBe(total);
});

test('색상을 고르면 칩을 강조하고 공고를 거른다', async ({ map, page }) => {
  const totalCount = await map.count.innerText();
  await map.openPopover('filter-chips');
  const colorSelect = page.getByRole('combobox', { name: '색상' });
  const chip = page.locator('.chip', { has: colorSelect });
  const plainBackground = await chip.evaluate(
    (node) => getComputedStyle(node).backgroundColor,
  );

  await colorSelect.selectOption({ index: 1 });
  await expect(map.count).not.toHaveText(totalCount);
  await expect(chip).not.toHaveCSS('background-color', plainBackground);
  await expect(page.locator('#features-toggle')).toHaveText('1개');
});

test('지도 정보에서 비공식 서비스라는 점과 개인정보 처리를 안내한다', async ({
  map,
  page,
}) => {
  await map.openAbout();
  const about = page.getByRole('dialog', { name: '지도 정보' });
  await expect(about).toContainText('비공식 서비스');
  await expect(about).toContainText('이 기기에만 저장');
  await about.getByRole('button', { name: '닫기' }).click();
  await expect(about).toBeHidden();
  await expect(map.title).toBeVisible();
});

test.describe('파일을 받지 못했을 때', () => {
  test.use({ failsOnProblem: false });

  test('화면 코드가 하나라도 빠지면 다시 시도하도록 안내한다', async ({
    page,
  }) => {
    await page.route('**/js/ui/statusPanel.js', (route) => route.abort());
    await page.goto('./');
    await expect(page.getByText('지도를 불러오지 못했어요.')).toBeVisible();
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible();
  });

  test('자료를 받은 뒤 화면을 만들다가 멈춰도 안내한다', async ({ page }) => {
    await page.route('**/js/ui/shareButton.js', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: 'export class ShareButton { constructor(app) { app.start = () => { throw new Error("시험 오류"); }; } }',
      }),
    );
    await page.goto('./');
    await expect(page.getByText('지도를 불러오지 못했어요.')).toBeVisible();
  });

  test('자료를 다시 받을 수 있다', async ({ page }) => {
    await page.route('**/core.json', (route) => route.abort());
    await page.goto('./');
    const retryButton = page.getByRole('button', { name: '다시 시도' });
    await expect(page.getByText('지도를 불러오지 못했어요.')).toBeVisible();

    await page.unroute('**/core.json');
    await retryButton.click();
    await new MapPage(page).waitUntilReady();
  });
});

/** 배지 문구마다 배지의 왼쪽과 오른쪽 끝을 잰다 */
const measureBadges = (page) =>
  page.locator('#primary-action').evaluate((node) =>
    ['4', '14', '142', '999+'].map((text) => {
      node.setAttribute('data-badge', text);
      const style = getComputedStyle(node, '::before');
      const left = node.getBoundingClientRect().left + parseFloat(style.left);
      return { left, right: left + parseFloat(style.width) };
    }),
  );

const expectSteadyBadge = async (page) => {
  const badges = await measureBadges(page);
  const dock = await page.locator('#dock').boundingBox();
  badges.forEach(({ left, right }) => {
    expect(left).toBe(badges[0].left);
    expect(right).toBeLessThanOrEqual(dock.x + dock.width);
  });
  expect(badges.at(-1).right).toBeGreaterThan(badges[0].right);
};

[320, 344, 360, 375, 390].forEach((width) =>
  test(`폭 ${width}px 에서 공고 배지는 숫자가 길어져도 같은 자리에서 시작하고 하단 바를 넘지 않는다`, async ({
    map,
    page,
  }) => {
    await page.setViewportSize({ width, height: 664 });
    await map.waitUntilReady();
    await expectSteadyBadge(page);
  }),
);

test('지도를 움직이는 동안 좁아진 하단 바에서도 공고 배지가 넘치지 않는다', async ({
  map,
  page,
}) => {
  await map.waitUntilReady();
  await page.locator('#status-panel').evaluate(async (panel) => {
    panel.classList.add('folded');
    const animations = panel.querySelector('#dock').getAnimations();
    await Promise.all(animations.map(({ finished }) => finished));
  });
  await expectSteadyBadge(page);
});
