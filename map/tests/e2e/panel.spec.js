import { editResponse } from './support/editResponse.js';
import { CROWDED_TOWN, TOWN_WITH_CLOSED_NOTICE } from './support/sampleSite.js';
import { expect, test } from './support/test.js';
import { centerOf, drag, moveFingers } from './support/touch.js';

/** 검색창과 현황판 사이의 지도를 끈다 */
const dragMap = (page) => drag(page, { from: [60, 300], to: [100, 340] });

const isFolded = (map) =>
  map.panelHandle.evaluate((node) => node.ariaExpanded === 'false');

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

test('실종 위치를 지정하면 하단 바에서 조건을 고르고, 다른 곳을 누르면 선택지가 닫힌다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const speciesToggle = page.locator('#species-toggle');
  await speciesToggle.click();
  await expect(map.speciesButton('고양이')).toBeVisible();
  await page.locator('#features-toggle').click();
  await expect(map.speciesButton('고양이')).toBeHidden();
  await expect(page.getByLabel('색상')).toBeVisible();
  await page.touchscreen.tap(60, 200);
  await expect(page.getByLabel('색상')).toBeHidden();
  await expect(map.sheet).toBeHidden();

  await map.selectSpecies('고양이');
  await expect(map.speciesButton('고양이')).toBeHidden();
  await expect(speciesToggle).toHaveText('고양이');
});

/** 휴대폰의 하단 바에 CSS 로 적는 배지와 짧은 문구 */
const readDockLabel = (button) =>
  button.evaluate((node) =>
    ['::before', '::after'].map(
      (pseudo) => getComputedStyle(node, pseudo).content,
    ),
  );

test('하단 바의 반경 버튼은 누를 때마다 넓어지고, 가장 넓으면 처음으로 돌아간다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.selectRadius(3);
  const button = page.locator('#radius-button');
  await button.click();
  await expect(button).toHaveText('5km');
  await button.click();
  await button.click();
  await expect(button).toHaveText('30km');
  await expect(page).toHaveURL(/radius=30/);
  await button.click();
  await expect(button).toHaveText('3km');
});

test('하단 바의 공고 버튼은 마리 수를 배지로 보여 준다', async ({ map }) => {
  await map.searchPlace(CROWDED_TOWN);
  const count = await map.readCount();
  expect(await readDockLabel(map.nextButton)).toEqual([`"${count}"`, '"공고"']);
  await expect(map.nextButton).toHaveAccessibleName(
    `공고 확인하기, ${count}마리`,
  );
});

test('특징을 고르면 알림이 뜬 채로 다른 특징을 이어서 고를 수 있다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.openPopover('filter-chips');
  await page.getByLabel('색상').selectOption({ label: '흰색' });
  await expect(map.toast).toBeVisible();
  await page.getByLabel('크기').click({ trial: true });
  await page.getByLabel('색상').click({ trial: true });
  await page.getByLabel('성별').selectOption('female');
  await expect(page.locator('#features-toggle')).toHaveText('2개');
});

test('지도 정보를 닫으면 초점이 더보기 버튼으로 돌아온다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const moreButton = page.getByRole('button', { name: '더보기' });
  await moreButton.press('Enter');
  await page.getByRole('button', { name: '지도 정보' }).press('Enter');
  await expect(page.locator('dialog[open]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(moreButton).toBeFocused();
});

test('지도를 움직이는 동안 하단 바가 줄어들고, 멈추면 되돌아온다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const dock = page.locator('#dock');
  const { width } = await dock.boundingBox();
  await moveFingers(page, {
    from: [[60, 300]],
    to: [[100, 340]],
    durationMs: 200,
    onTouched: () => expect(map.status).toBeVisible(),
  });
  await expect(map.status).toBeHidden();
  expect((await dock.boundingBox()).width).toBeLessThan(width);
  await expect(map.nextButton).toBeVisible();
  await expect(map.status).toBeVisible();
  await expect.poll(async () => (await dock.boundingBox()).width).toBe(width);
});

/** 폭이 바뀌는 애니메이션이 끝난 뒤의 검색창 폭과, 입력칸에서 잘린 글자의 폭 */
const measureSearchForm = (page) =>
  page.locator('#search-form').evaluate(async (form) => {
    await Promise.all(form.getAnimations().map(({ finished }) => finished));
    const input = form.querySelector('input');
    return {
      width: form.offsetWidth,
      hiddenPx: input.scrollWidth - input.clientWidth,
    };
  });

const measureFoldedSearchForm = async (page) => {
  const panel = page.locator('#status-panel');
  await panel.evaluate((node) => node.classList.add('folded'));
  const measured = await measureSearchForm(page);
  await panel.evaluate((node) => node.classList.remove('folded'));
  return measured;
};

