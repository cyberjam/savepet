import { editResponse, hideNewNotices } from './support/editResponse.js';
import { MapPage } from './support/mapPage.js';
import { pretendIos } from './support/pretendIos.js';
import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';

const selectLossConditions = async (map) => {
  await map.searchPlace(CROWDED_TOWN);
  await map.selectSpecies('강아지');
  await map.selectLostDay(5);
};

const readLossConditions = async (map) => ({
  title: await map.title.innerText(),
  lostDay: await map.page.locator('#lost-day').textContent(),
  isDog: await map.speciesButton('강아지').getAttribute('aria-pressed'),
});

test('새로고침해도 실종 조건과 응답이 남는다', async ({ map, page }) => {
  await selectLossConditions(map);
  await map.startReview();
  await map.answer('우리 아이 아니에요');
  await map.answer('우리 아이 같아요');
  await map.closeSheet();
  const conditions = await readLossConditions(map);
  const count = await map.readCount();

  await map.reload();
  expect(await readLossConditions(map)).toEqual(conditions);
  await expect(map.count).toHaveText(`${count}마리 남음`);
  await expect(
    page.getByRole('button', { name: '우리 아이 후보 1마리' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: '제외 1마리' })).toBeVisible();
});

test('공유 링크를 열면 같은 실종 조건이 나온다', async ({ map, browser }) => {
  await selectLossConditions(map);
  await map.shareMap();
  await expect(map.toast).toHaveText('대화창에 붙여 넣을 메시지를 복사했어요');
  const link = (await map.readClipboard()).split('\n').at(-1);

  const familyContext = await browser.newContext();
  const familyMap = new MapPage(await familyContext.newPage());
  await familyMap.open(link);
  expect(await readLossConditions(familyMap)).toEqual(
    await readLossConditions(map),
  );
  await familyContext.close();
});

test('카드를 닫은 화면에 공유 링크를 붙여 넣어도 그 조건을 적용한다', async ({
  map,
  page,
}) => {
  await selectLossConditions(map);
  const familyLink = page.url().replace('radius=10', 'radius=5');
  await map.selectRadius(30);
  await map.startReview();
  await map.closeSheet();

  await map.open(familyLink);
  await expect(map.title).toHaveText(`${CROWDED_TOWN} 반경 5km`);
  await map.toast.getByRole('button', { name: '되돌리기' }).click();
  await expect(map.title).toHaveText(`${CROWDED_TOWN} 반경 30km`);
});

test('북마크로 다시 열면 나중에 고친 조건을 유지하고, 링크 조건도 적용할 수 있다', async ({
  map,
  page,
}) => {
  await selectLossConditions(map);
  const bookmark = page.url();
  const bookmarked = await readLossConditions(map);
  await map.selectLostDay(9);
  await map.selectRadius(5);
  const conditions = await readLossConditions(map);

  await page.goto('about:blank');
  await map.open(bookmark);
  expect(await readLossConditions(map)).toEqual(conditions);
  await expect(map.toast).toContainText(/^저장된 조건\(.+ 실종, 5km\)/);
  await map.toast.getByRole('button', { name: '링크 조건 적용' }).click();
  expect(await readLossConditions(map)).toEqual(bookmarked);
});

test('다른 탭에서 다른 조건을 찾아도, 새로고침한 탭은 주소에 적힌 조건으로 열린다', async ({
  map,
  page,
  context,
}) => {
  await selectLossConditions(map);
  const address = page.url();
  const conditions = await readLossConditions(map);

  const otherMap = new MapPage(await context.newPage());
  await otherMap.open();
  await otherMap.selectSpecies('고양이');
  await otherMap.selectRadius(5);

  await map.reload();
  expect(await readLossConditions(map)).toEqual(conditions);
  await expect(page).toHaveURL(address);
  await expect(map.toast).toBeHidden();
});

