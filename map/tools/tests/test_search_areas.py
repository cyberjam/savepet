"""검색 범위를 만드는 과정을 정사각형 모양의 가상 지역으로 확인한다.

무거운 패키지는 tools/requirements.txt 에만 있으므로 설치하지 않은 곳에서는 건너뛴다.
"""

import json
from pathlib import Path

import pytest

gpd = pytest.importorskip("geopandas")
pytest.importorskip("duckdb")

import shapely

from pipeline.geocoding.reference import REFERENCE_DIRECTORY
from tools.place_names.regions import KOREA_CRS
from tools.search_areas import (
    build,
    list_search_names,
    merge_towns,
    read_towns,
    to_record,
    widen,
)

KM = 1000
# 국내 좌표계의 원점 근처
WEST, SOUTH = 1_000_000, 2_000_000


def make_square(west_km: float, side_km: float = 10) -> shapely.Geometry:
    west = WEST + west_km * KM
    return shapely.box(west, SOUTH, west + side_km * KM, SOUTH + side_km * KM)


@pytest.mark.parametrize(
    ("district", "names"),
    [
        ("강원 홍천군", ["강원 홍천군"]),
        ("서울 서초구", ["서울 서초구", "서울"]),
        ("경기 수원시 장안구", ["경기 수원시 장안구", "경기 수원시"]),
        ("전남광주 북구", ["전남광주 북구", "전남광주 광주"]),
    ],
)
def test_lists_every_name_that_covers_a_district(
    district: str, names: list[str]
) -> None:
    assert list(list_search_names(district)) == names


def test_merges_neighboring_towns_into_one_area() -> None:
    towns = gpd.GeoDataFrame(
        {"district": ["서울 서초구", "서울 서초구", "서울 강남구"]},
        geometry=[make_square(0), make_square(10), make_square(20)],
        crs=KOREA_CRS,
    )
    areas = merge_towns(towns)
    assert {name: area.area / KM**2 for name, area in areas.items()} == {
        "서울 서초구": 200,
        "서울": 300,
        "서울 강남구": 100,
    }


def test_widens_from_the_border_and_fills_holes() -> None:
    ring = make_square(0, 30).difference(make_square(5, 20))
    widened = widen(ring, 3 * KM)
    west, _, east, _ = widened.bounds
    assert (east - west) / KM == pytest.approx(36, abs=0.1)
    assert not shapely.get_rings(widened)[1:].size


def test_record_has_the_border_and_an_outline_for_each_radius() -> None:
    record = to_record(shapely.MultiPolygon([make_square(0, 1), make_square(9, 1)]))
    assert len(record["border"]) == 2
    counts = {radius: len(rings) for radius, rings in record["outlines"].items()}
    assert counts == {3: 2, 5: 1, 10: 1, 30: 1}


def test_reads_the_borders_in_the_repository() -> None:
    towns = read_towns(REFERENCE_DIRECTORY)
    assert towns.geometry.is_valid.all()
    seocho = towns[towns["district"] == "서울 서초구"].union_all()
    # 서초구의 면적은 약 47㎢ 다
    assert seocho.area / KM**2 == pytest.approx(47, abs=1)


def test_build_replaces_the_files_of_removed_districts(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    towns = gpd.GeoDataFrame(
        {"district": ["강원 홍천군"]}, geometry=[make_square(0)], crs=KOREA_CRS
    )
    monkeypatch.setattr("tools.search_areas.read_towns", lambda _: towns)
    (tmp_path / "강원 옛군.json").write_text("{}")
    build(tmp_path, tmp_path)
    [path] = tmp_path.iterdir()
    assert path.name == "강원 홍천군.json"
    assert set(json.loads(path.read_text("utf-8"))) == {"border", "outlines"}
