import { addDays, today } from '../../site/static/js/domain/dates.js';
import { editResponse } from './support/editResponse.js';
import { CROWDED_TOWN, TOWN_WITH_CLOSED_NOTICE } from './support/sampleSite.js';
import { animatedTest, expect, test } from './support/test.js';
import { moveFingers } from './support/touch.js';

test('실종 위치를 지정하면 하단 바에서 조건을 고르고, 다른 곳을 누르면 선택지가 닫힌다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await page.locator('#lost-day').click();
  await expect(map.lostDayChoices).toBeVisible();
  await page.touchscreen.tap(60, 200);
  await expect(map.lostDayChoices).toBeHidden();
  await expect(map.sheet).toBeHidden();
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
    `공고 목록 보기, ${count}마리`,
  );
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
  const panel = page.locator('#status-panel');
  const { width } = await dock.boundingBox();
  const box = await panel.boundingBox();
  await moveFingers(page, {
    from: [[60, 300]],
    to: [[100, 340]],
    durationMs: 200,
    onTouched: () => expect(map.status).toBeVisible(),
  });
  await expect(map.status).toBeHidden();
  expect((await dock.boundingBox()).width).toBeLessThan(width);
  // 지도를 맞추는 자리는 그대로여야 한다
  expect(await panel.boundingBox()).toEqual(box);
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

/** 접은 하단 바와 검색창이 되돌아오는 과정을 처음부터 끝까지 다섯 번 멈춰 잰다 */
const measureWhileUnfolding = (page) =>
  page.evaluate(() => {
    const find = (id) => document.getElementById(id);
    const startTransitions = (isFolded) => {
      find('status-panel').classList.toggle('folded', isFolded);
      return document.getAnimations().filter((it) => it.transitionProperty);
    };
    const measure = () => ({
      dockWidth: find('dock').offsetWidth,
      panelHeight: find('status-panel').offsetHeight,
      summaryWidth: find('panel-summary').offsetWidth,
      hiddenNamePx:
        find('search-input').scrollWidth - find('search-input').clientWidth,
    });
    startTransitions(true).forEach((transition) => transition.finish());
    const transitions = startTransitions(false);
    return [0, 0.25, 0.5, 0.75, 1].map((progress) => {
      transitions.forEach((transition) => {
        transition.pause();
        const { endTime } = transition.effect.getComputedTiming();
        Object.assign(transition, { currentTime: endTime * progress });
      });
      return measure();
    });
  });

animatedTest(
  '하단 바와 검색창이 되돌아오는 동안에도 안내와 실종 위치의 이름이 잘리지 않는다',
  async ({ map, page }) => {
    await map.searchPlace(CROWDED_TOWN);
    const steps = await measureWhileUnfolding(page);
    const { dockWidth, ...last } = steps.at(-1);
    expect(steps[0].dockWidth).toBeLessThan(dockWidth);
    expect(last.hiddenNamePx).toBe(0);
    steps.forEach((step) => expect(step).toMatchObject(last));
  },
);

test('저장한 공고는 실종 조건을 바꿔도 다시 볼 수 있다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  await map.answer('저장');
  await map.closeSheet();
  await page.getByRole('button', { name: '실종 위치 초기화' }).click();
  await map.openAnswered();
  await map.tiles.first().click();
  await expect(map.sheetTitle).toContainText('저장한 공고');
});

test('하단 바의 버튼은 폭이 같고, 보호소 연락처는 더보기에 있다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const widths = await page
    .locator('.dock-item:visible, #primary-action')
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
    .locator('.dock-item:visible')
    .evaluateAll((items) => items.map((item) => item.offsetWidth));
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
  await panel.evaluate((node) => node.classList.remove('folded'));

  await map.nextButton.click();
  await expect(map.sheetTitle).toHaveText('검색 결과 없음');
});

test('실종 직후에는 하단 바의 첫 줄에 보호소 연락처를 함께 보여 준다', async ({
  map,
  page,
}) => {
  const foundDay = addDays(today(), -1);
  await reopenWithNotices(map, page, (notice) => ({ ...notice, foundDay }));
  await map.selectLostDay(0);
  await expect(map.status).toHaveText('실종일 이후 발견된 동물 없음');
  await expect(map.nextButton).toHaveText('공고 목록 보기');
  const contact = page.getByRole('button', {
    name: '보호소 연락처',
    exact: true,
  });
  const button = await contact.boundingBox();
  const status = await map.status.boundingBox();
  expect(button.x).toBeGreaterThan(status.x + status.width);
  expect(button.y).toBeLessThan(status.y);
  expect(button.y + button.height).toBeGreaterThan(status.y + status.height);
  await contact.click();
  await expect(map.sheet).toContainText('보호소');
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
  await expect(map.nextButton).toHaveText('공고 목록 보기');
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