test('링크를 열었다가 되돌린 뒤 같은 링크를 다시 열어도 적용한다', async ({
  map,
  page,
}) => {
  await selectLossConditions(map);
  const familyLink = page.url().replace('radius=10', 'radius=5');
  await map.selectRadius(30);

  await map.open(familyLink);
  await expect(map.title).toHaveText(`${CROWDED_TOWN} 반경 5km`);
  await map.toast.getByRole('button', { name: '되돌리기' }).click();
  await expect(map.title).toHaveText(`${CROWDED_TOWN} 반경 30km`);
  await page.goto('about:blank');
  await map.open(familyLink);
  await expect(map.title).toHaveText(`${CROWDED_TOWN} 반경 5km`);
});

test('최근 2주 재생 중에 공유 링크를 열면 그 조건의 공고를 모두 보여 준다', async ({
  map,
  page,
}) => {
  await map.searchPlace(CROWDED_TOWN);
  const count = await map.readCount();
  const sharedHash = await page.evaluate(() => window.location.hash);
  await page.getByRole('button', { name: '실종 위치 초기화' }).click();
  await map.showFirstDay();

  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, sharedHash);
  await expect(map.title).toContainText(CROWDED_TOWN);
  await expect(map.clusterPin(CROWDED_TOWN, count)).toBeVisible();
});

test('다시 방문하면 그사이 등록된 공고를 신규로 먼저 보여 준다', async ({
  page,
}) => {
  const map = new MapPage(page);
  await hideNewNotices(page);
  await map.open();
  await map.searchPlace(CROWDED_TOWN);

  await page.unroute('**/core.json');
  await map.reload();
  await expect(map.status).toContainText(/신규 \d+마리/);
  await expect(map.nextButton).toHaveText(/^신규 \d+마리 확인$/);
  await map.startReview();
  await expect(map.sheetTitle).toContainText('신규');
});

const publishNextBuild = (page) =>
  editResponse(page, 'build.json', (build) => ({
    ...build,
    buildId: '다음 빌드',
  }));

const returnAfterHalfHour = async (page) => {
  await page.clock.fastForward('30:00');
  await page.evaluate(() =>
    document.dispatchEvent(new Event('visibilitychange')),
  );
};

test('화면을 켜 둔 사이 새 공고가 반영되면 새로고침을 안내한다', async ({
  page,
}) => {
  const map = new MapPage(page);
  await page.clock.install();
  await map.open();

  await publishNextBuild(page);
  await returnAfterHalfHour(page);
  const updateButton = page.getByRole('button', {
    name: '새 공고가 반영됐어요 · 새로고침',
  });
  await updateButton.click();
  await map.waitUntilReady();
  await expect(updateButton).toBeHidden();
});

test('홈 화면 앱은 돌아왔을 때 새 빌드로 바꾸되, 카드를 보던 중이면 안내만 한다', async ({
  page,
}) => {
  const map = new MapPage(page);
  await pretendIos(page, { isHomeScreenApp: true });
  await page.clock.install();
  await map.open();
  await map.searchPlace(CROWDED_TOWN);
  await map.startReview();
  await publishNextBuild(page);

  await returnAfterHalfHour(page);
  await expect(page.locator('#update-button')).not.toHaveAttribute('hidden');
  await expect(map.sheet).toBeVisible();

  await map.closeSheet();
  await expect(page.locator('#update-button')).toBeVisible();
  await page.evaluate(() => document.activeElement.blur());
  const reloaded = page.waitForEvent('load');
  await returnAfterHalfHour(page);
  await reloaded;
  await map.waitUntilReady();
  await expect(map.title).toContainText(CROWDED_TOWN);
  await expect(page.locator('#update-button')).toBeHidden();
});

test('배포된 코드와 버전이 다르면 한 번만 새로고침하고, 그래도 다르면 그대로 연다', async ({
  page,
}) => {
  const map = new MapPage(page);
  const openings = [];
  page.on('domcontentloaded', () => openings.push(page.url()));
  const staticPath = 'static-next';
  await editResponse(page, 'build.json', (build) => ({ ...build, staticPath }));

  await page.goto('./');
  await expect.poll(() => openings.length).toBe(2);
  await map.waitUntilReady();
  await expect(map.title).toBeVisible();
  expect(openings).toHaveLength(2);
});
