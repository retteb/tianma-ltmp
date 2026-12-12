import pytest

from tianma_pipeline.species_elevations import build_species_elevations

from tianma_pipeline.models import Plot


def test_builds_only_real_records_and_preserves_single_record_species():
    plots = [
        Plot("TTZ-1", 1586.55, "T1", (1587,)),
        Plot("TTZ-10", 630.22, "T10", (647,)),
    ]

    result = build_species_elevations(
        community=[{"plot_id": "TTZ-1", "species": [{"name": "Pinus taiwanensis"}]}],
        plots=plots,
        bryophytes={
            "elevations": [{"plot_id": "TTZ-10", "elevation": 630.22}],
            "species": [{"name": "测试苔", "latin_name": "Testia example Author", "presence": [1]}],
        },
        taxa=[{"id": "sp-001", "name": "东北刺猬", "latin_name": "Erinaceus amurensis", "group": "兽类", "identified": True, "recorded_elevations_m": [1587]}],
        plant_catalogs={"woody": [{"name": "台湾松", "latin_name": "Pinus taiwanensis Hayata"}]},
    )

    assert result["groups"]["woody"]["species"][0]["name"] == "台湾松"
    assert result["groups"]["woody"]["species"][0]["records"] == [{"plot_id": "TTZ-1", "elevation": 1586.55}]
    assert result["groups"]["bryophytes"]["species"][0]["records"] == [{"plot_id": "TTZ-10", "elevation": 630.22}]
    assert result["groups"]["bryophytes"]["period"] == "2021年苔藓专项调查结果"
    assert result["groups"]["mammals"]["species"][0]["id"] == "mammals:sp-001"
    assert result["groups"]["birds"]["species"] == []


def _plots():
    return [
        Plot("TTZ-1", 1586.55, "T1", (1587,)),
        Plot("TTZ-10", 630.22, "T10", (647,)),
    ]


def test_merges_observations_and_sorts_records_by_standard_elevation():
    result = build_species_elevations(
        community=[
            {"plot_id": "TTZ-1", "species": [{"name": "Pinus taiwanensis"}]},
            {"plot_id": "TTZ-10", "species": [{"name": "Pinus taiwanensis Hayata"}]},
        ],
        plots=_plots(),
        bryophytes={
            "elevations": [{"plot_id": "TTZ-1"}, {"plot_id": "TTZ-10"}],
            "species": [{"name": "测试苔", "latin_name": "Testia example Author", "presence": [1, 1]}],
        },
        taxa=[{"id": "sp-001", "name": "东北刺猬", "latin_name": "Erinaceus amurensis", "group": "兽类", "identified": True, "recorded_elevations_m": [1587, 630]}],
        plant_catalogs={"woody": []},
    )

    expected = [{"plot_id": "TTZ-10", "elevation": 630.22}, {"plot_id": "TTZ-1", "elevation": 1586.55}]
    assert result["groups"]["woody"]["species"] == [{
        "id": "woody:Pinus taiwanensis", "name": "Pinus taiwanensis",
        "latin_name": "Pinus taiwanensis", "records": expected,
    }]
    assert result["groups"]["bryophytes"]["species"][0]["records"] == expected
    assert result["groups"]["mammals"]["species"][0]["records"] == expected
    assert set(result["groups"]) == {"woody", "bryophytes", "birds", "mammals"}


def test_rejects_unknown_plot_ids():
    with pytest.raises(ValueError, match="Unknown plot"):
        build_species_elevations(
            [{"plot_id": "BAD", "species": [{"name": "Pinus taiwanensis"}]}],
            _plots(), {"elevations": [], "species": []}, [], {"woody": []},
        )

    with pytest.raises(ValueError, match="Unknown plot"):
        build_species_elevations(
            [], _plots(),
            {"elevations": [{"plot_id": "BAD"}], "species": [{"name": "测试苔", "latin_name": "Testia example", "presence": [1]}]},
            [], {"woody": []},
        )


