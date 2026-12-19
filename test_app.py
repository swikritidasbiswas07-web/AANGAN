import tempfile, os

tmp = tempfile.TemporaryDirectory()
os.environ["DB"] = tmp.name + "/test.db"
import main as m
from fastapi.testclient import TestClient
import pytest

client = TestClient(m.app)


def call(action, d={}, role="family", code=200):
    r = client.post("/api/" + action, json=d, headers={"Authorization": tokens[role]})
    assert r.status_code == code, r.text
    return r.json()


def state(role="family"):
    return client.get("/api/state", headers={"Authorization": tokens[role]}).json()


tokens = {
    r: client.post("/api/login", json=dict(login=r, password="aangan")).json()
    for r in ["family", "admin", "kitchen", "kitchen2", "recipient"]
}


def order(kind="Standard"):
    d = dict(
        recipe=1,
        recipient=1,
        slot=m.slots[1],
        day=str(m.today()),
        kind=kind,
        rotation=[1, 2],
        message={"text": "Love, Ma"},
        consent=True,
    )
    q = call("match", d)
    return call("order", dict(d, total=q["total"], kitchen=1))


def test_accounts():
    assert (
        client.post(
            "/api/login", json={"login": "family", "password": "no"}
        ).status_code
        == 401
    )
    assert client.get("/api/state").status_code != 200
    assert not state("kitchen")["recipes"]
    call("delete", dict(id=1), "recipient", 403)
    call("delete", dict(id=13), "family", 403)


def test_vault():
    r = state()["recipes"][0]
    r.pop("id")
    i = call("recipe", r)
    assert state()["recipes"][-1]["special"] == r["special"]
    call("recipe", dict(r, id=i, name="Updated"))
    assert state()["recipes"][-1]["name"] == "Updated"
    call("delete", dict(id=i))


def test_matching():
    with m.transaction() as c:
        p = m.get(c, "recipients", 1)

        def match():
            return m.rank(c, m.recipes[0], p, str(m.today()), m.slots[0])

        a = match()
        assert [x["score"] for x in a[:3]] == [91.25, 82.50, 74.75]
        assert [x["id"] for x in a[:3]] == [1, 2, 3]
        assert a[0]["km"] > a[2]["km"]
        p["allergy"] = "Mustard"
        assert all(x["reasons"] for x in match())
        p["allergy"] = ""
        k = m.get(c, "kitchens", 1)
        k["stock"]["potato"] = 0
        k.update(capacity=0, slots=[], active=False)
        m.save(c, "kitchens", 1, k)
        assert len(next(x for x in match() if x["id"] == 1)["reasons"]) == 4
        c.rollback()


def test_economics():
    a = m.economics(m.recipes[0], 3)
    assert [a[x] for x in ["price", "payout", "delivery", "support"]] == [
        179,
        105,
        30,
        12,
    ]
    assert round((a["price"] - 147) * 100 / a["price"], 1) == 17.9


def test_reject():
    i = order()
    call("reject", dict(id=i, reason="Busy"), "kitchen")
    assert state()["orders"][0]["kitchen"] == 2
    call("advance", dict(id=i, status=1), "kitchen", 403)
    call("advance", dict(id=i, status=1), "kitchen2")


def test_demo():
    i = order()
    call("advance", dict(id=i, status=1), "family", 403)
    call("advance", dict(id=i, status=1), "kitchen")
    call("advance", dict(id=i, status=1), "kitchen", 400)
    call("substitute", dict(id=i, item="Mustard oil", replacement="Oil"), "kitchen")
    call("advance", dict(id=i, status=2), "kitchen", 400)
    call("decide", dict(id=i, approve=True))
    assert state("kitchen")["orders"][0]["dish"]["ingredients"][2][0] == "Oil"
    for s in range(2, 7):
        call("advance", dict(id=i, status=s), "kitchen")
    assert state("recipient")["orders"][0]["message"]["text"] == "Love, Ma"
    call("feedback", dict(id=i, ratings=[3, 5, 4, 5, 4, 3]), "recipient")
    assert state()["orders"][0]["fidelity"] == 90
    call("report", dict(id=i, concern="Review packaging"), "recipient")
    call("resolve", dict(id=i, resolution="Reviewed"), "admin")


def test_plan():
    i = order("Weekly")
    p = state()["plans"][0]
    assert len([o for o in state()["orders"] if o["plan"] == p["id"]]) == 7
    call("change", dict(id=i, recipe=3))
    call("plan", dict(id=p["id"], status="Paused"))
    call("advance", dict(id=i, status=1), "admin", 400)
    for s in ["Active", "Cancelled"]:
        call("plan", dict(id=p["id"], status=s))

def test_photography():
    from pathlib import Path
    import hashlib
    from PIL import Image
    photos=list(Path('public/art').glob('*.webp'))
    assert len(photos)==80
    assert len({hashlib.sha256(Image.open(p).tobytes()).digest() for p in photos})==80
    kitchens=client.get('/api/network').json()
    assert len({k['photo'] for k in kitchens})==60
    assert all(Path('public'+k['photo']).exists() for k in kitchens)
    credits=Path('public/photos.html').read_text()
    assert all('art/'+p.name+'"' in credits for p in photos)
