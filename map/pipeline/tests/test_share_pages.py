"""공고별 공유 페이지에 메신저가 읽을 정보가 맞게 들어가는지 확인한다."""

import json
from pathlib import Path

import pytest
from PIL import Image

from pipeline.share_pages import SharePages, describe

NOTICE = {
    "id": "900000000000001",
    "breed": "믹스견",
    "district": "경상북도 구미시",
    "foundDay": "20261210",
    "photos": [[720, 540]],
}


def export_page(output_dir: Path, **changes: object) -> str:
    """공고 하나로 공유 페이지를 만들고 그 내용을 돌려준다."""
    notice = NOTICE | changes
    build = {"dataPath": "day/1", "staticPath": "static-1"}
    (output_dir / "day/1").mkdir(parents=True)
    (output_dir / "photo").mkdir()
    (output_dir / "build.json").write_text(json.dumps(build))
    (output_dir / "day/1/core.json").write_text(json.dumps({"notices": [notice]}))
    if notice["photos"]:
        photo_path = output_dir / "photo" / f"{notice['id']}-1.webp"
        Image.new("RGB", (480, 720)).save(photo_path)
    SharePages("https://example.com/service").export(output_dir)
    page_path = output_dir / "notice" / f"{notice['id']}.html"
    return page_path.read_text(encoding="utf-8")


def test_preview_shows_the_animal_and_where_it_was_found(tmp_path):
    page = export_page(tmp_path)
    base_url = "https://example.com/service/notice/900000000000001"
    assert f'property="og:url" content="{base_url}.html"' in page
    assert f'property="og:image" content="{base_url}.jpg"' in page
    assert 'content="12월 10일 경상북도 구미시에서 발견 · 믹스견"' in page
    assert 'src="../static-1/notice/openInMap.js"' in page
    assert 'href="../#notice=900000000000001"' in page
    with Image.open(tmp_path / "notice/900000000000001.jpg") as image:
        assert (image.format, image.size) == ("JPEG", (600, 450))


@pytest.mark.parametrize("changes", [{"photos": []}, {"hasGraphicPhoto": True}])
def test_notice_without_a_visible_photo_uses_the_site_image(tmp_path, changes):
    page = export_page(tmp_path, **changes)
    assert 'content="https://example.com/service/og.png"' in page
    assert not list((tmp_path / "notice").glob("*.jpg"))


def test_text_from_shelters_is_escaped(tmp_path):
    page = export_page(tmp_path, breed='"><script>alert(1)</script>')
    assert "<script>alert" not in page


def test_unknown_breed_is_left_out():
    assert describe(NOTICE | {"breed": "기타"}) == "12월 10일 경상북도 구미시에서 발견"
