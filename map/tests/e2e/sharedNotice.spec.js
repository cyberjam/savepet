import { MapPage } from './support/mapPage.js';
import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';

/** 예시 공고 가운데 사진이 여러 장인 공고(pipeline/sample.py) */
const NOTICE_ID = '900000000000002';

const openSharedNotice = async (page) => {
  const map = new MapPage(page);
  await map.open(`notice/${NOTICE_ID}.html`);
  await expect(map.sheet).toBeVisible();
  return map;
};

test('링크를 열면 지도에서 그 공고가 열리고, 닫으면 전국 지도가 나온다', async ({
  page,
}) => {
  const map = await openSharedNotice(page);
  await expect(map.sheetTitle).toContainText('공유받은 공고 · 서울 마포구');
  await expect(page.getByRole('button', { name: /공유/ })).toHaveCount(1);
  await expect(
    map.sheet.getByRole('link', { name: '보호소에 전화' }),
  ).toHaveAttribute('href', /^tel:/);

  await map.closeSheet();
  expect(new URL(page.url()).hash).toBe('');
  await expect(map.searchInput).toHaveValue('');
});

test('카드가 뜨자마자 눌러도 공유한다', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.share = async ({ text }) => {
      document.title = text;
    };
  });
  const map = await openSharedNotice(page);
  // map.answer() 는 연타 방지가 끝나기를 기다리므로 직접 누른다
  await map.sheet.getByRole('button', { name: '공유하기' }).click();
  await expect(page).toHaveTitle(new RegExp(`/notice/${NOTICE_ID}\\.html$`));
});

test('새로고침해도 같은 공고를 보고, 뒤로 가면 카드만 닫힌다', async ({
  page,
}) => {
  const map = await openSharedNotice(page);
  await map.reload();
  await expect(map.sheetTitle).toContainText('공유받은 공고');
  await page.goBack();
  await expect(map.sheet).toBeHidden();
  expect(new URL(page.url()).hash).toBe('');
});

test('이 근처에서 잃어버렸으면 발견 위치를 실종 위치로 지정한다', async ({
  page,
}) => {
  const map = await openSharedNotice(page);
  await map.answer('이 근처에서 잃어버렸어요');
  await expect(map.sheet).toBeHidden();
  await expect(map.title).toHaveText(/동 근처 반경 \d+km$/);
  await expect(map.toast).toContainText('실종 위치를 지정했어요');
});

test('저장된 실종 위치가 있어도 그대로 두고 공고를 연다', async ({ page }) => {
  const map = new MapPage(page);
  await map.open();
  await map.searchPlace(CROWDED_TOWN);
  await openSharedNotice(page);
  await map.closeSheet();
  await expect(map.title).toContainText(CROWDED_TOWN);
  expect(page.url()).toContain('#place=');
});

test('보호가 끝난 공고는 처리 결과와 보호소 연락처를 안내한다', async ({
  page,
}) => {
  const { dataPath } = await (await page.request.get('build.json')).json();
  const response = await page.request.get(`${dataPath}/more.json`);
  const { closed } = await response.json();
  const { id } = closed.find(({ outcome }) => outcome === 'adopted');
  const map = new MapPage(page);
  await map.open(`./#notice=${id}`);
  await expect(map.sheetTitle).toHaveText(
    '공유받은 공고가 지도에서 내려갔어요',
  );
  await expect(map.sheet).toContainText('입양됐어요');
  await expect(
    map.sheet.getByRole('link', { name: /전화 걸기/ }),
  ).toBeVisible();
});

test('처리 결과를 모르는 공고는 공식 사이트로 안내한다', async ({ page }) => {
  const map = new MapPage(page);
  await map.open('./#notice=100000000000000');
  await expect(map.sheet).toContainText('공고 목록에서 빠졌어요');
  await map.sheet
    .getByRole('button', { name: '보호 중인 다른 공고 보기' })
    .click();
  await expect(map.sheet).toBeHidden();
});
