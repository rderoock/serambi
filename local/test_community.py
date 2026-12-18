"""python3 -m pytest local/test_community.py -q"""
import base64, json
import pytest
from community import Community


@pytest.fixture
def c(tmp_path):
    rules = {
        "people": {"S1": {"name": "Steward", "roles": ["steward"]}, "P1": {"name": "Ruth", "roles": ["speaker"]},
                   "L1": {"name": "Learner", "roles": ["member"]}, "F1": {"name": "Cousin", "roles": ["member", "family:Smith"]},
                   "V1": {"name": "Visitor", "roles": ["visitor"]}},
        "access": {"public": ["*"], "community": ["member", "speaker", "steward"], "family:Smith": ["family:Smith"], "restricted": ["steward"]},
        "push": ["member", "speaker", "steward"],
    }
    f = tmp_path / "people.json"; f.write_text(json.dumps(rules))
    return Community(str(tmp_path / "data"), str(f))


def item(i, access, **kw):
    return {"lang": "was", "id": i, "kind": "scene", "access": access, "updated": "2027-01-01T00:00:00",
            "data": {"title": i}, "audio": {f"a-{i}": {"mime": "audio/webm", "b64": base64.b64encode(b"x").decode()}}, **kw}


def ids(c, code, month=6):
    return sorted(x["id"] for x in c.pull(c.who(code), "was", month)["items"])


def test_access_levels_and_unknown_is_closed(c):
    c.push(c.who("P1"), {"items": [item("pub", "public"), item("com", "community"), item("fam", "family:Smith"),
                                   item("res", "restricted"), item("odd", "not-a-level")]})
    assert ids(c, "V1") == ["pub"]
    assert ids(c, "L1") == ["com", "pub"]
    assert ids(c, "F1") == ["com", "fam", "pub"]
    assert ids(c, "S1") == ["com", "fam", "odd", "pub", "res"]


def test_season_wraps_the_year(c):
    c.push(c.who("P1"), {"items": [item("winter", "community", season={"from": 11, "to": 2})]})
    assert ids(c, "L1", month=12) == ["winter"] and ids(c, "L1", month=1) == ["winter"]
    assert ids(c, "L1", month=6) == []
    assert ids(c, "S1", month=6) == ["winter"]


def test_audio_only_through_visible_items(c):
    c.push(c.who("P1"), {"items": [item("res", "restricted")]})
    assert c.audio(c.who("L1"), "was", "a-res") is None
    assert c.audio(c.who("S1"), "was", "a-res")[0] == b"x"


def test_withdraw_deletes_and_only_owner_or_steward(c):
    c.push(c.who("P1"), {"items": [item("com", "community")]})
    with pytest.raises(PermissionError):
        c.withdraw(c.who("L1"), "was", "com")
    assert c.withdraw(c.who("P1"), "was", "com")
    assert ids(c, "S1") == [] and c.audio(c.who("S1"), "was", "a-com") is None
    log = open(c.dir + "/log.jsonl").read()
    assert "withdraw" in log and "a-com" not in log


def test_visitors_cannot_share_and_others_cannot_overwrite(c):
    with pytest.raises(PermissionError):
        c.push(c.who("V1"), {"items": [item("x", "public")]})
    c.push(c.who("P1"), {"items": [item("mine", "community")]})
    newer = item("mine", "public", updated="2028-01-01T00:00:00")
    assert c.push(c.who("L1"), {"items": [newer]})["saved"] == 0
    assert c.push(c.who("P1"), {"items": [newer]})["saved"] == 1


def test_bad_ids_rejected(c):
    with pytest.raises(ValueError):
        c.push(c.who("P1"), {"items": [item("../../etc", "public")]})
