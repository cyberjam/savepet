/** 좌표 계산. 위치는 { lng, lat } 객체로 받는다 */
export const METERS_PER_KM = 1000;
const EARTH_DIAMETER_KM = 12742;
const RADIANS_PER_DEGREE = Math.PI / 180;

const toRadians = (degrees) => degrees * RADIANS_PER_DEGREE;
const haversine = (radians) => Math.sin(radians / 2) ** 2;

export const distanceKm = (from, to) => {
  const latitudeTerm = haversine(toRadians(to.lat - from.lat));
  const longitudeTerm = haversine(toRadians(to.lng - from.lng));
  const latitudeScale =
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat));
  return (
    EARTH_DIAMETER_KM *
    Math.asin(Math.sqrt(latitudeTerm + latitudeScale * longitudeTerm))
  );
};

const KM_PER_LATITUDE_DEGREE = 111.2;

/** 그 위도에서 경도와 위도 1도의 길이 */
export const kmPerDegree = (lat) => ({
  lng: KM_PER_LATITUDE_DEGREE * Math.cos(toRadians(lat)),
  lat: KM_PER_LATITUDE_DEGREE,
});

/** 두 점 [경도, 위도]를 이은 선분까지의 거리. 수십 km 안에서는 땅을 평면으로 봐도 된다 */
export const kmBetweenLineAnd = ({ lng, lat }, start, end) => {
  const km = kmPerDegree(lat);
  const [[startX, startY], [endX, endY]] = [start, end].map(([x, y]) => [
    (x - lng) * km.lng,
    (y - lat) * km.lat,
  ]);
  const [dx, dy] = [endX - startX, endY - startY];
  const squaredLength = dx ** 2 + dy ** 2 || 1;
  const ratio = -(startX * dx + startY * dy) / squaredLength;
  const nearest = Math.min(1, Math.max(0, ratio));
  return Math.hypot(startX + dx * nearest, startY + dy * nearest);
};

/** 울릉도나 백령도처럼 멀리 떨어진 곳을 빼려고 양 끝에서 제외하는 비율 */
const OUTLIER_RATIO = 0.05;

const mainRange = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const skipped = Math.floor(sorted.length * OUTLIER_RATIO);
  return [sorted[skipped], sorted[sorted.length - 1 - skipped]];
};

/** 위치 대부분이 들어가는 범위. 남서쪽과 북동쪽 모서리의 [위도, 경도] */
export const mainBounds = (points) => {
  const [south, north] = mainRange(points.map(({ lat }) => lat));
  const [west, east] = mainRange(points.map(({ lng }) => lng));
  return [
    [south, west],
    [north, east],
  ];
};

/** 웹 메르카토르 좌표. 전 세계를 0~1 로 나타낸다 */
export const mercatorX = (lng) => (lng + 180) / 360;
export const mercatorY = (lat) =>
  (1 - Math.asinh(Math.tan(toRadians(lat))) / Math.PI) / 2;

/** '약 300m', '약 1.2km', '약 15km' */
export const formatDistance = (km) => {
  if (km < 1) return `약 ${Math.max(100, Math.round(km * 10) * 100)}m`;
  if (km < 10) return `약 ${km.toFixed(1)}km`;
  return `약 ${Math.round(km)}km`;
};
