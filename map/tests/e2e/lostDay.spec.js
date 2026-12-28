import { addDays, today } from '../../site/static/js/domain/dates.js';
import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';
import { centerOf, drag } from './support/touch.js';

const lostDayButton = (page) => page.locator('#lost-day');
const strip = (page) => page.locator('.day-strip');
const calendar = (page) => page.locator('.calendar');
const calendarToggle = (page) =>
  page.getByRole('button', { name: '달력으로 보기' });

test.beforeEach(({ map }) => map.searchPlace(CROWDED_TOWN));

test('날짜 띠로 열리고, 달력 버튼을 누르면 달력과 띠가 번갈아 나온다', async ({
  map,
  page,
}) => {
  await lostDayButton(page).click();
  await expect(strip(page)).toBeVisible();
  await expect(calendar(page)).toBeHidden();

  await calendarToggle(page).click();
  await expect(calendar(page)).toBeVisible();
  await expect(strip(page)).toBeHidden();
  await map.waitForDoubleTapGuard();
  await calendarToggle(page).click();
  await expect(strip(page)).toBeVisible();

  await map.waitForDoubleTapGuard();
  await calendarToggle(page).click();
  await page.keyboard.press('Escape');
  await expect(calendar(page)).toBeHidden();
  await lostDayButton(page).click();
  await expect(strip(page)).toBeVisible();
});

test('달력에서 날짜를 고르면 닫히고, 다시 열면 띠에서 그 날짜가 보인다', async ({
  map,
  page,
}) => {
  await lostDayButton(page).click();
  await calendarToggle(page).click();
  await map.waitForDoubleTapGuard();
  await map.selectLostDayInOpenChoices(20);
  await expect(map.lostDayChoices).toBeHidden();
  const lostDay = addDays(today(), -20);
  const shortDay = `${Number(lostDay.slice(4, 6))}/${Number(lostDay.slice(6))}`;
  await expect(lostDayButton(page)).toContainText(`${shortDay} 실종`);

  await lostDayButton(page).click();
  await expect(map.lostDayChoices).toContainText('20일 전');
  const selected = strip(page).locator('[aria-pressed="true"]');
  await expect(selected).toBeInViewport({ ratio: 1 });
  await strip(page).getByRole('button', { name: '날짜 모름' }).click();
  await expect(lostDayButton(page)).toContainText('실종일');
  await expect(lostDayButton(page)).not.toHaveClass(/selected/);
});

test('날짜 띠를 옆으로 밀면 이전 날짜가 보이고 선택지는 닫히지 않는다', async ({
  map,
  page,
}) => {
  await lostDayButton(page).click();
  const oldest = map.lostDayChoices.getByRole('button', { name: /이전$/ });
  await expect(oldest).not.toBeInViewport();
  const [x, y] = await centerOf(strip(page));
  await drag(page, { from: [x + 130, y], to: [x - 130, y] });
  await expect
    .poll(() => strip(page).evaluate((node) => node.scrollLeft))
    .toBeGreaterThan(100);
  await expect(strip(page)).toBeVisible();
  await expect(lostDayButton(page)).not.toHaveClass(/selected/);
});

test('달력 버튼을 두 번 탭해도 그 자리에 놓인 날짜는 선택되지 않는다', async ({
  page,
}) => {
  await lostDayButton(page).click();
  const [x, y] = await centerOf(calendarToggle(page));
  await page.touchscreen.tap(x, y);
  await page.touchscreen.tap(x, y);
  await expect(calendar(page)).toBeVisible();
  await expect(lostDayButton(page)).not.toHaveClass(/selected/);
});

test('달력에서 띠로 돌아갈 때 두 번 탭해도 선택지가 닫히지 않는다', async ({
  map,
  page,
}) => {
  await lostDayButton(page).click();
  await map.waitForDoubleTapGuard();
  await calendarToggle(page).click();
  await map.waitForDoubleTapGuard();
  const [x, y] = await centerOf(calendarToggle(page));
  await page.touchscreen.tap(x, y);
  await page.touchscreen.tap(x, y);
  await expect(strip(page)).toBeVisible();
});

test('낮은 화면에서 버튼이나 날짜를 두 번 탭해도 아래에 놓인 것이 눌리지 않는다', async ({
  map,
  page,
}) => {
  await page.setViewportSize({ width: 740, height: 340 });
  const tapTwice = async (locator) => {
    const [x, y] = await centerOf(locator);
    await page.touchscreen.tap(x, y);
    await page.touchscreen.tap(x, y);
  };
  await tapTwice(lostDayButton(page));
  await expect(strip(page)).toBeVisible();
  await expect(lostDayButton(page)).not.toHaveClass(/selected/);

  await map.waitForDoubleTapGuard();
  await tapTwice(strip(page).getByRole('button').nth(3));
  await expect(lostDayButton(page)).toHaveClass(/selected/);
  await expect(map.sheet).toBeHidden();
});

test('방향키로 날짜를 옮겨 다니고 Enter 로 고른다', async ({ map, page }) => {
  await lostDayButton(page).press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(strip(page).getByRole('button').first()).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(strip(page).getByRole('button').nth(1)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(strip(page).getByRole('button').first()).toBeFocused();

  await calendarToggle(page).press('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(map.lostDayChoices).toBeHidden();
  const lostDay = addDays(today(), -7);
  await expect(lostDayButton(page)).toHaveAccessibleName(
    `실종일 ${Number(lostDay.slice(4, 6))}/${Number(lostDay.slice(6))}`,
  );
});

/** 휴대폰, 좁은 휴대폰, 접은 폴더블폰, 가로로 든 휴대폰, 분할한 화면, PC */
[
  [390, 664],
  [320, 568],
  [280, 653],
  [740, 340],
  [390, 420],
  [1280, 800],
].forEach(([width, height]) =>
  test(`${width}x${height} 화면에서 띠와 달력이 화면 안에 들어온다`, async ({
    map,
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await lostDayButton(page).click();
    const expectInside = async () => {
      const box = await map.lostDayChoices.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
      expect(box.y + box.height).toBeLessThanOrEqual(height);
      const hiddenWidth = await map.lostDayChoices.evaluate(
        (node) => node.scrollWidth - node.clientWidth,
      );
      expect(hiddenWidth).toBe(0);
    };
    await expectInside();
    await calendarToggle(page).click();
    await expectInside();
    await map.waitForDoubleTapGuard();
    await map.selectLostDayInOpenChoices(0);
    await expect(lostDayButton(page)).toHaveClass(/selected/);
  }),
);
