from datetime import date

from app import rules

D = date(2026, 6, 15)


def deal(**kw):
    return {"stage": "new", "probability": 10, "close_date": None} | kw


def test_late():
    assert rules.is_late("proposal", date(2026, 6, 14), D)
    assert not rules.is_late("proposal", D, D)
    assert not rules.is_late("proposal", date(2026, 6, 16), D)
    assert not rules.is_late("new", None, D)
    for stage in rules.CLOSED_STAGES:
        assert not rules.is_late(stage, date(2020, 1, 1), D)


def test_usual_probabilities():
    assert rules.USUAL_PROBABILITY == {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}
    assert rules.STAGE_LABELS["negotiation"] == "Negotiation"


def test_stage_change_sets_probability():
    values, change = rules.apply_stage_change(deal(), {"stage": "proposal"})
    assert values["probability"] == 50
    assert change == ("new", "proposal")


def test_hand_set_probability_in_same_save():
    values, _ = rules.apply_stage_change(deal(), {"stage": "proposal", "probability": 60})
    assert values["probability"] == 60


def test_unchanged_probability_in_same_save_is_not_hand_set():
    values, _ = rules.apply_stage_change(deal(), {"stage": "proposal", "probability": 10})
    assert values["probability"] == 50


def test_hand_set_probability_without_stage_change_is_kept():
    values, change = rules.apply_stage_change(deal(), {"stage": "new", "probability": 33})
    assert values == {"stage": "new", "probability": 33}
    assert change is None
    assert rules.apply_stage_change(deal(), {"probability": 33}) == ({"probability": 33}, None)


def test_entering_closed_sets_close_date(fixed_today):
    for d in (date(2026, 1, 31), date(2026, 12, 31)):
        fixed_today(d)
        for stage in rules.CLOSED_STAGES:
            values, change = rules.apply_stage_change(deal(stage="negotiation", close_date=date(2026, 1, 1)), {"stage": stage})
            assert values["close_date"] == d
            assert values["probability"] == rules.USUAL_PROBABILITY[stage]
            assert change == ("negotiation", stage)


def test_hand_set_close_date_wins(fixed_today):
    fixed_today(D)
    values, _ = rules.apply_stage_change(deal(close_date=date(2026, 7, 1)), {"stage": "won", "close_date": date(2026, 6, 1)})
    assert values["close_date"] == date(2026, 6, 1)


def test_leaving_closed_keeps_close_date_and_resets_probability():
    values, change = rules.apply_stage_change(deal(stage="won", probability=100, close_date=date(2026, 5, 5)), {"stage": "proposal"})
    assert "close_date" not in values
    assert values["probability"] == 50
    assert change == ("won", "proposal")


def test_same_stage_no_change():
    assert rules.apply_stage_change(deal(), {"name": "x"})[1] is None
    assert rules.apply_stage_change(deal(), {"stage": "new"})[1] is None


def test_position_between():
    g = rules.GAP
    assert rules.position_between(None, None) == g
    assert rules.position_between(None, 5.0) == 5.0 - g
    assert rules.position_between(5.0, None) == 5.0 + g
    assert rules.position_between(2.0, 4.0) == 3.0
    assert rules.top_position(None) == g
    assert rules.top_position(g) == 0.0


def test_renumber_keeps_order():
    assert rules.renumber([7, 3, 9]) == {7: 1024.0, 3: 2048.0, 9: 3072.0}


def test_repeated_midpoints_trigger_renumber():
    renumbered = False
    top, last = 1024.0, 2048.0
    ids = [1, 2]  # card 1 on top, then each new card dropped just below card 1
    positions = {1: top, 2: last}
    for new_id in range(3, 63):
        new = rules.position_between(positions[1], positions[ids[1]])
        if rules.too_close(positions[1], new):
            positions = rules.renumber(ids)
            new = rules.position_between(positions[1], positions[ids[1]])
            assert not rules.too_close(positions[1], new)
            renumbered = True
        positions[new_id] = new
        ids.insert(1, new_id)
        if new_id == 62:
            break
    assert [positions[i] for i in ids] == sorted(positions[i] for i in ids)
    assert len(set(positions.values())) == len(ids)
    assert renumbered
