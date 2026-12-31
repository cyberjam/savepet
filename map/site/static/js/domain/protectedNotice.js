import { daysBetween, today } from './dates.js';
import { mercatorX, mercatorY } from './geo.js';
import { Notice } from './notice.js';

/** 공고 종료가 얼마나 가까운지 */
export const DEADLINE_LEVEL = {
  ENDED: 'ended',
  /** URGENT_DAYS 이내에 종료 */
  URGENT: 'urgent',
  NORMAL: 'normal',
};

export const URGENT_DAYS = 2;

/** 공고 id 로 만드는 고정된 난수. 매번 같은 순서로 섞기 위해 쓴다 */
const stableRandom = (id) => (Number(id.slice(-7)) * 7919) % 100003;

/**
 * 보호 중인 공고. 지도에 표시하고, 사진과 공고 기간이 있다.
 * 필드는 notice.js 의 ProtectedNoticeRecord 에 적혀 있다.
 */
export class ProtectedNotice extends Notice {
  constructor(record, references) {
    super(record, references);
    this.mapX = mercatorX(record.lng);
    this.mapY = mercatorY(record.lat);
    this.displayOrder = stableRandom(record.id);
  }

  get hasPhoto() {
    return this.photos.length > 0;
  }

  /** 가림 처리하지 않고 보여 줄 사진이 있는지 */
  get hasVisiblePhoto() {
    return this.hasPhoto && !this.hasGraphicPhoto;
  }

  get faceUrl() {
    return `face/${this.id}.webp`;
  }

  get photoList() {
    return this.photos.map(([width, height], index) => ({
      url: `photo/${this.id}-${index + 1}.webp`,
      width,
      height,
    }));
  }

  /** 공고 종료일까지 남은 일수. 지났으면 음수 */
  daysLeft() {
    return daysBetween(today(), this.noticeEnd);
  }

  /** '공고 7일 남음'. 무엇이 끝나는지 알 수 있게 '공고'를 함께 적는다 */
  get daysLeftText() {
    const daysLeft = this.daysLeft();
    if (daysLeft < 0) return '공고 종료';
    return daysLeft === 0 ? '공고 오늘 종료' : `공고 ${daysLeft}일 남음`;
  }

  /**
   * 종료가 얼마나 가까운지(level)와 핀과 사진에 표시할 문구(label). 여유가 있으면 문구는 ''
   * 공고가 끝나도 동물은 보호소에 있다. '공고 종료'라고 적으면 이미 끝난 일로 읽힌다
   */
  deadline() {
    const daysLeft = this.daysLeft();
    const { ENDED, URGENT, NORMAL } = DEADLINE_LEVEL;
    if (daysLeft < 0) return { level: ENDED, label: '보호 중' };
    return daysLeft <= URGENT_DAYS
      ? { level: URGENT, label: this.daysLeftText }
      : { level: NORMAL, label: '' };
  }
}
