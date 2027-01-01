import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const CSS_URL = new URL('../../site/static/css/', import.meta.url);
const readCss = (name) => readFile(new URL(name, CSS_URL), 'utf8');
const tokens = await readCss('tokens.css');
const glassRules = await readCss('glass.css');

/** WCAG 2.1 의 최소 대비 */
const MIN_CONTRAST = { TEXT: 4.5, ICON: 3 };

/**
 * 반투명 바탕 바로 뒤로 이 색의 사진이 지나갈 때 가장 읽기 어렵다.
 * tokens.css 에는 밝은 화면의 값이 먼저, 어두운 화면의 값이 그다음에 있다.
 */
const THEMES = [
  { name: '밝은 화면', order: 0, photo: [0, 0, 0] },
  { name: '어두운 화면', order: 1, photo: [255, 255, 255] },
];

/** '#fbf7f0' 이나 'rgba(50, 47, 43, 0.7)' */
const parseColor = (text) => {
  if (text.startsWith('#')) {
    const channels = text.match(/[\da-f]{2}/g).map((hex) => parseInt(hex, 16));
    return { channels, alpha: 1 };
  }
  const numbers = text.match(/[\d.]+/g).map(Number);
  return { channels: numbers.slice(0, 3), alpha: numbers[3] };
};

const readToken = (name, { order }) => {
  const values = [...tokens.matchAll(new RegExp(`${name}: ([^;]+);`, 'g'))];
  return parseColor(values[order][1]);
};

/** glass.css 가 반투명 바탕 위에서 바꿔 쓰는 색 */
const readColorOnGlass = (name, theme) => {
  const [, token] = glassRules.match(new RegExp(`${name}: var\\((.+)\\);`));
  return readToken(token, theme);
};

const layOver = ({ channels, alpha }, behind) =>
  channels.map(
    (channel, index) => channel * alpha + behind[index] * (1 - alpha),
  );

/** WCAG 2.1 의 상대 휘도 */
const luminanceOf = (channels) => {
  const [red, green, blue] = channels.map((channel) => {
    const level = channel / 255;
    return level <= 0.04045 ? level / 12.92 : ((level + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

const contrastBetween = (text, background) => {
  const luminances = [text, background].map(luminanceOf);
  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
};

THEMES.forEach((theme) => {
  const glass = layOver(readToken('--glass-fill', theme), theme.photo);
  const chosen = layOver(readColorOnGlass('--color-accent-wash', theme), glass);

  const assertReadable = (name, background, minContrast) => {
    const contrast = contrastBetween(
      readColorOnGlass(name, theme).channels,
      background,
    );
    assert.ok(contrast >= minContrast, `${name} 의 대비 ${contrast}`);
  };

  test(`${theme.name}에서 반투명 바탕 뒤로 사진이 지나가도 글자와 아이콘이 읽힌다`, () => {
    assertReadable('--color-text', glass, MIN_CONTRAST.TEXT);
    assertReadable('--color-text-soft', glass, MIN_CONTRAST.TEXT);
    assertReadable('--color-text-faint', glass, MIN_CONTRAST.TEXT);
    assertReadable('--color-accent-text', glass, MIN_CONTRAST.ICON);
  });

  test(`${theme.name}에서 강조 바탕에 적은 글자가 읽힌다`, () => {
    assertReadable('--color-text', chosen, MIN_CONTRAST.TEXT);
    assertReadable('--color-accent-text', chosen, MIN_CONTRAST.TEXT);
  });

  test(`${theme.name}에서 반투명 바탕 위의 초점 테두리가 보인다`, () => {
    assertReadable('--color-focus', glass, MIN_CONTRAST.ICON);
    assertReadable('--color-focus', chosen, MIN_CONTRAST.ICON);
  });
});
