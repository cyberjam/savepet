"""시·군·구로 검색할 때의 검색 범위를 다시 만든다. 행정구역이 개편되면 실행한다.

실행: cd map && python -m tools.search_areas

시·군·구만 알면 그 안의 어디서 실종됐는지 모른다. 어디였든 그곳에서 반경 안에 있는
공고를 빠뜨리지 않게, 경계를 반경만큼 바깥으로 넓힌 영역을 검색 범위로 쓴다.
ref/ 의 경계로 만들므로 tools.geocoding_reference 다음에 실행한다.
"""

import argparse
import json
from collections.abc import Iterator
from pathlib import Path

import geopandas as gpd
import numpy as np
import pandas as pd
import pyarrow.parquet as pq
import shapely

from pipeline.geocoding.points import COORDINATE_SCALE
from pipeline.geocoding.reference import REFERENCE_DIRECTORY, TOWNS_PER_DISTRICT
from pipeline.site_builder import write_json
from tools.command_line import BASE_DIRECTORY
from tools.place_names.regions import (
    FORMER_CITIES,
    KOREA_CRS,
    METERS_PER_KM,
    SEARCHABLE_PROVINCES,
    separate_ward,
    shorten_province,
)

# site/static/js/config.js 의 RADIUS_STEPS_KM 과 같다
RADIUS_STEPS_KM = (3, 5, 10, 30)
# 넓힌 영역의 윤곽은 반경의 1%까지 단순하게 줄인다. 지도에 맞춘 크기에서 2px 안쪽의 차이다
OUTLINE_TOLERANCE = 0.01
BORDER_TOLERANCE_M = 100
# 소수 4자리는 약 10m
COORDINATE_DIGITS = 4
WGS84 = "EPSG:4326"

type Rings = list[list[list[float]]]


def main() -> None:
    """명령줄 인수를 읽고 areas/ 의 파일을 쓴다."""
    parser = argparse.ArgumentParser(description="시·군·구의 검색 범위를 다시 만든다")
    parser.add_argument(
        "--output", type=Path, default=BASE_DIRECTORY, help="결과를 쓸 폴더"
    )
    build(REFERENCE_DIRECTORY, parser.parse_args().output / "areas")


def build(reference: Path, output: Path) -> None:
    """지명마다 '서울 서초구.json' 처럼 파일 하나를 쓴다. 없어진 지명의 파일은 지운다."""
    output.mkdir(exist_ok=True)
    for path in output.glob("*.json"):
        path.unlink()
    areas = merge_towns(read_towns(reference))
    for name, area in areas.items():
        write_json(output / f"{name}.json", to_record(area))
    print(f"검색 범위 {len(areas)}곳")


def read_towns(reference: Path) -> gpd.GeoDataFrame:
    """읍·면·동의 경계와 소속 시·군·구(district)의 이름. 거리를 잴 수 있는 좌표계로 바꾼다."""
    source = json.loads((reference / "districts.json").read_text("utf-8"))
    names = {
        code: f"{shorten_province(province)} {separate_ward(name)}"
        for code, name, province, *_ in source["districts"]
    }
    towns = pq.read_table(reference / "towns.parquet").to_pylist()
    districts = [names[town["code"] // TOWNS_PER_DISTRICT] for town in towns]
    shapes = [to_shape(town) for town in towns]
    return gpd.GeoDataFrame({"district": districts}, geometry=shapes, crs=WGS84).to_crs(
        KOREA_CRS
    )


def to_shape(town: dict) -> shapely.Geometry:
    """경계선은 중심에서 떨어진 거리로 저장돼 있다. 섬이 있으면 고리가 여러 개다."""
    offsets = np.column_stack([town["border_x"], town["border_y"]])
    points = (offsets + [town["x"], town["y"]]) / COORDINATE_SCALE
    ring_ends = np.cumsum(town["ring_sizes"])[:-1]
    rings = [shapely.Polygon(ring) for ring in np.split(points, ring_ends)]
    return shapely.union_all(shapely.make_valid(rings))


def merge_towns(towns: gpd.GeoDataFrame) -> dict[str, shapely.Geometry]:
    """검색할 수 있는 지명마다 읍·면·동을 합친 모양."""
    pairs = pd.DataFrame(
        [
            (name, row)
            for row, district in enumerate(towns["district"])
            for name in list_search_names(district)
        ],
        columns=["name", "row"],
    )
    return {
        name: shapely.union_all(towns.geometry.to_numpy()[rows])
        for name, rows in pairs.groupby("name", sort=False)["row"]
    }


def list_search_names(district: str) -> Iterator[str]:
    """그 시·군·구가 들어가는 지명. places.json 의 시·군·구 유형과 같아야 한다.

    '경기 수원시 장안구' → '경기 수원시 장안구', '경기 수원시'
    """
    yield district
    province, city, *wards = district.split()
    if province in SEARCHABLE_PROVINCES:
        yield province
    elif wards:
        yield f"{province} {city}"
    for former_city, districts in FORMER_CITIES.items():
        if district in districts:
            yield former_city


def to_record(area: shapely.Geometry) -> dict[str, Rings | dict[int, Rings]]:
    """시·군·구의 경계(border)와, 경계에서 반경(km)만큼 넓힌 영역의 윤곽(outlines)."""
    return {
        "border": to_rings(area.simplify(BORDER_TOLERANCE_M)),
        "outlines": {
            radius_km: to_rings(widen(area, radius_km * METERS_PER_KM))
            for radius_km in RADIUS_STEPS_KM
        },
    }


def widen(area: shapely.Geometry, meters: float) -> shapely.Geometry:
    """바깥으로 넓히고, 안에 남은 틈을 메운다."""
    widened = area.buffer(meters).simplify(meters * OUTLINE_TOLERANCE)
    return shapely.union_all(
        [shapely.Polygon(part.exterior) for part in shapely.get_parts(widened)]
    )


def to_rings(area: shapely.Geometry) -> Rings:
    """[경도, 위도]를 이은 고리의 목록. 끝점은 첫 점과 같으므로 뺀다."""
    [degrees] = gpd.GeoSeries([area], crs=KOREA_CRS).to_crs(WGS84)
    return [
        np.round(shapely.get_coordinates(ring)[:-1], COORDINATE_DIGITS).tolist()
        for part in shapely.get_parts(degrees)
        for ring in shapely.get_rings(part)
    ]


if __name__ == "__main__":
    main()
