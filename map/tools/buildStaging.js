/**
 * 배포 전에 확인할 스테이징 사이트를 만든다. 화면은 이 브랜치의 것을, 공고는 실제 사이트의 것을 쓴다.
 * 사진과 공유 페이지는 받지 않고 실제 사이트로 연결한다. 공유 페이지가 찾는 'static-버전/'은 이 브랜치의
 * static/ 으로 연결한다(저장소 맨 위의 vercel.json).
 *
 * 실행: node map/tools/buildStaging.js
 */
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const LIVE_SITE = 'https://cyberjam.github.io/savepet/';
const SITE_DIR = new URL('../site/', import.meta.url);
const OUTPUT_DIR = new URL('../dist/', import.meta.url);
const RECORD_FILES = ['core.json', 'more.json'];

const download = async (path) => {
  const response = await fetch(new URL(path, LIVE_SITE));
  if (!response.ok) throw new Error(`${path} 응답 ${response.status}`);
  return response.text();
};

const save = async (path, text) => {
  const file = new URL(path, OUTPUT_DIR);
  await mkdir(new URL('.', file), { recursive: true });
  await writeFile(file, text);
};

const copyRecords = async (dataPath) => {
  const paths = RECORD_FILES.map((name) => `${dataPath}/${name}`);
  await Promise.all(
    paths.map(async (path) => save(path, await download(path))),
  );
};

const buildStaging = async () => {
  const liveBuild = JSON.parse(await download('build.json'));
  await rm(OUTPUT_DIR, { recursive: true, force: true });
  await cp(fileURLToPath(SITE_DIR), fileURLToPath(OUTPUT_DIR), {
    recursive: true,
  });
  await copyRecords(liveBuild.dataPath);
  // 스테이징 방문은 집계하지 않는다
  const build = { ...liveBuild, staticPath: 'static', goatcounterCode: '' };
  await save('build.json', JSON.stringify(build));
};

await buildStaging();
