import os, sqlite3, json, math, random, hashlib, secrets, base64, io, time
from datetime import date, timedelta, datetime
from zoneinfo import ZoneInfo
from pathlib import Path
from contextlib import contextmanager
from fastapi import FastAPI, HTTPException, Header
from fastapi.staticfiles import StaticFiles
from sqlalchemy import create_engine
from PIL import Image
from recipes import recipes

app = FastAPI(title="AANGAN • Team Axiom")
db = create_engine("sqlite:///" + os.getenv("DB", "aangan-v1.db"))
sessions = {}
cities = {
    "Bengaluru": [12.935, 77.624],
    "Pune": [18.52, 73.85],
    "Delhi NCR": [28.57, 77.32],
}
slots = ["Lunch 12–2", "Dinner 7–9"]
costs = dict(
    base=50, item=3, minute=0.5, personal=25, delivery=24, km=2, support=12, fee=32
)


def today():
    return datetime.now(ZoneInfo("Asia/Kolkata")).date()


def check(ok, msg="Access denied", code=400):
    if not ok:
        raise HTTPException(code, msg)


@contextmanager
def transaction():
    c = db.raw_connection()
    try:
        c.driver_connection.row_factory = sqlite3.Row
        c.execute("pragma foreign_keys=on")
        c.execute("begin immediate")
        yield c
        c.commit()
    except:
        c.rollback()
        raise
    finally:
        c.close()


def rows(c, q, *args):
    return [dict(x) for x in c.execute(q, args)]


def one(c, q, *args):
    a = rows(c, q, *args)
    check(a, "Record not found", 404)
    return a[0]


def add(c, t, *args):
    return c.execute(
        "insert into " + t + " values(" + ",".join("?" for _ in args) + ")",
        [json.dumps(a) if isinstance(a, (dict, list)) else a for a in args],
    ).lastrowid


def unpack(a):
    return {**json.loads(a.pop("data")), **a}


def get(c, t, i):
    return unpack(one(c, "select * from " + t + " where id=?", i))


def save(c, t, i, d):
    c.execute("update " + t + " set data=? where id=?", (json.dumps(d), i))


def password(p, s):
    return hashlib.pbkdf2_hmac("sha256", p.encode(), s.encode(), 120000).hex()


def distance(a, b):
    x, y, u, v = map(math.radians, a + b)
    return 12742 * math.asin(
        math.sqrt(
            math.sin((x - u) / 2) ** 2
            + math.cos(x) * math.cos(u) * math.sin((y - v) / 2) ** 2
        )
    )


def economics(r, km, kind="Standard", config=costs):
    z = config
    food = round(
        z["base"]
        + len(r["ingredients"]) * z["item"]
        + r["cook"] * z["minute"]
        + (r["servings"] - 1) * 4
    )
    personal = (
        z["personal"]
        + {"Standard": 0, "Special": 60, "Premium": 145, "Weekly": -10, "Monthly": -18}[
            kind
        ]
    )
    delivery = round(z["delivery"] + km * z["km"])
    payout = food + personal
    return dict(
        food=food,
        personal=personal,
        delivery=delivery,
        payout=payout,
        support=z["support"],
        price=payout + delivery + z["support"] + z["fee"],
    )


