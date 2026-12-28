import { MapPage } from './support/mapPage.js';
import { CROWDED_TOWN } from './support/sampleSite.js';
import { expect, test } from './support/test.js';

/** 휴대폰의 공유 창 대신 전달된 글을 모으게 하고, 실종 위치를 지정한 지도를 연다 */
const openNearbyMap = async (page) => {
  const sharedTexts = [];
  await page.exposeFunction('collectSharedText', (text) => {
    sharedTexts.push(text);
  });
  await page.addInitScript(() => {
    navigator.share = ({ text }) => window.collectSharedText(text);
  });
  const map = new MapPage(page);
  await map.open();
  await map.searchPlace(CROWDED_TOWN);
  return { map, sharedTexts };
};

test('지도를 공유하면 실종 조건을 적은 글과 주소를 함께 보낸다', async ({
  page,
}) => {
  const { map, sharedTexts } = await openNearbyMap(page);
  await map.selectSpecies('강아지');
  await map.selectLostDay(5);
  await map.shareMap();

  await expect.poll(() => sharedTexts).toHaveLength(1);
  const [message, address] = sharedTexts[0].split('\n');
  expect(message).toMatch(
    /^서울 마포구 연남동에서 \d+월 \d+일 실종된 강아지를 찾고 있어요\./,
  );
  expect(address).toBe(page.url());
});

test('실종일을 이전으로만 지정하면 공유하는 글에도 그렇게 적고, 다시 열어도 유지한다', async ({
  page,
}) => {
  const { map, sharedTexts } = await openNearbyMap(page);
  const earlier = map.lostDayChoices.getByRole('button', { name: /이전$/ });
  await map.openPopover('lost-day-choices');
  const label = await earlier.textContent();
  expect(label).toMatch(/^\d+월 \d+일 이전$/);
  await earlier.click();
  await map.shareMap();
  await expect.poll(() => sharedTexts).toHaveLength(1);
  expect(sharedTexts[0]).toContain(`연남동에서 ${label}에 실종된`);

  await map.reload();
  await map.openPopover('lost-day-choices');
  await expect(earlier).toHaveText(label);
  await expect(earlier).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#lost-day')).toHaveText(/\d+\/\d+ 이전 실종/);
});

test('카드의 공유 버튼은 그 공고를 보내고, 실종 위치는 담지 않는다', async ({
  page,
}) => {
  const { map, sharedTexts } = await openNearbyMap(page);
  await map.startReview();
  await expect(page.getByRole('button', { name: '지도 공유' })).toBeHidden();
  // '더보기'에 접혀 있어 보이는 글자로는 읽을 수 없다
  const noticeNo = await map.sheet.getByText(/^예시-/).textContent();
  await map.sheet.getByRole('button', { name: '공고 공유' }).click();

  await expect.poll(() => sharedTexts).toHaveLength(1);
  const [message] = sharedTexts;
  expect(message).toContain(`공고번호 ${noticeNo}`);
  expect(message).toMatch(/\/dist\/notice\/\d{15}\.html$/);
  expect(message).not.toContain('place=');

  await map.closeSheet();
  await map.shareMap();
  await expect.poll(() => sharedTexts).toHaveLength(2);
  expect(sharedTexts[1]).toContain(page.url());
});
