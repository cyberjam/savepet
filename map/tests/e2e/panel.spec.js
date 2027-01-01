import { addDays, today } from '../../site/static/js/domain/dates.js';
import { editResponse } from './support/editResponse.js';
import { holdResponse } from './support/holdResponse.js';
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

/** 접은 검색창의 폭과, 입력칸에서 잘린 글자의 폭. 지도가 멈추면 펼쳐지므로 접자마자 잰다 */
const measureFoldedSearchForm = (page) =>
  page.locator('#search-form').evaluate((form) => {
    const panel = document.getElementById('status-panel');
    const input = form.querySelector('input');
    panel.classList.add('folded');
    const measured = {
      width: form.offsetWidth,
      hiddenPx: input.scrollWidth - input.clientWidth,
    };
    panel.classList.remove('folded');
    return measured;
  });

test('지도를 움직이는 동안 검색창은 실종 위치의 이름이 잘리지 않는 만큼만 남긴다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const searchForm = page.locator('#search-form');
  const { width } = await searchForm.boundingBox();
  const short = await measureFoldedSearchForm(page);
  expect(short.hiddenPx).toBe(0);
  expect(short.width).toBeLessThan(width);

  await map.searchPlace(TOWN_WITH_CLOSED_NOTICE);
  expect((await searchForm.boundingBox()).width).toBe(width);
  const long = await measureFoldedSearchForm(page);
  expect(long.hiddenPx).toBe(0);
  expect(long.width).toBeGreaterThan(short.width);
});

test('시·군·구의 범위를 받는 동안에도 검색창에서 고른 이름이 잘리지 않는다', async ({
  map,
  page,
}) => {
  await holdResponse(page, '**/base/areas/**');
  await map.searchInput.fill('팔달구');
  await map.searchResults.first().click();
  await expect(map.searchInput).toHaveValue('팔달구 (경기 수원시)');
  expect((await measureFoldedSearchForm(page)).hiddenPx).toBe(0);
});

/** 사파리처럼 입력칸의 scrollWidth 와 clientWidth 에 안쪽 여백까지 넣는다 */
const pretendSafariInput = (page) =>
  page.addInitScript(() => {
    ['scrollWidth', 'clientWidth'].forEach((name) => {
      const { get } = Object.getOwnPropertyDescriptor(Element.prototype, name);
      Object.defineProperty(HTMLInputElement.prototype, name, {
        get() {
          const { paddingLeft, paddingRight } = getComputedStyle(this);
          const padding = parseFloat(paddingLeft) + parseFloat(paddingRight);
          return get.call(this) + padding;
        },
      });
    });
  });

test('태블릿에서 가로로 열었다가 세로로 돌려도 검색창이 세로로 연 것과 같다', async ({
  map,
  page,
}) => {
  const portrait = { width: 810, height: 1080 };
  await pretendSafariInput(page);
  await page.setViewportSize(portrait);
  await map.reload();
  const expected = await measureFoldedSearchForm(page);

  await page.setViewportSize({ width: 1080, height: 810 });
  await map.reload();
  await page.setViewportSize(portrait);
  await expect(page.locator('#app')).toHaveClass(/has-dock/);
  expect(await measureFoldedSearchForm(page)).toEqual(expected);
  await expect(map.searchInput).toHaveAttribute(
    'placeholder',
    '실종 위치 검색 (동·역 이름)',
  );
});

test('첫 화면에서도 지도를 움직이는 동안 검색창이 짧은 안내문만 남기고 줄어든다', async ({
  map,
  page,
}) => {
  const expectPlaceholder = (text) =>
    expect(map.searchInput).toHaveAttribute('placeholder', text);
  const searchForm = page.locator('#search-form');
  const { width } = await searchForm.boundingBox();
  await moveFingers(page, {
    from: [await map.findEmptyPoint()],
    to: [[100, 340]],
    durationMs: 200,
    onMoved: async () => {
      await expectPlaceholder('실종 위치 검색');
      expect((await searchForm.boundingBox()).width).toBeLessThan(width);
    },
  });
  await expectPlaceholder('실종 위치 검색 (동·역 이름)');
  expect((await searchForm.boundingBox()).width).toBe(width);
});

/** 접은 하단 바와 검색창이 되돌아오기 시작하자마자 멈춘다 */
const startUnfolding = (page) =>
  page.evaluateHandle(() => {
    const startTransitions = (isFolded) => {
      const panel = document.getElementById('status-panel');
      panel.classList.toggle('folded', isFolded);
      return document.getAnimations().filter((it) => it.transitionProperty);
    };
    startTransitions(true).forEach((transition) => transition.finish());
    const transitions = startTransitions(false);
    transitions.forEach((transition) => transition.pause());
    return transitions;
  });

/** 멈춘 애니메이션을 progress(0~1)까지 진행한 화면을 그린 뒤에 잰다 */
const measureAt = (pausedTransitions, progress) =>
  pausedTransitions.evaluate(async (transitions, ratio) => {
    transitions.forEach((transition) => {
      const { endTime } = transition.effect.getComputedTiming();
      Object.assign(transition, { currentTime: endTime * ratio });
    });
    await new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve));
    });
    const find = (id) => document.getElementById(id);
    const input = find('search-input');
    // 안내문은 잘려도 scrollWidth 가 늘지 않아 글자의 폭을 canvas 로 잰다
    const pen = document.createElement('canvas').getContext('2d');
    pen.font = getComputedStyle(input).font;
    const { width } = pen.measureText(input.value || input.placeholder);
    return {
      dockWidth: find('dock').offsetWidth,
      panelHeight: find('status-panel').offsetHeight,
      summaryWidth: find('panel-summary').offsetWidth,
      hiddenTextPx: Math.max(0, width - input.clientWidth),
    };
  }, progress);

/** 되돌아오는 과정을 처음부터 끝까지 다섯 번 잰다 */
const measureWhileUnfolding = async (page) => {
  const transitions = await startUnfolding(page);
  return [0, 0.25, 0.5, 0.75, 1].reduce(
    async (previous, progress) => [
      ...(await previous),
      await measureAt(transitions, progress),
    ],
    Promise.resolve([]),
  );
};

animatedTest(
  '하단 바와 검색창이 되돌아오는 동안에도 안내와 검색창의 글자가 잘리지 않는다',
  async ({ map, page }) => {
    const expectNothingHidden = async () => {
      const steps = await measureWhileUnfolding(page);
      const { dockWidth, ...last } = steps.at(-1);
      expect(steps[0].dockWidth).toBeLessThan(dockWidth);
      expect(last.hiddenTextPx).toBe(0);
      steps.forEach((step) => expect(step).toMatchObject(last));
    };
    await expectNothingHidden();
    await map.searchPlace(CROWDED_TOWN);
    await expectNothingHidden();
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