def rank(c, r, p, day, slot, kind="Standard", exclude=(), omit=0):
    result = []
    for a in rows(c, "select * from kitchens"):
        k = unpack(a)
        i = k["id"]
        km = distance(p["point"], k["point"])
        reasons = []
        if not k["active"]:
            reasons.append("Inactive or unverified")
        if km > 10 or p["city"] != k["city"]:
            reasons.append("Beyond 10 km service area")
        if slot not in k["slots"]:
            reasons.append("Slot unavailable")
        if i in exclude:
            reasons.append("Declined")
        left = (
            k["capacity"]
            - c.execute(
                "select count(*) from orders where kitchen=? and day=? and slot=? and status between 1 and 6 and id!=?",
                (i, day, slot, omit),
            ).fetchone()[0]
        )
        if left <= 0:
            reasons.append("At capacity")
        for term in (
            (
                r["diet"]
                + ","
                + p["diet"]
                + ","
                + r["requirements"]
                + ","
                + r["allergy"]
                + ","
                + p["allergy"]
            )
            .lower()
            .split(",")
        ):
            if term.strip() not in [
                "",
                "none",
                "vegetarian",
                "non-vegetarian",
                *k["handles"],
            ]:
                reasons.append("Cannot handle " + term)
        names = [x[0].lower().strip() for x in r["ingredients"]]
        if p["diet"].lower() in ("vegetarian", "vegan") and r["diet"] != "Vegetarian":
            reasons.append("Diet conflict")
        if "vegan" in (r["requirements"] + p["diet"]).lower() and set(names) & {
            "milk",
            "ghee",
            "butter",
            "cream",
            "curd",
            "rohu",
        }:
            reasons.append("Vegan conflict")
        for term in p["allergy"].lower().split(","):
            if term.strip() not in ("", "none") and (
                any(term.strip() in x for x in names)
                or term.strip() in r["allergy"].lower()
                or (
                    term.strip() == "dairy"
                    and set(names) & {"ghee", "milk", "cream", "butter", "curd"}
                )
            ):
                reasons.append("Allergy conflict")
        stocks = [k["stock"].get(n, 0) for n in names]
        if 0 in stocks:
            reasons.append(
                "Unavailable: " + ", ".join(n for n, v in zip(names, stocks) if not v)
            )
        values = [
            k["expert"].get(r["region"], 50),
            sum(stocks) / len(names),
            sum(k["custom"]) / 4,
            sum(k["history"]) / 4,
            round(max(0, 100 - 10 * km), 2),
        ]
        score = round(
            sum(x * y for x, y in zip(values, [0.3, 0.25, 0.2, 0.15, 0.1])), 2
        )
        result.append(
            dict(
                id=i,
                name=k["name"],
                photo=k["photo"],
                reasons=reasons,
                values=values if not reasons else [],
                score=score if not reasons else None,
                left=left,
                km=round(km, 2),
                minutes=round(8 + km * 4),
                prep=r["prep"] + r["cook"],
                **economics(r, km, kind),
            )
        )
    return sorted(result, key=lambda x: -(x["score"] or -1))


def log(c, i, s, n=""):
    c.execute("insert into history(oid,status,note) values(?,?,?)", (i, s, n))


def book(
    c, r, p, day, slot, kind, chosen=None, plan=None, message={}, occasion="", status=1
):
    choices = rank(c, r, p, day, slot, kind)
    m = next(
        (x for x in choices if not x["reasons"] and (not chosen or chosen == x["id"])),
        None,
    )
    check(m, "No eligible kitchen for " + day + ". Check inventory, diet and slot.")
    data = dict(
        dish=r,
        person=p,
        score=m["score"],
        kind=kind,
        occasion=occasion,
        rejected=[],
        changes=[],
        ontime=m["minutes"] <= 40,
    )
    i = add(
        c,
        "orders",
        None,
        p["family"],
        p["id"],
        r["id"],
        m["id"],
        plan,
        day,
        slot,
        status,
        data,
    )
    add(c, "matches", None, i, choices[:3])
    add(c, "transactions", i, m["price"], m["payout"], m["delivery"], m["support"])
    add(c, "messages", i, message)
    for s in range(max(status, 1) + 1):
        log(c, i, s)
    if status < 0:
        log(c, i, -1, "Cancelled")
    return i, m["price"]


