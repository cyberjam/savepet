/** 전국을 볼 때 공고를 모아 보여 주는 지역 */
import { distanceKm } from './geo.js';

/**
 * 핀은 이 순서로 나타나므로, 멀리 떨어진 지역이 번갈아 나오게 적는다.
 * 위치는 핀과 이름이 서로 겹치지 않게 지역 안팎에서 조금씩 옮긴 것이다(regionPin.js).
 */
export const REGIONS = [
  {
    name: '경남·부산',
    provinces: ['경남', '부산', '울산'],
    lng: 128.62,
    lat: 35.17,
  },
  {
    name: '수도권',
    provinces: ['서울', '인천', '경기'],
    lng: 127.01,
    lat: 37.68,
  },
  { name: '전남·광주', provinces: ['전남광주'], lng: 126.35, lat: 34.89 },
  { name: '강원', provinces: ['강원'], lng: 128.35, lat: 37.82 },
  {
    name: '충남·대전',
    provinces: ['충남', '대전', '세종'],
    lng: 126.66,
    lat: 36.55,
  },
  { name: '경북·대구', provinces: ['경북', '대구'], lng: 129.05, lat: 36.32 },
  { name: '제주', provinces: ['제주'], lng: 126.56, lat: 33.36 },
  { name: '충북', provinces: ['충북'], lng: 127.95, lat: 36.7 },
  { name: '전북', provinces: ['전북'], lng: 127.61, lat: 35.55 },
];

/** 한 지역에서 번갈아 보여 줄 사진 수. 많을수록 데이터를 더 쓴다 */
const MAX_PHOTOS = 8;

const byDistanceFrom = (point) => (a, b) =>
  distanceKm(a, point) - distanceKm(b, point);

/** 시·도의 이름이 바뀌어도 공고가 지도에서 빠지지 않게, 표에 없으면 가까운 지역에 넣는다 */
const regionOf = (notice) => {
  const [province] = notice.districtKey.split(' ');
  return (
    REGIONS.find(({ provinces }) => provinces.includes(province)) ??
    [...REGIONS].sort(byDistanceFrom(notice))[0]
  );
};

/**
 * 공고가 있는 지역만 REGIONS 의 순서로 돌려준다.
 * @param {ProtectedNotice[]} notices
 * @returns {{ region: object, notices: ProtectedNotice[] }[]}
 */
export const groupByRegion = (notices) => {
  const members = new Map(REGIONS.map((region) => [region, []]));
  notices.forEach((notice) => members.get(regionOf(notice)).push(notice));
  return [...members]
    .map(([region, regionNotices]) => ({ region, notices: regionNotices }))
    .filter((group) => group.notices.length > 0);
};

const byNewest = (a, b) =>
  b.noticeStart.localeCompare(a.noticeStart) || a.displayOrder - b.displayOrder;

/** 지역 핀에 번갈아 보여 줄 공고. 새로 올라온 공고부터 고른다. 보여 줄 사진이 없으면 발바닥 아이콘을 보여 줄 공고 하나 */
export const pickFeatured = (notices) => {
  const withPhoto = notices.filter(({ isPhotoHidden }) => !isPhotoHidden);
  return withPhoto.length > 0
    ? withPhoto.sort(byNewest).slice(0, MAX_PHOTOS)
    : notices.slice(0, 1);
};
