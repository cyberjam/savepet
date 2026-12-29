import { App } from './app.js';
import { reloadIfOld } from './data/codeVersion.js';
import {
  loadBaseData,
  loadBuildInfo,
  loadCoreRecords,
  loadMoreRecords,
  loadNearTiles,
  loadSearchArea,
} from './data/loader.js';
import { NoticeCatalog } from './domain/noticeCatalog.js';
import { isSamePosition } from './domain/place.js';
import { RegionIndex } from './domain/regionIndex.js';
import { SearchAreas } from './domain/searchAreas.js';
import { isWide } from './map/visibleArea.js';
import { Metrics } from './state/metrics.js';
import { fromShareHash } from './state/shareLink.js';
import { Store } from './state/store.js';
import { addToHomeScreenWithAddress } from './ui/homeScreen.js';

/**
 * 지도 데이터의 이용 조건이라 출처를 반드시 표시한다. OpenStreetMap 지침은 5초 동안 보여 준 뒤
 * 누르면 다시 볼 수 있게 접는 것을 허용한다. 자리가 충분한 넓은 화면에서는 접지 않는다.
 */
const MAP_CREDIT_MS = 5000;

/** 새로고침하는 동안 이전 화면이 잠깐 나타나지 않게 로딩 화면에서 멈춘다 */
const waitForReload = () => new Promise(() => {});

const loadNotices = async () => {
  const buildInfo = await loadBuildInfo();
  if (reloadIfOld(buildInfo)) await waitForReload();
  return { buildInfo, core: await loadCoreRecords(buildInfo) };
};

const loadAll = async () => {
  const [{ buildInfo, core }, labels, far, regions] = await Promise.all([
    loadNotices(),
    loadBaseData('labels.json'),
    loadBaseData('far.json'),
    loadBaseData('regions.json'),
  ]);
  return { buildInfo, core, labels, far, regions };
};

/** 저장된 실종 위치나 링크의 위치가 시·군·구면, 첫 화면부터 그 범위를 보여 줄 수 있게 함께 받는다 */
const loadFirstAreas = async (store) => {
  const searchAreas = new SearchAreas(loadSearchArea);
  const savedPlace = store.state.place;
  const linkedPlace = fromShareHash(window.location.hash)?.place;
  const isLinkedElsewhere =
    linkedPlace && !isSamePosition(savedPlace, linkedPlace);
  await Promise.all([
    searchAreas.load(savedPlace),
    isLinkedElsewhere && searchAreas.load(linkedPlace),
  ]);
  return searchAreas;
};

const createApp = ({ store, searchAreas, records }) => {
  const { buildInfo, core, labels, far, regions } = records;
  return new App({
    store,
    catalog: new NoticeCatalog({
      core,
      regionIndex: new RegionIndex(labels, regions.districts),
      searchAreas,
      loadMoreRecords: () => loadMoreRecords(buildInfo),
    }),
    buildInfo,
    metrics: new Metrics({
      siteCode: buildInfo.goatcounterCode,
      search: window.location.search,
    }),
    baseMap: { labels, far, regions, loadNear: loadNearTiles },
  });
};

const foldMapCreditLater = () => {
  if (isWide({ width: window.innerWidth, height: window.innerHeight })) return;
  setTimeout(() => {
    document.getElementById('map-credit').open = false;
  }, MAP_CREDIT_MS);
};

/** 자료를 받아 화면을 만들고 로딩 화면을 닫는다 */
export const startApp = async () => {
  const store = new Store();
  const [records, searchAreas] = await Promise.all([
    loadAll(),
    loadFirstAreas(store),
  ]);
  const app = createApp({ store, searchAreas, records });
  document.getElementById('loading').hidden = true;
  app.start();
  foldMapCreditLater();
  addToHomeScreenWithAddress();
  return app;
};