test('지도를 움직이는 동안 검색창은 실종 위치의 이름이 잘리지 않는 만큼만 남긴다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const open = await measureSearchForm(page);
  const short = await measureFoldedSearchForm(page);
  expect(short.hiddenPx).toBe(0);
  expect(short.width).toBeLessThan(open.width);

  await map.searchPlace(TOWN_WITH_CLOSED_NOTICE);
  expect((await measureSearchForm(page)).width).toBe(open.width);
  const long = await measureFoldedSearchForm(page);
  expect(long.hiddenPx).toBe(0);
  expect(long.width).toBeGreaterThan(short.width);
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

test('접힌 현황판도 보류한 공고가 생기면 펼친다', async ({ map, page }) => {
  await dragMap(page);
  await expect(map.panelHandle).toHaveAttribute('aria-expanded', 'false');
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  await map.answer('보류');
  await map.closeSheet();
  await expect(
    page.getByRole('button', { name: '보류한 1마리 다시 보기' }),
  ).toBeVisible();
});

test('최근 2주에서 날짜를 골라 보는 동안에는 지도를 움직여도 접지 않는다', async ({
  map,
  page,
}) => {
  await map.showFirstDay();
  await dragMap(page);
  await expect(page.getByRole('slider', { name: '날짜 선택' })).toBeVisible();
});

test('날짜 막대를 옆으로 끌다가 손가락이 아래로 내려가도 현황판을 접지 않는다', async ({
  map,
  page,
}) => {
  await map.showFirstDay();
  const days = page.getByRole('slider', { name: '날짜 선택' });
  const [x, y] = await centerOf(days);
  await drag(page, { from: [x - 80, y], to: [x + 80, y + 45] });
  await expect(days).not.toHaveValue('0');
  await expect(days).toBeVisible();
});

test('보류한 공고는 실종 조건을 바꿔도 다시 볼 수 있다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  await map.answer('보류');
  await map.closeSheet();
  await page.getByRole('button', { name: '실종 위치 초기화' }).click();
  await page.getByRole('button', { name: '보류한 1마리 다시 보기' }).click();
  await expect(map.sheetTitle).toContainText('보류 목록');
});

test.describe('화면을 나눠 써서 높이가 낮을 때', () => {
  test.use({ viewport: { width: 360, height: 380 } });

  test('후보 버튼과 공고 확인 버튼을 누를 수 있다', async ({ map, page }) => {
    await map.searchPlace(CROWDED_TOWN);
    await map.startReview();
    await map.answer('우리 아이 같아요');
    await map.closeSheet();

    await page.getByRole('button', { name: '우리 아이 후보 1마리' }).click();
    await expect(map.sheet).toBeVisible();
    await map.closeSheet();
    await map.startReview();
  });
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
      [x + 5, y - 300],
    ],
    to: [
      [x + 5, y - 60],
      [x + 5, y - 200],
    ],
    durationMs: 200,
  });
  await expect(map.panelHandle).toHaveAttribute('aria-expanded', 'false');
});

test('하단 바의 버튼은 폭이 같고, 보호소 연락처는 더보기에 있다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const widths = await page
    .locator('.dock-item, #primary-action')
    .evaluateAll((items) => items.map((item) => item.offsetWidth));
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
  await expect(page.locator('#secondary-action')).toBeHidden();
  await map.openGuide();
  await expect(map.sheetTitle).toHaveText('실종 대응 방법');
});

/** 예시 공고를 모두 바꾼 자료로 다시 연다 */
const reopenWithNotices = async (map, page, change) => {
  await editResponse(page, 'core.json', (core) => ({
    ...core,
    notices: core.notices.flatMap(change),
  }));
  await map.reload();
  await map.searchPlace(CROWDED_TOWN);
};

test('공고가 없으면 보호소 연락처를 권하고, 지도를 움직이는 동안에도 아이콘 간격이 같다', async ({
  map,
  page,
}) => {
  await reopenWithNotices(map, page, () => []);
  await expect(map.status).toContainText('30km 안에 공고 없음');
  await expect(map.nextButton).toHaveText('보호소 연락처');
  expect(await readDockLabel(map.nextButton)).toEqual(['none', '"보호소"']);

  const panel = page.locator('#status-panel');
  await panel.evaluate((node) => node.classList.add('folded'));
  const widths = await page
    .locator('.dock-item')
    .evaluateAll((items) => items.map((item) => item.offsetWidth));
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
  await panel.evaluate((node) => node.classList.remove('folded'));

  await map.nextButton.click();
  await expect(map.sheetTitle).toHaveText('검색 결과 없음');
});

test('고양이가 10km 안에 없으면 버튼으로 반경을 넓힌다', async ({
  map,
  page,
}) => {
  const northOfTown = { lng: 126.92, lat: 37.74, species: 'cat' };
  await reopenWithNotices(map, page, (notice) => ({
    ...notice,
    ...northOfTown,
  }));
  await map.selectSpecies('고양이');
  await expect(map.status).toContainText('10km 안에 공고 없음');
  await map.nextButton.click();
  await expect(map.title).toHaveText(`${CROWDED_TOWN} 반경 30km`);
  await expect(map.nextButton).toHaveText('공고 확인하기');
});

test('버튼의 글자는 선택되지 않고, 공고 내용은 선택할 수 있다', async ({
  map,
  page,
}) => {
  const readUserSelect = (locator) =>
    locator.evaluate((node) => getComputedStyle(node).userSelect);
  const selectByLongPress = (locator) =>
    locator.evaluate((node) => {
      getSelection().selectAllChildren(node);
      return getSelection().toString();
    });
  await map.searchPlace(CROWDED_TOWN);
  expect(await selectByLongPress(page.locator('#panel-summary'))).toBe('');
  expect(await readUserSelect(map.nextButton)).toBe('none');

  await map.startReview();
  expect(await readUserSelect(page.locator('.sheet-body'))).toBe('text');
  expect(await readUserSelect(page.locator('#search-input'))).toBe('text');
});
