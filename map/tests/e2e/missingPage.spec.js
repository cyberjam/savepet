import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { MapPage } from './support/mapPage.js';
import { expect, test } from './support/test.js';

const DEPLOYED_SITE = 'https://cyberjam.github.io/savepet/';
const SITE_FOLDER = new URL('../../dist/', import.meta.url);

/** 404 응답과 배포 주소의 요청도 문제로 기록되므로 끈다 */
test.use({ failsOnProblem: false });

/** GitHub Pages 처럼, 없는 파일을 요청하면 주소는 그대로 두고 404.html 을 보낸다 */
test.beforeEach(async ({ page }) => {
  await page.route(`${DEPLOYED_SITE}**`, (route) => {
    const { pathname } = new URL(route.request().url());
    const name = pathname.replace('/savepet/', '') || 'index.html';
    const file = new URL(name, SITE_FOLDER);
    return existsSync(file)
      ? route.fulfill({ path: fileURLToPath(file) })
      : route.fulfill({
          path: fileURLToPath(new URL('404.html', SITE_FOLDER)),
          status: 404,
        });
  });
});

test('내려간 공고의 링크는 지도에서 현재 상태를 안내한다', async ({ page }) => {
  const map = new MapPage(page);
  await map.open(`${DEPLOYED_SITE}notice/100000000000000.html`);
  await expect(map.sheet).toContainText('공고 목록에서 빠졌어요');
});

test('그 밖의 주소에서는 지도를 여는 버튼을 보여 준다', async ({ page }) => {
  await page.goto(`${DEPLOYED_SITE}unknown`);
  await page.getByRole('link', { name: '지도 열기' }).click();
  await new MapPage(page).waitUntilReady();
  await expect(page).toHaveURL(DEPLOYED_SITE);
});
