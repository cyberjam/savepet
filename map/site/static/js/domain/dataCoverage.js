import {
  addDays,
  daysBetween,
  formatMonthDay,
  hoursSince,
  today,
} from './dates.js';
import { STALE_AFTER_HOURS } from './refreshSchedule.js';

const JUST_LOST_DAYS = 1;

/** 수집한 공고의 기간과 실종일의 관계 */
export class DataCoverage {
  #meta;

  #lostDay;

  constructor(meta, lostDay) {
    this.#meta = meta;
    this.#lostDay = lostDay;
  }

  /** '08:36' */
  get collectedTime() {
    return this.#meta.collectedAt.slice(-5);
  }

  /** '12월 25일 08:36' */
  get collectedText() {
    return `${formatMonthDay(this.#meta.lastDay)} ${this.collectedTime}`;
  }

  get isStale() {
    return hoursSince(this.#meta.collectedAt) > STALE_AFTER_HOURS;
  }

  /** 실종일이 수집 범위보다 이르면 데이터에 없는 기간('9월 25일 이전'). 없으면 '' */
  get missingPeriod() {
    return this.#periodBefore(this.#meta.firstDay);
  }

  /**
   * 보호 중인 공고만 데이터에 있는 기간('11월 24일 이전'). 없으면 ''.
   * 실종일이 수집 범위보다도 이르면 missingPeriod 와 겹치지 않게 시작일을 함께 적는다.
   */
  get missingClosedPeriod() {
    const { firstDay, closedFirstDay } = this.#meta;
    if (firstDay === closedFirstDay) return '';
    return this.missingPeriod
      ? `${formatMonthDay(firstDay)}~${formatMonthDay(addDays(closedFirstDay, -1))}`
      : this.#periodBefore(closedFirstDay);
  }

  /** 마지막 수집일보다 나중에 실종된 경우. 아직 공고가 있을 수 없다 */
  get isLostAfterCollection() {
    return this.#lostDay > this.#meta.lastDay;
  }

  get daysSinceLost() {
    return this.#lostDay ? daysBetween(this.#lostDay, today()) : null;
  }

  get isJustLost() {
    return this.#lostDay !== '' && this.daysSinceLost <= JUST_LOST_DAYS;
  }

  /** 실종일이 day 보다 이를 때 그 전날까지의 기간 */
  #periodBefore(day) {
    if (!this.#lostDay || this.#lostDay >= day) return '';
    return `${formatMonthDay(addDays(day, -1))} 이전`;
  }
}
