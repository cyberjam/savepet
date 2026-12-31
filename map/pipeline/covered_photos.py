"""가림 처리한 공고의 핀 사진을 흐리게 바꾼다. 상처는 알아볼 수 없고 털색과 모습은 보인다."""

from pathlib import Path

from PIL import Image, ImageFilter

from .photos import PIN_FOLDER
from .site_builder import BUILD_FILE, CORE_FILE, read_json

# 심한 사진 31장에서 상처를 알아볼 수 없던 가장 약한 정도. 더 흐리면 무늬가 보이지 않는다
BLUR = ImageFilter.GaussianBlur(3)
# 흐린 사진은 품질을 낮춰도 용량이 거의 줄지 않고, 카드에 크게 깔면 네모난 자국이 보인다
QUALITY = 90


class CoveredPhotos:
    """가림 처리한 공고의 핀 사진. 사진을 내보낸 뒤에 실행한다."""

    def export(self, output_dir: Path) -> None:
        """출력 폴더의 공고 자료를 읽어 face/ 의 사진을 바꾼다. photo/ 는 그대로 둔다.

        목록에서 빠진 공고의 사진도 이틀 동안 함께 나간다. 가림 처리했던 공고인지
        자료만으로는 알 수 없으므로, 목록에서 보여도 되는 것으로 확인한 사진만 그대로 둔다.
        """
        build = read_json(output_dir / BUILD_FILE)
        core = read_json(output_dir / build["dataPath"] / CORE_FILE)
        visible_ids = {
            notice["id"]
            for notice in core["notices"]
            if not notice.get("hasGraphicPhoto")
        }
        # 사진을 바꾸면 폴더의 내용도 바뀌므로 목록을 먼저 만든다
        for path in list((output_dir / PIN_FOLDER).iterdir()):
            if path.stem not in visible_ids:
                blur_photo(path)


def blur_photo(path: Path) -> None:
    """사진 파일을 흐린 사진으로 바꾼다."""
    with Image.open(path) as photo:
        blurred = photo.convert("RGB").filter(BLUR)
    # 사진 보관소의 파일과 하드링크로 이어져 있어, 그대로 덮어쓰면 보관 중인 사진까지 흐려진다
    path.unlink()
    blurred.save(path, quality=QUALITY)
