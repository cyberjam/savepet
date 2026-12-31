"""보여도 되는 핀 사진만 그대로 나가고, 보관 중인 원본은 바뀌지 않는지 확인한다."""

import json
import os
from pathlib import Path

import pytest
from PIL import Image

from pipeline.covered_photos import CoveredPhotos

COVERED_ID = "900000000000001"
VISIBLE_ID = "900000000000002"
MISSING_ID = "900000000000003"
# 목록에서 빠졌지만 사진은 아직 보관 중인 공고
REMOVED_ID = "900000000000004"
NOTICES = [
    {"id": COVERED_ID, "photos": [[720, 540]], "hasGraphicPhoto": True},
    {"id": VISIBLE_ID, "photos": [[720, 540]]},
    {"id": MISSING_ID, "photos": [], "hasGraphicPhoto": True},
]


def draw_stripes() -> Image.Image:
    """흐려지면 밝기 차이가 줄어드는 줄무늬."""
    stripes = Image.new("L", (96, 96))
    stripes.putdata([255 * (x // 4 % 2) for _ in range(96) for x in range(96)])
    return stripes.convert("RGB")


def contrast(path: Path) -> int:
    """사진 가운데에서 가장 밝은 곳과 어두운 곳의 차이."""
    with Image.open(path) as photo:
        darkest, brightest = photo.convert("L").crop((24, 24, 72, 72)).getextrema()
    return brightest - darkest


@pytest.fixture(name="output_dir")
def create_output(tmp_path: Path) -> Path:
    """사진 보관소와 하드링크로 이어진 출력 폴더."""
    cache_dir, output_dir = tmp_path / "cache", tmp_path / "dist"
    for folder in (cache_dir, output_dir / "face", output_dir / "day/1"):
        folder.mkdir(parents=True)
    for notice_id in (COVERED_ID, VISIBLE_ID, REMOVED_ID):
        draw_stripes().save(cache_dir / f"{notice_id}.webp", lossless=True)
        os.link(cache_dir / f"{notice_id}.webp", output_dir / f"face/{notice_id}.webp")
    (output_dir / "build.json").write_text(json.dumps({"dataPath": "day/1"}))
    (output_dir / "day/1/core.json").write_text(json.dumps({"notices": NOTICES}))
    CoveredPhotos().export(output_dir)
    return output_dir


def test_covered_photo_is_blurred(output_dir):
    assert contrast(output_dir / f"face/{COVERED_ID}.webp") < 20


def test_visible_photo_is_not_changed(output_dir):
    assert contrast(output_dir / f"face/{VISIBLE_ID}.webp") == 255


def test_photo_of_a_removed_notice_is_blurred(output_dir):
    assert contrast(output_dir / f"face/{REMOVED_ID}.webp") < 20


def test_cached_photo_is_not_changed(output_dir):
    assert contrast(output_dir.parent / f"cache/{COVERED_ID}.webp") == 255
