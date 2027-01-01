/** DOM 요소를 만드는 도구. 문자열은 항상 텍스트로 들어가므로 HTML 로 해석되지 않는다 */

const isRenderable = (child) =>
  child !== null && child !== undefined && child !== false;

export const setChildren = (node, ...children) => {
  node.replaceChildren(...children.filter(isRenderable));
  return node;
};

/** null, undefined, false 인 자식은 건너뛴다 */
export const element = (tag, className = '', ...children) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return setChildren(node, ...children);
};

export const button = (className, label, onClick) => {
  const node = element('button', className, label);
  node.type = 'button';
  node.addEventListener('click', onClick);
  return node;
};

/** 아이콘만 있는 버튼. 화면 낭독기로 읽을 이름(label)을 붙인다 */
export const iconButton = (label, iconNode, onClick) => {
  const node = button('icon-button', iconNode, onClick);
  node.setAttribute('aria-label', label);
  return node;
};

export const externalLink = (className, label, href) => {
  const node = element('a', className, label);
  node.href = href;
  node.target = '_blank';
  node.rel = 'noopener noreferrer';
  return node;
};

export const telLink = (className, label, tel) => {
  const node = element('a', className, label);
  node.href = `tel:${tel.replace(/[^\d+]/g, '')}`;
  return node;
};

/** 버튼이 아닌 요소도 버튼처럼 누르게 하는 키인지 */
export const isActivationKey = ({ key }) => key === 'Enter' || key === ' ';

/** 이미 끝난 CSS 애니메이션을 처음부터 다시 실행한다 */
export const restartAnimation = (node, className) => {
  node.classList.remove(className);
  node.getBoundingClientRect(); // 스타일을 다시 계산하게 해야 애니메이션이 새로 시작된다
  node.classList.add(className);
};

/**
 * 입력칸에 이 글자를 적었을 때의 폭(px). 입력칸이 글자보다 넓으면 알 수 없어 잠시 접어서 잰다.
 * scrollWidth 에 안쪽 여백을 넣는 브라우저(사파리)가 있어 여백도 없애고 잰다
 */
export const measureTextWidth = (input, text) => {
  const { value } = input;
  Object.assign(input, { value: text });
  Object.assign(input.style, { flex: '0 0 0', padding: '0' });
  const width = input.scrollWidth;
  Object.assign(input.style, { flex: '', padding: '' });
  Object.assign(input, { value });
  return width;
};

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
export const prefersReducedMotion = () => reducedMotion.matches;

/** 클립보드 권한이 없는 브라우저에서 쓰는 예전 방식 */
const copyWithSelection = (text) => {
  const focused = document.activeElement;
  const field = element('textarea', 'copy-field');
  field.value = text;
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    focused?.focus({ preventScroll: true });
  }
};

/** 텍스트를 복사하고 성공 여부를 돌려준다 */
export const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return copyWithSelection(text);
  }
};
