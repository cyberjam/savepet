import { CROWDED_TOWN } from './support/sampleSite.js';
import { LOW_SCREEN } from './support/screens.js';
import { expect, test } from './support/test.js';
import { drag, moveFingers } from './support/touch.js';

/** 검색창과 현황판 사이의 지도를 끈다 */
const dragMap = (page) => drag(page, { from: [60, 150], to: [100, 190] });

const isFolded = (map) =>
  map.panelHandle.evaluate((node) => node.ariaExpanded === 'false');

test.use({ viewport: LOW_SCREEN });

test('후보 칩과 공고 확인 버튼을 누를 수 있다', async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  await map.answer('우리 아이 같아요');
  await map.closeSheet();

  await map.openAnswered();
  await map.tiles.first().click();
  await expect(map.sheet).toBeVisible();
  await map.closeSheet();
  await map.startReview();
});

test('가로 화면에서 후보 칩으로 연 목록을 닫으면 초점이 칩으로 돌아온다', async ({
  map,
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  await map.answer('보류');
  await map.closeSheet();
  const chip = page.locator('#filter-chips [name="answered"]');
  await expect(chip).toHaveText('후보1');
  await chip.press('Enter');
  await map.tiles.first().click();
  await map.answer('우리 아이 아니에요');
  await expect(map.sheet).toBeHidden();
  await map.waitForDoubleTapGuard();
  await map.closeList();
  await expect(chip).toHaveText('후보');
  await expect(chip).toBeFocused();
});

test('하단 바가 없는 첫 화면에서는 시작 버튼으로 실종 위치를 입력한다', async ({
  map,
  page,
}) => {
  await page.getByRole('button', { name: '실종 반려동물 찾기' }).click();
  await expect(map.searchInput).toBeFocused();
});

test('지도를 움직이면 현황판을 접고, 누르면 다시 펼친다', async ({
  map,
  page,
}) => {
  await dragMap(page);
  await expect(map.panelHandle).toHaveAttribute('aria-expanded', 'false');
  await expect(map.title).toBeVisible();
  await expect(map.status).toBeHidden();

  await map.title.click();
  await expect(map.panelHandle).toHaveAttribute('aria-expanded', 'true');
  await expect(map.status).toBeVisible();
  await map.title.click();
  await expect(map.panelHandle).toHaveAttribute('aria-expanded', 'false');
});

test('손잡이를 누르거나 위아래로 밀어 현황판을 접고 펼친다', async ({
  map,
  page,
}) => {
  await map.panelHandle.press('Enter');
  expect(await isFolded(map)).toBe(true);
  await map.panelHandle.press('Enter');
  expect(await isFolded(map)).toBe(false);

  const { x, y } = await map.title.boundingBox();
  await drag(page, { from: [x + 5, y], to: [x + 5, y + 60] });
  await expect(map.panelHandle).toHaveAttribute('aria-expanded', 'false');
  const folded = await map.title.boundingBox();
  await drag(page, {
    from: [x + 5, folded.y + 5],
    to: [x + 5, folded.y - 60],
  });
  await expect(map.panelHandle).toHaveAttribute('aria-expanded', 'true');
});

test('접힌 현황판도 실종 위치를 지정하면 펼친다', async ({ map, page }) => {
  await dragMap(page);
  await expect(map.panelHandle).toHaveAttribute('aria-expanded', 'false');
  await map.searchPlace(CROWDED_TOWN);
  await expect(map.panelHandle).toHaveAttribute('aria-expanded', 'true');
});

test('접은 현황판과 지도에 손가락을 대고 축소해도 펼치지 않는다', async ({
  map,
  page,
}) => {
  await map.panelHandle.press('Enter');
  const { x, y } = await map.title.boundingBox();
  await moveFingers(page, {
    from: [
      [x + 5, y + 5],
      [x + 5, y - 180],
    ],
    to: [
      [x + 5, y - 60],
      [x + 5, y - 120],
    ],
    durationMs: 200,
  });
  await expect(map.panelHandle).toHaveAttribute('aria-expanded', 'false');
});
