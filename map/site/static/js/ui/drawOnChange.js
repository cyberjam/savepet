/**
 * 내용이 바뀔 때만 그리는 함수를 만든다.
 * 요소를 새로 만들면 마우스로 누르던 클릭과 옆으로 넘긴 위치가 사라진다.
 * @param {(content) => void} draw
 */
export const drawOnChange = (draw) => {
  let drawnKey;
  return (content) => {
    const key = JSON.stringify(content);
    if (key === drawnKey) return;
    draw(content);
    drawnKey = key;
  };
};