def seed():
    rng = random.Random(42)
    pick = rng.choice
    with transaction() as c:
        c.executescript(Path("schema.sql").read_text())
        for role in ["family", "recipient", "kitchen", "admin", "kitchen2", "kitchen3"]:
            add(
                c,
                "users",
                None,
                role,
                password("aangan", role),
                role.rstrip("23"),
                int(role[-1]) if role[-1].isdigit() else 1,
            )
        for i in range(4, 61):
            name = "kitchen" + str(i)
            add(c, "users", None, name, password("aangan", name), "kitchen", i)
        for i in range(1, 101):
            add(
                c,
                "families",
                i,
                (
                    "Mita Sen"
                    if i == 1
                    else pick(["Ritu", "Meera", "Sunita", "Anil", "Saba"])
                    + " "
                    + pick(["Rao", "Khan", "Shah", "Roy", "Das"])
                    + str(i)
                ),
            )
            if i > 1:
                add(
                    c,
                    "users",
                    None,
                    "house" + str(i),
                    secrets.token_hex(32),
                    "family",
                    i,
                )
        for i in range(1, 121):
            f = (i - 1) % 100 + 1
            city = list(cities)[(i - 1) % 3]
            x, y = cities[city]
            add(
                c,
                "recipients",
                i,
                f,
                dict(
                    name=(
                        "Riya Sen"
                        if i == 1
                        else pick(["Sana", "Arjun", "Priya", "Nisha", "Aman"])
                        + " "
                        + str(i)
                    ),
                    relation="Daughter" if i == 1 else "Family",
                    city=city,
                    point=[x if i == 1 else x + rng.uniform(-0.02, 0.02), y],
                    address=f"Room {i+21}, Champa Student House",
                    diet="Vegetarian" if i == 1 else "",
                    allergy="",
                    window=slots[i % 2],
                    notes="Light on salt",
                ),
            )
        for i in range(180):
            add(
                c,
                "recipes",
                i + 1,
                1 if i < 12 else (i - 12) % 99 + 2,
                recipes[i if i < 12 else rng.randrange(12)],
                str(today() - timedelta(days=i + 1)),
                0,
            )
        for i in range(60):
            city = list(cities)[i // 20]
            x, y = cities[city]
            n = i % 20
            stock = {a[0].lower(): 100 for r in recipes for a in r["ingredients"]}
            if n > 2:
                stock[pick(list(stock))] = 0
            if i in (1, 2):
                for key in ["potato", "green chilli"]:
                    stock[key] = 50 if i == 1 else 25
            expert = {r["region"]: rng.randint(45, 98) for r in recipes}
            expert["Bengali"] = [95, 75, 60][i] if i < 3 else rng.randint(50, 90)
            h = [85, 90, 95][i] if i < 3 else rng.randint(72, 95)
            v = [90, 85, 75][i] if i < 3 else rng.randint(60, 93)
            km = (
                [3, 0.5, 0][n]
                if n < 3
                else (rng.uniform(11, 17) if city == "Bengaluru" else rng.uniform(2, 9))
            )
            add(
                c,
                "kitchens",
                i + 1,
                dict(
                    name=(
                        ["Bong Bhoj", "Namma Kitchen", "The Spice Room"][i]
                        if i < 3
                        else pick(["Tulsi", "Amma’s", "Mitti", "Saffron", "Nila"])
                        + " Rasoi "
                        + str(i + 1)
                    ),
                    city=city,
                    point=[x + math.degrees(km / 6371), y],
                    active=n != 19,
                    slots=slots if n < 12 else slots[:1],
                    capacity=rng.randint(6, 22),
                    expert=expert,
                    stock=stock,
                    handles=(
                        ["mustard", "fish", "dairy", "vegan", "gluten-free", "nuts"]
                        if n < 8
                        else ["dairy"]
                    ),
                    history=[h - 3, h + 2, h - 2, h + 3],
                    custom=[v - 2, v + 2, v - 1, v + 1],
                    photo=f"/art/kitchen-{i+1}.webp",
                ),
            )
        for j in range(150):
            f = 1 if j in (0, 1, 149) else rng.randint(2, 100)
            p = get(c, "recipients", f)
            r = get(c, "recipes", j + 1 if j < 2 else 4 if f == 1 else f + 11)
            day = str(
                today()
                + timedelta(
                    days=rng.randint(-100, -9) if j < 130 else rng.randint(1, 6)
                )
            )
            status = 7 if j < 120 else -1 if j < 130 else rng.randint(1, 5)
            options = [a for a in rank(c, r, p, day, slots[1]) if a["score"]]
            i, _ = book(
                c,
                r,
                p,
                day,
                slots[1],
                pick(["Special", "Standard", "Standard", "Premium"]),
                pick(options)["id"],
                message={"text": "Eat well and call when you get home. Love, Ma."},
                status=status,
            )
            if j < 100:
                add(
                    c,
                    "feedback",
                    i,
                    dict(
                        ratings=(rates := [rng.randint(3, 5) for _ in range(6)]),
                        comment=(
                            "A little more moisture next time."
                            if j % 4 == 0
                            else "Just like home."
                        ),
                    ),
                    sum(rates[1:5]) * 5,
                )
        for f in range(2, 52):
            d = today() + timedelta(days=rng.randint(-85, -12))
            if f > 40:
                d = today() + timedelta(days=2)
            s = add(
                c,
                "subscriptions",
                None,
                f,
                f,
                "Completed" if f <= 40 else "Active" if f < 50 else "Paused",
                str(d),
                0,
            )
            total = sum(
                book(
                    c,
                    get(c, "recipes", 11 + f),
                    get(c, "recipients", f),
                    str(d + timedelta(days=j)),
                    slots[0],
                    "Weekly",
                    plan=s,
                    status=7 if f <= 40 else 1,
                )[1]
                for j in range(7)
            )
            c.execute("update subscriptions set price=? where id=?", (total, s))
        for i in range(151, 301):
            rates = [rng.randint(2, 5) for _ in range(6)]
            add(c, "feedback", i, dict(ratings=rates, comment=""), sum(rates[1:5]) * 5)


def backup():
    with sqlite3.connect(os.getenv("DB", "aangan-v1.db")) as src, sqlite3.connect(
        os.getenv("DB", "aangan-v1.db") + ".seed"
    ) as dst:
        src.backup(dst)


if not Path(os.getenv("DB", "aangan-v1.db")).exists():
    seed()
    backup()
elif __name__ == "__main__":
    print("Database already exists. Set DB to a new filename to seed separately.")


@app.post("/api/login")
def login(d: dict):
    with transaction() as c:
        u = one(c, "select * from users where login=?", d.get("login", ""))
        check(
            secrets.compare_digest(
                password(str(d.get("password", "")), u["login"]), u["hash"]
            ),
            "Incorrect password",
            401,
        )
        token = secrets.token_urlsafe(32)
        sessions[token] = (u["role"], u["subject"], time.time() + 86400)
        return token


def auth(token):
    role, i, end = sessions.get(token, ("", 0, 0))
    check(end > time.time(), "Sign in again", 401)
    return role, i


@app.get("/api/network")
def network():
    with transaction() as c:
        return [
            {
                k: v
                for k, v in unpack(a).items()
                if k
                in [
                    "id",
                    "name",
                    "expert",
                    "city",
                    "active",
                    "photo",
                    "slots",
                    "capacity",
                ]
            }
            for a in rows(c, "select * from kitchens")
        ]


@app.get("/api/state")
def state(authorization: str = Header()):
    role, i = auth(authorization)
    with transaction() as c:
        family = role == "family"
        admin = role == "admin"
        kitchen = role == "kitchen"
        cond = {
            "family": "o.family",
            "recipient": "o.recipient",
            "kitchen": "o.kitchen",
            "admin": "1",
        }[role]
        orders = rows(
            c,
            f"""select o.*,t.*,f.data feedback,f.fidelity,b.concern,b.resolution,s.status planStatus,k.data->>'name' partner,k.data->'point' location from orders o join transactions t on o.id=t.oid left join kitchens k on o.kitchen=k.id left join feedback f on f.oid=o.id left join complaints b on b.oid=o.id left join subscriptions s on o.plan=s.id where {cond}=? order by o.id desc""",
            i,
        )
        for a in orders:
            info = json.loads(a.pop("data"))
            dish = info["dish"]
            person = info["person"]
            a.update(
                name=dish["name"],
                region=dish["region"],
                city=person["city"],
                score=info["score"],
                ontime=info["ontime"],
                kind=info["kind"],
                occasion=info["occasion"],
            )
            if a["feedback"]:
                a["feedback"] = json.loads(a["feedback"])
            if admin:
                a["exceptions"] = rows(
                    c, "select note from history where oid=? and note!=''", a["id"]
                )
            if not admin:
                a["history"] = rows(c, "select * from history where oid=?", a["id"])
                a["changes"] = info["changes"]
                a["pending"] = info.get("pending")
                if kitchen:
                    a["dish"] = dish
                    a["gift"] = json.loads(
                        one(c, "select data from messages where oid=?", a["id"])["data"]
                    ).get("gift", "")
                    a["warnings"] = [person["diet"], person["allergy"], person["notes"]]
                else:
                    a["person"] = person
                    a["photo"] = dish["photo"]
                    a["message"] = json.loads(
                        one(c, "select data from messages where oid=?", a["id"])["data"]
                    )
        return dict(
            role=role,
            today=str(today()),
            slots=slots,
            cities=list(cities),
            orders=orders,
            people=(
                [
                    unpack(x)
                    for x in rows(
                        c,
                        "select * from recipients where "
                        + ("family" if family else "id")
                        + "=?",
                        i,
                    )
                ]
                if family or role == "recipient"
                else []
            ),
            recipes=(
                [
                    unpack(x)
                    for x in rows(
                        c, "select * from recipes where family=? and deleted=0", i
                    )
                ]
                if family
                else []
            ),
            plans=(
                rows(
                    c,
                    "select * from subscriptions"
                    + ("" if admin else " where family=?"),
                    *(() if admin else (i,)),
                )
                if admin or family
                else []
            ),
            k=get(c, "kitchens", i) if kitchen else None,
            counts=(
                [
                    c.execute("select count(*) from " + t).fetchone()[0]
                    for t in ["families", "recipients"]
                ]
                if admin
                else []
            ),
        )


def media(v, audio=False):
    if not v or v in [f"/art/{i}.webp" for i in range(12)] and not audio:
        return v
    check(isinstance(v, str) and len(v) < 4000000, "Maximum file size is 2.9 MB")
    try:
        mime, body = v.split(",", 1)
        data = base64.b64decode(body, validate=True)
        if audio:
            check(
                mime
                in [
                    "data:audio/mpeg;base64",
                    "data:audio/wav;base64",
                    "data:audio/webm;base64",
                    "data:audio/ogg;base64",
                ]
                and data.startswith(
                    (b"ID3", b"RIFF", b"OggS", b"\x1aE\xdf\xa3", b"\xff")
                )
            )
        else:
            img = Image.open(io.BytesIO(data))
            check(
                img.width * img.height <= 16000000
                and mime == "data:image/" + img.format.lower() + ";base64"
                and img.format in ["JPEG", "PNG", "WEBP"]
            )
            img.verify()
    except Exception:
        raise HTTPException(400, "Unsupported or invalid file")
    return v


def required(d, keys):
    for key in keys.split():
        check(
            isinstance(d.get(key), str) and 0 < len(d[key].strip()) <= 1500,
            "Check " + key,
        )


def eligible(c, o):
    return rank(
        c,
        o["dish"],
        o["person"],
        o["day"],
        o["slot"],
        o["kind"],
        o["rejected"],
        o["id"],
    )


def transition(c, o, s, n=""):
    c.execute("update orders set status=? where id=?", (s, o["id"]))
    log(c, o["id"], s, n)
    if (
        o["plan"]
        and not c.execute(
            "select 1 from orders where plan=? and status between 0 and 6", (o["plan"],)
        ).fetchone()
    ):
        c.execute(
            "update subscriptions set status='Completed' where id=?", (o["plan"],)
        )


@app.post("/api/{action}")
def command(action: str, d: dict, authorization: str = Header()):
    role, user = auth(authorization)
    i = d.get("id")
    family = role == "family"
    admin = role == "admin"
    k = role == "kitchen"
    recipient = role == "recipient"

    def allow(ok):
        check(ok, "Access denied", 403)

    if action == "reset":
        allow(admin)
        with sqlite3.connect(
            os.getenv("DB", "aangan-v1.db") + ".seed"
        ) as src, sqlite3.connect(os.getenv("DB", "aangan-v1.db")) as dst:
            src.backup(dst)
        sessions.clear()
        return
    with transaction() as c:

        def owned(t, id):
            a = get(c, t, id)
            allow(family and a["family"] == user and not a.get("deleted"))
            return a

        if action == "recipe":
            allow(family)
            if i:
                owned("recipes", i)
            required(d, "name region category diet spice texture oil salt")
            for key in ["prep", "cook", "servings"]:
                check(type(d[key]) == int and 1 <= d[key] <= 500, "Check " + key)
            check(
                d.get("steps")
                and all(isinstance(x, str) and x.strip() for x in d["steps"]),
                "Add instructions",
            )
            check(
                d.get("ingredients")
                and all(
                    len(x) == 3 and all(str(y).strip() for y in x) and float(x[1]) > 0
                    for x in d["ingredients"]
                ),
                "Check ingredients and quantities",
            )
            check(
                d["diet"] in ["Vegetarian", "Non-vegetarian"]
                and all(
                    isinstance(d.get(k, ""), str)
                    for k in ["special", "requirements", "allergy"]
                ),
                "Check recipe preferences",
            )
            check(
                all(
                    isinstance(x, list) and all(isinstance(y, str) for y in x)
                    for x in d["ingredients"]
                ),
                "Enter ingredient names, quantities and units as text",
            )
            media(d.get("photo"))
            data = {key: d.get(key, "") for key in recipes[0]}
            if i:
                save(c, "recipes", i, data)
                return i
            return add(c, "recipes", None, user, data, str(today()), 0)
        if action == "delete":
            owned("recipes", i)
            c.execute("update recipes set deleted=1 where id=?", (i,))
            return
        if action == "person":
            allow(family or recipient and i == user)
            if i and family:
                owned("recipients", i)
            required(d, "name relation address city window")
            check(
                d["city"] in cities and d["window"] in slots, "Invalid market or slot"
            )
            data = {
                key: d.get(key, "")
                for key in "name relation address city window diet allergy notes".split()
            }
            check(
                all(isinstance(v, str) for v in data.values()), "Check personal details"
            )
            data["point"] = cities[d["city"]]
            if i:
                save(c, "recipients", i, data)
                return i
            return add(c, "recipients", None, user, data)
        if action in ["match", "order"]:
            p = (
                owned("recipients", d["recipient"])
                if family
                else get(c, "recipients", user)
            )
            if not family:
                allow(
                    recipient
                    and p["id"] == d["recipient"]
                    and c.execute(
                        "select 1 from orders where recipe=? and recipient=? and status=7",
                        (d["recipe"], user),
                    ).fetchone()
                )
            kind = d["kind"]
            slot = d["slot"]
            start = date.fromisoformat(d["day"])
            check(
                start >= today()
                and slot in slots
                and kind in ["Standard", "Special", "Premium", "Weekly", "Monthly"],
                "Check date, plan and delivery slot",
            )
            n = {"Weekly": 7, "Monthly": 30}.get(kind, 1)
            allow(family or n == 1)
            ids = d.get("rotation") if n > 1 else [d["recipe"]]
            check(ids, "Choose recipes")
            plan = None
            total = 0
            result = []
            chosen = d.get("kitchen")
            if action == "order":
                check(d.get("consent") is True, "Confirm sharing and payment")
                msg = d.get("message", {})
                check(
                    isinstance(msg, dict)
                    and all(isinstance(v, str) for v in msg.values())
                    and isinstance(d.get("occasion", ""), str),
                    "Invalid message",
                )
                media(msg.get("image"))
                media(msg.get("audio"), True)
                if n > 1:
                    plan = add(
                        c,
                        "subscriptions",
                        None,
                        user,
                        p["id"],
                        "Active",
                        str(today()),
                        0,
                    )
            for j in range(n):
                rid = ids[j % len(ids)]
                r = owned("recipes", rid) if family else get(c, "recipes", rid)
                check(not r["deleted"], "Recipe retired")
                day = str(start + timedelta(days=j))
                options = rank(c, r, p, day, slot, kind)
                m = next(
                    (a for a in options if a["id"] == chosen and a["score"]), options[0]
                )
                if not j:
                    result = options
                if action == "match":
                    if not m["score"]:
                        return dict(
                            options=result,
                            error="No match for " + r["name"] + " on " + day,
                        )
                    total += m["price"]
                else:
                    oid, price = book(
                        c,
                        r,
                        p,
                        day,
                        slot,
                        kind,
                        m["id"] if n > 1 else chosen,
                        plan,
                        msg,
                        d.get("occasion", ""),
                    )
                    total += price
                    if not j:
                        first = oid
            if action == "match":
                return dict(options=result, total=total)
            check(total == d.get("total"), "Quote changed. Match again.")
            if plan:
                c.execute("update subscriptions set price=? where id=?", (total, plan))
            return first
        if action == "plan":
            plan = one(c, "select * from subscriptions where id=?", i)
            allow(family and plan["family"] == user)
            check(
                plan["status"] in ["Paused", "Active"]
                and d["status"] in ["Paused", "Active", "Cancelled"],
                "Plan closed",
            )
            c.execute("update subscriptions set status=? where id=?", (d["status"], i))
            if d["status"] == "Cancelled":
                for a in rows(
                    c,
                    "select id from orders where plan=? and status<=6 and status>=0",
                    i,
                ):
                    transition(c, dict(a, plan=None), -1, "Plan cancelled")
            return
        if action == "verify":
            allow(admin)
            a = get(c, "kitchens", i)
            a["active"] = not a["active"]
            save(c, "kitchens", i, a)
            return
        if action == "capacity":
            allow(k)
            a = get(c, "kitchens", user)
            check(
                type(d["capacity"]) == int
                and 0 <= d["capacity"] <= 100
                and all(x in slots for x in d["slots"]),
                "Invalid capacity",
            )
            a.update(capacity=d["capacity"], slots=d["slots"])
            for name, v in d["stock"].items():
                check(v in [0, 25, 50, 100] and name.strip(), "Invalid stock")
                a["stock"][name.lower()] = v
            save(c, "kitchens", user, a)
            return
        o = get(c, "orders", i)
        s = o["status"]
        partner = k and user == o["kitchen"]
        owner = family and user == o["family"]

        def update():
            save(
                c,
                "orders",
                i,
                {
                    key: o[key]
                    for key in [
                        "dish",
                        "person",
                        "score",
                        "kind",
                        "occasion",
                        "rejected",
                        "changes",
                        "pending",
                        "ontime",
                    ]
                    if key in o
                },
            )

        if action == "feedback":
            check(isinstance(d.get("comment", ""), str), "Check comment")
            allow(recipient and o["recipient"] == user and s == 7)
            a = d["ratings"]
            check(
                len(a) == 6 and all(type(v) == int and 1 <= v <= 5 for v in a),
                "Rate all six items",
            )
            check(
                not c.execute("select 1 from feedback where oid=?", (i,)).fetchone(),
                "Already rated",
            )
            add(
                c,
                "feedback",
                i,
                dict(ratings=a, comment=d.get("comment", "")),
                sum(a[1:5]) * 5,
            )
            return
        if action == "report":
            allow(recipient and o["recipient"] == user)
            required(d, "concern")
            c.execute(
                "insert or ignore into complaints values(?,?,null)", (i, d["concern"])
            )
            return
        if action == "resolve":
            allow(admin)
            required(d, "resolution")
            c.execute(
                "update complaints set resolution=? where oid=?", (d["resolution"], i)
            )
            return
        if action == "cancel":
            allow(admin and 0 <= s < 7)
            transition(c, o, -1, "Cancelled by administrator")
            return
        if action == "change":
            allow(owner and o["plan"] and s == 1)
            o["dish"] = owned("recipes", d["recipe"])
            o["pending"] = None
            o["rejected"] = []
            o["changes"] = []
            m = eligible(c, o)[0]
            check(m["score"], "No eligible kitchen")
            o["score"] = m["score"]
            update()
            prev = one(c, "select price from transactions where oid=?", i)["price"]
            c.execute(
                "update subscriptions set price=price+? where id=?",
                (m["price"] - prev, o["plan"]),
            )
            c.execute(
                "update orders set recipe=?,kitchen=? where id=?",
                (d["recipe"], m["id"], i),
            )
            c.execute(
                "update transactions set price=?,payout=?,delivery=? where oid=?",
                (m["price"], m["payout"], m["delivery"], i),
            )
            log(c, i, 1, "Rotation updated")
            return
        if action == "reject":
            allow(partner and s in [1, 2] or admin and s in [0, 1, 2])
            required(d, "reason")
            if o["kitchen"]:
                o["rejected"].append(o["kitchen"])
            o["pending"] = None
            choices = eligible(c, o)
            m = choices[0]
            add(c, "matches", None, i, choices[:3])
            o["score"] = m["score"]
            update()
            c.execute(
                "update orders set kitchen=? where id=?",
                (m["id"] if m["score"] else None, i),
            )
            if m["score"]:
                c.execute(
                    "update transactions set delivery=? where oid=?", (m["delivery"], i)
                )
            transition(c, o, int(bool(m["score"])), d["reason"])
            return
        if action == "substitute":
            allow(partner and s in [1, 2] and not o.get("pending"))
            required(d, "item replacement")
            check(
                d["item"] in [x[0] for x in o["dish"]["ingredients"]],
                "Unknown ingredient",
            )
            o["pending"] = [d["item"], d["replacement"]]
            update()
            return
        if action == "decide":
            allow(owner and o.get("pending") and s in [1, 2])
            old, new = o["pending"]
            if d["approve"]:
                for x in o["dish"]["ingredients"]:
                    if x[0] == old:
                        x[0] = new
                check(
                    any(x["id"] == o["kitchen"] and x["score"] for x in eligible(c, o)),
                    "Replacement unavailable or incompatible",
                )
                o["changes"].append(old + " → " + new)
            else:
                log(c, i, s, "Substitution declined")
            o["pending"] = None
            update()
            return
    if action != "advance":
        raise HTTPException(404, "Unknown action")
    allow(partner or admin)
    with transaction() as c:
        o = get(c, "orders", i)
        s = o["status"]
        allow(admin or user == o["kitchen"])
        check(
            1 <= s < 7 and s == d["status"] and not o.get("pending"),
            "Refresh or resolve substitution first",
        )
        if o["plan"]:
            check(
                one(c, "select status from subscriptions where id=?", o["plan"])[
                    "status"
                ]
                == "Active",
                "Plan is paused or closed",
            )
        if s <= 2:
            check(
                any(x["id"] == o["kitchen"] and x["score"] for x in eligible(c, o)),
                "Kitchen no longer eligible",
            )
        transition(c, o, s + 1)


@app.exception_handler(ValueError)
@app.exception_handler(TypeError)
@app.exception_handler(KeyError)
def invalid(request, exc):
    from fastapi.responses import JSONResponse

    return JSONResponse({"detail": "Check the submitted fields and quantities"}, 400)


@app.get("/source.zip", include_in_schema=False)
def source():
    from fastapi.responses import FileResponse

    return FileResponse("AANGAN.zip", filename="AANGAN.zip")


if Path("dist").exists():
    app.mount("/", StaticFiles(directory="dist", html=True))
