import { expect } from '@playwright/test';

import {
  addDays,
  formatMonthDay,
  today,
} from '../../../site/static/js/domain/dates.js';

/** 렌더링이 끝난 뒤부터 0.8초를 재므로, 느린 컴퓨터에서도 지나가게 여유를 둔다 */
const DOUBLE_TAP_GUARD_MS = 1200;

/** 지도 화면에서 사용자가 하는 동작과 확인하는 내용 */
export class MapPage {
  constructor(page) {
    this.page = page;
    this.searchInput = page.getByRole('combobox', { name: '실종 위치 검색' });
    this.resultList = page.getByRole('listbox', { name: '검색 결과' });
    this.searchResults = this.resultList.getByRole('option');
    this.title = page.locator('#panel-title');
    this.status = page.locator('#panel-status');
    this.count = page.locator('#panel-count');
    this.panelHandle = page.getByRole('button', { name: '안내 패널' });
    this.lostDayChoices = page.getByRole('group', { name: '실종일' });
    /** 상황에 따라 '공고 목록 보기', '30km로 넓히기', '보호소 연락처' 로 바뀐다 */
    this.nextButton = page.locator('#primary-action');
    this.toast = page.locator('#toast');
    this.pins = page.locator('.pin');
    /** 공고 하나만 나타내는 핀. 여러 공고를 묶은 핀에는 숫자만 적혀 있다 */
    this.singlePins = this.pins.filter({ hasNotText: /^\d+$/ });
    this.list = page.getByRole('region', { name: '공고 목록' });
    this.tiles = this.list.locator('.tile');
    /** '차례로 확인', '이어서 확인 (3 / 12)', '신규 3마리 확인' */
    this.reviewButton = this.list.locator('.list-note button');
    this.sheet = page.getByRole('region', { name: '공고 상세' });
    this.sheetTitle = this.sheet.getByRole('heading', { level: 2 });
  }

  async open(path = './') {
    await this.page.goto(path);
    await this.waitUntilReady();
  }

  async reload() {
    await this.page.reload();
    await this.waitUntilReady();
  }

  async waitUntilReady() {
    await expect(this.page.locator('#loading')).toBeHidden();
  }

  /** 검색 결과의 첫 번째 지명을 실종 위치로 지정한다 */
  async searchPlace(name) {
    await this.searchInput.fill(name);
    await this.searchResults.first().click();
    await expect(this.title).toContainText(name);
  }

  /** 핀이나 조건 칩이 없는 지도 위의 자리. 핀을 누르면 공고가 열린다 */
  findEmptyPoint() {
    return this.page.evaluate(() => {
      const isMap = ([x, y]) => {
        const node = document.elementFromPoint(x, y);
        return node.closest('#map') && !node.closest('.leaflet-marker-pane');
      };
      const rows = [200, 230, 260, 290, 320];
      const columns = [60, 100, 140, 260, 300];
      return rows.flatMap((y) => columns.map((x) => [x, y])).find(isMap);
    });
  }

  /** 한 동네의 공고를 모두 묶은 핀. 이름이 있는 바깥 요소는 크기가 0 이라 안쪽을 쓴다 */
  clusterPin(town, count) {
    const name = `${town} 인근 ${count}마리 보기`;
    return this.page.getByRole('button', { name }).locator('.pin');
  }

  /** 전국을 볼 때 한 지역의 공고를 모은 핀. '수도권' */
  regionPin(name) {
    return this.page
      .getByRole('button', { name: new RegExp(`^${name} \\d+마리 보기$`) })
      .locator('.pin');
  }

  speciesButton(label) {
    return this.page
      .getByRole('group', { name: '동물 종류', includeHidden: true })
      .getByRole('button', { name: label, includeHidden: true });
  }

  radiusButton(radiusKm) {
    return this.page
      .getByRole('group', { name: '검색 반경', includeHidden: true })
      .getByRole('button', {
        name: `${radiusKm}킬로미터`,
        exact: true,
        includeHidden: true,
      });
  }

  /** 휴대폰의 하단 바와 '더보기'는 버튼을 눌러야 선택지가 뜬다 */
  async openPopover(id) {
    const toggle = this.page.locator(`[aria-controls="${id}"]`);
    if (await toggle.isVisible()) await toggle.click();
  }

  /**
   * 하단 바의 버튼 하나로 바꾸는 화면에서는 원하는 종류가 나올 때까지 누른다
   * @param {string} label  '강아지', '고양이'
   */
  async selectSpecies(label) {
    const cycleButton = this.page.locator('#species-toggle');
    if (!(await cycleButton.isVisible())) {
      await this.speciesButton(label).click();
      return;
    }
    if ((await cycleButton.innerText()) === label) return;
    await cycleButton.click();
    await this.selectSpecies(label);
  }

  /** 휴대폰의 하단 바에서는 원하는 반경이 나올 때까지 버튼을 누른다 */
  async selectRadius(radiusKm) {
    const cycleButton = this.page.locator('#radius-button');
    if (!(await cycleButton.isVisible())) {
      await this.radiusButton(radiusKm).click();
      return;
    }
    if ((await cycleButton.innerText()) === `${radiusKm}km`) return;
    await cycleButton.click();
    await this.selectRadius(radiusKm);
  }

  async shareMap() {
    await this.openPopover('more-items');
    await this.page.getByRole('button', { name: '지도 공유' }).click();
  }

  async openAbout() {
    await this.openPopover('more-items');
    await this.page.getByRole('button', { name: '지도 정보' }).click();
  }

