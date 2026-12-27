"""공고마다 공유용 페이지를 만든다. 메신저의 링크 미리보기에 그 동물의 사진과 발견 장소가 나온다.

지도의 주소에서 # 뒤는 서버로 전송되지 않아 메신저가 어느 공고인지 알 수 없다.
사람이 열면 static/notice/openInMap.js 가 지도에서 그 공고를 연다.
"""

from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime
from functools import partial
from html import escape
from pathlib import Path
from string import Template

from PIL import Image, ImageOps

from .photos import PIN_CENTER, photo_paths
from .public_api import KST
from .site_builder import BUILD_FILE, CORE_FILE, read_json

SHARE_FOLDER = "notice"
TEMPLATE_PATH = Path(__file__).with_name("share_page.html")

TITLE = "이 아이의 가족을 찾아요"
UNKNOWN_BREED = "기타"
DAY_FORMAT = "%Y%m%d"

# 카카오톡이 자르지 않고 보여 주는 4:3 비율. PC 카카오톡은 WebP 를 표시하지 못해 JPEG 로 만든다
IMAGE_SIZE = (600, 450)
IMAGE_QUALITY = 70
DEFAULT_IMAGE = "og.png"
DEFAULT_IMAGE_SIZE = (1200, 630)


@dataclass(frozen=True)
class SharePages:
    """공고별 공유 페이지와 미리보기 사진. 사진을 내보낸 뒤에 실행한다."""

    site_url: str

    def export(self, output_dir: Path) -> None:
        """출력 폴더의 공고 자료와 사진으로 notice/ 를 만든다."""
        build = read_json(output_dir / BUILD_FILE)
        core = read_json(output_dir / build["dataPath"] / CORE_FILE)
        (output_dir / SHARE_FOLDER).mkdir()
        write_page = partial(self._write_page, output_dir, build["staticPath"])
        with ThreadPoolExecutor() as executor:
            # 결과를 모두 꺼내야 작업 중에 난 오류가 드러난다
            list(executor.map(write_page, core["notices"]))

    def _write_page(self, output_dir: Path, static_path: str, notice: dict) -> None:
        base_url = f"{self.site_url.rstrip('/')}/"
        page_path = f"{SHARE_FOLDER}/{notice['id']}.html"
        image_path, (width, height) = write_image(output_dir, notice)
        values = {
            "title": TITLE,
            "description": describe(notice),
            "notice_id": notice["id"],
            "page_url": base_url + page_path,
            "image_url": base_url + image_path,
            "image_width": width,
            "image_height": height,
            "static_path": static_path,
        }
        escaped = {name: escape(str(value)) for name, value in values.items()}
        template = Template(TEMPLATE_PATH.read_text(encoding="utf-8"))
        page = template.substitute(escaped)
        (output_dir / page_path).write_text(page, encoding="utf-8")


def write_image(output_dir: Path, notice: dict) -> tuple[str, tuple[int, int]]:
    """미리보기 사진의 경로와 크기. 사진이 없거나 가린 공고는 사이트의 대표 그림을 쓴다."""
    paths = photo_paths(notice["id"], len(notice["photos"]))
    if not paths or notice.get("hasGraphicPhoto"):
        return DEFAULT_IMAGE, DEFAULT_IMAGE_SIZE
    _, first_card, *_ = paths
    image_path = f"{SHARE_FOLDER}/{notice['id']}.jpg"
    with Image.open(output_dir / first_card) as photo:
        image = ImageOps.fit(photo.convert("RGB"), IMAGE_SIZE, centering=PIN_CENTER)
    image.save(output_dir / image_path, quality=IMAGE_QUALITY)
    return image_path, IMAGE_SIZE


def describe(notice: dict) -> str:
    """'12월 10일 경상북도 구미시에서 발견 · 믹스견'.

    메신저는 미리보기를 오래 보관하므로, 나중에 달라질 수 있는 보호 상태는 적지 않는다.
    """
    found_day = datetime.strptime(notice["foundDay"], DAY_FORMAT).replace(tzinfo=KST)
    found = f"{found_day.month}월 {found_day.day}일 {notice['district']}에서 발견"
    return found if notice["breed"] == UNKNOWN_BREED else f"{found} · {notice['breed']}"