def test_rejects_duplicate_plot_records_for_one_species():
    with pytest.raises(ValueError, match="Duplicate record"):
        build_species_elevations(
            [{"plot_id": "TTZ-1", "species": [{"name": "Pinus taiwanensis"}, {"name": "Pinus taiwanensis Hayata"}]}],
            _plots(), {"elevations": [], "species": []}, [], {"woody": []},
        )

    with pytest.raises(ValueError, match="Duplicate record"):
        build_species_elevations(
            [], _plots(),
            {"elevations": [{"plot_id": "TTZ-1"}, {"plot_id": "TTZ-1"}], "species": [{"name": "测试苔", "latin_name": "Testia example", "presence": [1, 1]}]},
            [], {"woody": []},
        )


def test_rejects_identified_animal_without_matching_plot_elevation():
    with pytest.raises(ValueError) as error:
        build_species_elevations(
            community=[],
            plots=_plots(),
            bryophytes={"elevations": [], "species": []},
            taxa=[{
                "id": "sp-002", "name": "无匹配样地", "latin_name": "Testia animal",
                "group": "鸟类", "identified": True, "recorded_elevations_m": [1],
            }],
            plant_catalogs={"woody": []},
        )

    assert "无匹配样地" in str(error.value)
    assert "1 m" in str(error.value)


def test_rejects_animal_with_partially_unmatched_recorded_elevations():
    with pytest.raises(ValueError) as error:
        build_species_elevations(
            [], _plots(), {"elevations": [], "species": []},
            [{
                "id": "sp-001", "name": "东北刺猬", "latin_name": "Erinaceus amurensis",
                "group": "兽类", "identified": True, "recorded_elevations_m": [1587, 1],
            }],
            {"woody": []},
        )

    assert "东北刺猬" in str(error.value)
    assert "1 m" in str(error.value)


def test_rejects_duplicate_species_ids_within_a_group():
    with pytest.raises(ValueError, match="Duplicate species id"):
        build_species_elevations(
            [], _plots(),
            {
                "elevations": [{"plot_id": "TTZ-1"}],
                "species": [
                    {"name": "同名苔一", "latin_name": "Testia example Author", "presence": [1]},
                    {"name": "同名苔二", "latin_name": "Testia example Other", "presence": [1]},
                ],
            },
            [], {"woody": []},
        )


def test_rejects_conflicting_rounded_plot_elevations():
    plots = [
        Plot("TTZ-1", 1000.2, "T1", (1000,)),
        Plot("TTZ-2", 1000.4, "T2", (1000,)),
    ]

    with pytest.raises(ValueError, match="Rounded plot elevation conflict.*1000.*TTZ-1.*TTZ-2"):
        build_species_elevations(
            [], plots, {"elevations": [], "species": []}, [], {"woody": []},
        )


@pytest.mark.parametrize("presence", [[1], [1, 0, 1]], ids=["short", "long"])
def test_rejects_bryophyte_presence_length_mismatch(presence):
    with pytest.raises(ValueError, match="Bryophyte presence length.*elevations length"):
        build_species_elevations(
            [], _plots(),
            {
                "elevations": [{"plot_id": "TTZ-1"}, {"plot_id": "TTZ-10"}],
                "species": [{"name": "测试苔", "latin_name": "Testia example", "presence": presence}],
            },
            [], {"woody": []},
        )


def test_rejects_duplicate_animal_elevations_for_one_species():
    with pytest.raises(ValueError, match="Duplicate record.*mammals:sp-001"):
        build_species_elevations(
            [], _plots(), {"elevations": [], "species": []},
            [{
                "id": "sp-001", "name": "东北刺猬", "latin_name": "Erinaceus amurensis",
                "group": "兽类", "identified": True, "recorded_elevations_m": [1587, 1587],
            }],
            {"woody": []},
        )