  /** 휴대폰에서는 '더보기'에, 넓은 화면에서는 검색창 옆에, 낮은 화면에서는 현황판에 있다 */
  async openGuide() {
    await this.openPopover('more-items');
    await this.page
      .getByRole('button', { name: /보호소 연락처·대응 방법$/ })
      .click();
  }

  /**
   * 하단 바가 있는 화면에서는 버튼이 보이지 않고 키보드로만 누를 수 있다
   * @param {string} label  '지도 확대', '지도 축소'
   */
  async pressZoom(label) {
    await this.page.getByRole('button', { name: label }).press('Enter');
  }

  /** @param {number} daysAgo  오늘은 0 */
  async selectLostDay(daysAgo) {
    await this.openPopover('lost-day-choices');
    await this.selectLostDayInOpenChoices(daysAgo);
  }

  /** 이미 띄운 날짜 띠나 달력에서 고른다 */
  async selectLostDayInOpenChoices(daysAgo) {
    const label = formatMonthDay(addDays(today(), -daysAgo));
    await this.lostDayChoices
      .getByRole('button', { name: new RegExp(`^${label} `) })
      .click();
  }

  /** 검색 반경을 나타내는 원의 너비. 지도를 확대하면 커진다 */
  async readSearchAreaWidth() {
    const { width } = await this.page.locator('path.search-area').boundingBox();
    return width;
  }

  /** 현황판의 큰 숫자. 지도를 움직이는 동안 숨겨도 읽는다 */
  async readCount() {
    const text = await this.count.textContent();
    return Number(text.replace(/\D/g, ''));
  }

  /** 응답한 공고의 목록을 연다. 하단 바가 없는 화면에서는 칩으로 연다 */
  async openAnswered() {
    await this.page
      .getByRole('button', { name: /^저장/ })
      .filter({ visible: true })
      .click();
    await expect(this.list).toContainText('저장한 공고');
  }

  /**
   * 응답한 공고의 목록에서 한 묶음
   * @param {string} title  '맞아요 1', '저장 2', '제외 3'
   */
  answeredSection(title) {
    return this.list.getByRole('heading', { name: title, exact: true });
  }

  /** 사진 목록에서 고르는 우리 아이의 특징. 크기와 성별은 누를 때마다 바뀐다 */
  featureButton(name) {
    return this.list
      .getByRole('group', { name: '우리 아이 특징' })
      .getByRole('button', { name });
  }

  async openList() {
    await this.nextButton.click();
    await expect(this.list).toBeVisible();
  }

  /** 인근 공고를 카드로 연다 */
  async startReview() {
    await this.openList();
    await this.reviewButton.click();
    await expect(this.sheet).toBeVisible();
  }

  /** 겹친 핀을 나눈 뒤 핀 하나를 눌러, 넘길 목록이 없는 카드를 연다 */
  async openSingleNotice(town) {
    const crowdedPin = this.clusterPin(town, await this.readCount());
    await crowdedPin.click();
    await expect(crowdedPin).toHaveCount(0);
    await this.singlePins.first().click();
    await expect(this.sheet).toBeVisible();
    await expect(this.sheet.locator('.notice-strip')).toHaveCount(0);
  }

  /** 카드의 사진을 탭해 크게 보고, 화면을 채운 사진 영역을 돌려준다 */
  async enlargePhoto() {
    const photo = this.sheet.getByRole('button', { name: /사진 크게 보기$/ });
    await photo.first().tap();
    const viewer = this.sheet.locator('.photo-viewer.enlarged');
    await expect(viewer).toBeVisible();
    return viewer;
  }

  /** 화면이 바뀐 직후에 같은 자리를 누르면 두 번 탭한 것으로 보고 무시한다(doubleTapGuard.js) */
  waitForDoubleTapGuard() {
    return this.page.waitForTimeout(DOUBLE_TAP_GUARD_MS);
  }

  /** 응답하지 않고 옆의 공고로 넘긴다. 휴대폰에는 이전·다음 버튼이 없어 썸네일을 누른다 */
  async showNextNotice() {
    await this.sheet.locator('.thumb[aria-current] + .thumb').click();
  }

  async showPreviousNotice() {
    await this.sheet.locator('.thumb:has(+ [aria-current])').click();
  }

  /** @param {string} label  '우리 아이 아니에요', '저장', '우리 아이 맞아요' */
  async answer(label) {
    await this.waitForDoubleTapGuard();
    await this.sheet.getByRole('button', { name: label, exact: true }).click();
  }

  /** 앞의 카드가 바뀐 뒤에 다음 카드에 응답해야 하므로 차례대로 처리한다 */
  async answerRepeatedly(label, times) {
    if (times === 0) return;
    await this.answer(label);
    await this.answerRepeatedly(label, times - 1);
  }

  /** 목록에서 연 카드였으면 목록도 닫아 지도로 돌아간다 */
  async closeSheet() {
    await this.closeCard();
    if (!(await this.list.isVisible())) return;
    // 넓은 화면에서는 두 닫기 버튼이 같은 자리에 있다
    await this.waitForDoubleTapGuard();
    await this.closeList();
  }

  async closeCard() {
    await this.sheet.getByRole('button', { name: '닫기' }).click();
    await expect(this.sheet).toBeHidden();
  }

  async closeList() {
    await this.list.getByRole('button', { name: '목록 닫기' }).click();
    await expect(this.list).toBeHidden();
  }

  /** 다른 곳을 눌러 알림을 지운다. 5초 뒤에 저절로 사라진 것과 구분한다 */
  async dismissToast() {
    await this.page.locator('#map').click({ position: { x: 4, y: 200 } });
    await expect(this.toast).toBeHidden({ timeout: 1000 });
  }

  readClipboard() {
    return this.page.evaluate(() => navigator.clipboard.readText());
  }
}
