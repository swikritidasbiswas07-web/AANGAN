import React, { useState as S, useEffect as E, useRef } from "react";
import { createRoot } from "react-dom/client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Chart from "chart.js/auto";
import "@fontsource/dm-sans";
import "@fontsource/dm-sans/600.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/cormorant-garamond/600-italic.css";
import "@fontsource/bodoni-moda/500.css";
import "@fontsource/caveat";
import "./style.css";
const roles = {
  family: "Family",
  recipient: "Recipient",
  kitchen: "Kitchen A",
  kitchen2: "Kitchen B",
  kitchen3: "Kitchen C",
  admin: "Administrator",
};
const statuses = [
  "Order submitted",
  "Kitchen matching completed",
  "Kitchen accepted recipe",
  "Ingredients confirmed",
  "Meal preparation started",
  "Meal ready",
  "Out for delivery",
  "Delivered",
];
const rate = [
  "Overall satisfaction",
  "Similarity to home",
  "Spice accuracy",
  "Texture accuracy",
  "Taste consistency",
  "Packaging quality",
];
const factors = [
  "Culinary expertise",
  "Ingredients",
  "Personalisation",
  "Reliability",
  "Proximity",
];
const money = (x) =>
  "₹" + Number(x).toLocaleString("en-IN", { maximumFractionDigits: 1 });
const art = (i) => "/art/" + i + ".webp",
  hero = art("home");
let token = localStorage.token || "",
  go,
  run,
  apiState,
  login,
  network,
  refresh,
  showError;
async function api(path, data) {
  const res = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    headers: { "Content-Type": "application/json", Authorization: token },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw Error(json.detail || "Request failed");
  return json;
}
function Button({ to, children, plain = false, ...props }) {
  return (
    <button
      type="button"
      className={plain ? "plain" : ""}
      onClick={() => go(to)}
      {...props}
    >
      {children}
    </button>
  );
}
function Field({
  d,
  set,
  k,
  label = k,
  options,
  type = "text",
  optional = false,
  ...props
}) {
  let config = {
    value: d[k] ?? "",
    required: !optional,
    onChange: (e) =>
      set({ ...d, [k]: type === "number" ? +e.target.value : e.target.value }),
    ...props,
  };
  return (
    <label>
      {label}
      {options ? (
        <select {...config}>
          {options.map((x) => {
            let [v, t] = Array.isArray(x) ? x : [x, x];
            return (
              <option key={v} value={v}>
                {t}
              </option>
            );
          })}
        </select>
      ) : type === "area" ? (
        <textarea {...config} />
      ) : (
        <input type={type} {...config} />
      )}
    </label>
  );
}
const fields = (d, set) => (k, label, options, type, optional, props) => (
  <Field key={k} {...{ d, set, k, label, options, type, optional, ...props }} />
);
function Upload({ d, set, k, label }) {
  return (
    <label>
      {label}
      <input
        type="file"
        accept={
          k === "audio"
            ? "audio/mpeg,audio/wav,audio/webm,audio/ogg"
            : "image/jpeg,image/png,image/webp"
        }
        onChange={(e) => {
          const f = e.target.files[0];
          if (!f) return;
          if (f.size > 2900000) return showError("Choose a file under 2.9 MB");
          const reader = new FileReader();
          reader.onload = () => set((old) => ({ ...old, [k]: reader.result }));
          reader.readAsDataURL(f);
        }}
      />
    </label>
  );
}
function App() {
  const [state, set] = S(),
    [net, setNet] = S([]),
    [page, P] = S(["home"]),
    [error, err] = S(""),
    [busy, B] = S(false),
    [intent, I] = S("");
  apiState = state;
  network = net;
  showError = err;
  async function task(fn) {
    B(true);
    err("");
    try {
      await fn();
    } catch (e) {
      err(e.message);
    } finally {
      B(false);
    }
  }
  refresh = async () => {
    setNet(await api("network"));
    if (token) set(await api("state"));
    else set(null);
  };
  go = (p, arg) => {
    if (
      ["send", "vault", "edit", "people", "plans"].includes(p) &&
      state?.role !== "family" &&
      !(p === "send" && arg?.reorder)
    ) {
      I(p);
      p = "signin";
    } else I("");
    P([p, arg]);
    err("");
    window.scrollTo(0, 0);
  };
  login = (account, password = "aangan") =>
    task(async () => {
      token = localStorage.token = await api("login", {
        login: account,
        password,
      });
      await refresh();
      P([account === "family" && intent ? intent : "desk"]);
      I("");
      window.scrollTo(0, 0);
    });
  run = (path, d, next) =>
    task(async () => {
      let v = await api(path, d);
      if (path === "reset") {
        token = localStorage.token = "";
        go("home");
      }
      if (path !== "match") await refresh();
      next?.(v);
    });
  E(() => {
    task(async () => {
      try {
        await refresh();
      } catch (e) {
        token = localStorage.token = "";
        set(null);
        throw e;
      }
    });
  }, []);
  let [p, a] = page;
  const anchor = (id) => {
    go("home");
    setTimeout(
      () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" }),
      50,
    );
  };
  return (
    <>
      <header>
        <nav>
          <button className="brand" onClick={() => go("home")}>
            AANGAN
          </button>
          <div className="links">
            {[
              ["home", "Home"],
              ["story", "Our Story"],
              ["how", "How It Works"],
              ["vault", "Family Recipes"],
              ["network", "Kitchen Network"],
            ].map(([i, t]) => (
              <button
                key={i}
                className={p === i ? "active" : ""}
                onClick={() =>
                  ["story", "how"].includes(i) ? anchor(i) : go(i)
                }
              >
                {t}
              </button>
            ))}
          </div>
          <Button to={state ? "desk" : "signin"}>
            {state ? "Dashboard" : "Sign In"}
          </Button>
        </nav>
      </header>
      {state && (
        <aside>
          <div className="row">
            <strong>{state.k?.name || roles[state.role]}</strong>
            <Button plain to="desk">
              Overview
            </Button>
            {state.role === "family" && (
              <>
                <Button plain to="vault">
                  Recipe vault
                </Button>
                <Button plain to="people">
                  Recipients
                </Button>
                <Button plain to="plans">
                  Tiffins
                </Button>
                <Button plain to="send">
                  Send a Meal
                </Button>
              </>
            )}
            <button className="link" onClick={() => task(refresh)}>
              Refresh
            </button>
            <Button plain to="signin">
              Switch demo
            </Button>
            <button
              className="link"
              onClick={() => {
                token = localStorage.token = "";
                set(null);
                go("home");
              }}
            >
              Sign out
            </button>
          </div>
        </aside>
      )}
      {busy && <div className="busy">Loading…</div>}
      {error && (
        <button role="alert" className="error" onClick={() => err("")}>
          {error} · Dismiss
        </button>
      )}
      <main key={p + JSON.stringify(a?.id || "")}>
        {p === "home" ? (
          <Home />
        ) : p === "signin" ? (
          <Sign intent={intent} />
        ) : p === "network" ? (
          <Network />
        ) : (
          state &&
          {
            desk: <Desk />,
            vault: <Vault />,
            detail: <Detail id={a} />,
            edit: <Editor initial={a} />,
            people: <People />,
            send: <Send initial={a} />,
            plans: <Plans />,
            order: <Order id={a} />,
          }[p]
        )}
      </main>
      <footer>
        <div className="row">
          <b>AANGAN by Team Axiom</b>Swiggy’s Food for Thought Challenge 2.0{" "}
          <Button plain to="signin">
            Demo accounts
          </Button>
          <a href="/photos.html" target="_blank" rel="noreferrer">
            Photography credits
          </a>
          <a href="/source.zip">Download source</a>
          {state?.role === "admin" ? (
            <button
              onClick={() =>
                confirm("Erase all demo changes and restore sample data?") &&
                run("reset", {})
              }
            >
              Reset demonstration
            </button>
          ) : (
            <button
              className="link"
              onClick={() => {
                go("signin");
                I("reset");
              }}
            >
              Reset demo
            </button>
          )}
        </div>
        <small>
          Prototype only. Kitchen verification, scores, operational data,
          payments and deliveries are simulated. Taste and allergen-free
          preparation cannot be guaranteed.
        </small>
      </footer>
    </>
  );
}
function Home() {
  return (
    <>
      <section className="hero">
        <div>
          <h1>AANGAN</h1>
          <em>Ghar se dur. Ghar ke pyaar se nahi.</em>
          <p>
            Send a taste of home to someone you love. Share your family recipe
            and a trusted local kitchen will prepare it near them, just the way
            you do.
          </p>
          <div className="row">
            <Button to="send">Send a Meal</Button>
            <Button className="outline" to="vault">
              Create Your Family Recipe Vault
            </Button>
          </div>
        </div>
        <img src={hero} alt="A daughter sharing a bite with her mother" />
      </section>
      <section id="how">
        <div className="title">
          <h2>How It Works</h2>
        </div>
        <div className="grid steps">
          {[
            [
              "Share your recipe",
              "Add the ingredients, the steps and the little details only your family knows.",
            ],
            [
              "Find a local kitchen",
              "We match your recipe with a kitchen near your loved one, based on skill and availability.",
            ],
            [
              "Send a taste of home",
              "Their meal arrives freshly prepared, with a personal note from you.",
            ],
          ].map(([h, p], i) => (
            <div key={h}>
              <i>0{i + 1}</i>
              <div>
                <h3>{h}</h3>
                <p>{p}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section id="story" className="split">
        <img
          src={art("story")}
          alt="Preparing a meal in a sunlit home kitchen"
        />
        <div>
          <small>Our Story</small>
          <h2>What we miss at dinner</h2>
          <p>
            In a Bengaluru hostel, Riya misses the soft potatoes and green
            chilli in her mother’s posto. In Kolkata, Mita still measures the
            poppy seeds by hand.
          </p>
          <p>
            Aangan carries the recipe between their cities. Families keep their
            traditions close, and independent kitchens earn from personal orders
            and regular tiffins.
          </p>
          <Button to="network">Explore the Kitchen Network</Button>
        </div>
      </section>
      <section>
        <small>From the family vault</small>
        <h2>Across India, at the table</h2>
        <div className="grid">
          {[
            ["east", "A Bengali thali"],
            ["north", "Dal and naan"],
            ["south", "Idli and chutney"],
          ].map(([i, n]) => (
            <article key={n}>
              <img src={art(i)} alt={n} />
              <h3>{n}</h3>
            </article>
          ))}
        </div>
      </section>
      <section className="paper">
        <h2>The Weekly Tiffin</h2>
        <p>
          Choose seven meals for the week or thirty for the month. Rotate your
          recipes and adjust upcoming deliveries.
        </p>
        <Button to="plans">Plan a tiffin</Button>
      </section>
    </>
  );
}
function Sign({ intent }) {
  const [d, set] = S({ login: "family" }),
    f = fields(d, set);
  return (
    <section className="split">
      <div>
        <small>Competition demonstration</small>
        <h2>{intent === "reset" ? "Reset demonstration" : "Come on in"}</h2>
        <p>
          {intent === "reset"
            ? "Select Administrator, then Reset demonstration in the footer."
            : intent
              ? "Choose Family to continue."
              : "Follow one order across four roles."}
        </p>
        <div className="row">
          {Object.keys(roles).map((r) => (
            <button key={r} onClick={() => login(r)}>
              {roles[r]}
            </button>
          ))}
        </div>
        <p>
          Start as Mita in Kolkata. Send Aloo Posto to Riya, switch to Kitchen A
          to accept and advance it, then open Recipient for her note and
          feedback.
        </p>
        <details>
          <summary>Sign in with a password</summary>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              login(d.login, d.password);
            }}
          >
            {f("login", "Account")}
            {f("password", "Password", null, "password")}
            <button>Sign in</button>
          </form>
        </details>
      </div>
      <img src={art("signin")} alt="Family gathered around a table" />
    </section>
  );
}
function Network() {
  const [d, set] = S({ city: "Bengaluru" });
  return (
    <section>
      <small>Simulated partner directory · Illustrative photography</small>
      <h2>Kitchen Network</h2>
      {fields(d, set)("city", "Pilot market", [
        "Bengaluru",
        "Pune",
        "Delhi NCR",
      ])}
      <div className="grid">
        {network
          .filter((x) => x.city === d.city && x.active)
          .map((k) => (
            <article key={k.id}>
              <img loading="lazy" src={k.photo} alt="" />
              <h3>{k.name}</h3>
              {Object.entries(k.expert)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3)
                .map((x) => x[0])
                .join(" · ")}
              <p>
                {k.slots.join(" / ")} · {k.capacity} per slot
              </p>
            </article>
          ))}
      </div>
    </section>
  );
}
function Vault() {
  const { recipes, orders } = apiState,
    [d, set] = S({}),
    f = fields(d, set);
  const count = (r) => orders.filter((o) => o.recipe === r.id).length;
  const list = recipes
    .filter(
      (r) =>
        r.name.toLowerCase().includes((d.search || "").toLowerCase()) &&
        ["region", "diet", "category", "requirements"].every(
          (k) => !d[k] || r[k] === d[k],
        ) &&
        (!d.time || r.prep <= d.time),
    )
    .sort((a, b) =>
      d.sort === "Most ordered"
        ? count(b) - count(a)
        : b.added.localeCompare(a.added) || b.id - a.id,
    );
  return (
    <section>
      <small>Private household collection</small>
      <h2>Family Recipe Vault</h2>
      <Button to="edit">Create a new recipe</Button>
      <div className="grid filters">
        {f("search", "Search recipes", null, "search", true)}
        {["region", "diet", "category", "requirements"].map((k) =>
          f(k, k, [
            ["", "All"],
            ...new Set(recipes.map((r) => r[k]).filter(Boolean)),
          ]),
        )}
        {f("time", "Max prep minutes", null, "number", true)}
        {f("sort", "Order by", ["Recently added", "Most ordered"])}
      </div>
      <div className="grid">
        {list.map((r) => (
          <article key={r.id}>
            <button className="tile" onClick={() => go("detail", r.id)}>
              {r.photo ? (
                <img src={r.photo} alt={r.name} />
              ) : (
                <div className="noPhoto">Family recipe</div>
              )}
              <small>
                {r.region} · {r.prep} min prep
              </small>
              <h3>{r.name}</h3>
              {r.photo === art(9) && (
                <small>Ingredient shown · Gram flour</small>
              )}
              {r.photo === art(11) && (
                <small>Illustrative dal photograph</small>
              )}
              {r.diet} · Added {r.added}
            </button>
            <button className="link" onClick={() => go("send", r)}>
              Send this meal
            </button>
          </article>
        ))}
      </div>
      {!list.length && "No recipes found."}
    </section>
  );
}
function Dish({ r }) {
  return (
    <>
      <small>
        {r.region} · {r.category} · Serves {r.servings}
      </small>
      <h2>{r.name}</h2>
      <p>
        {r.prep} min prep · {r.cook} min cooking
      </p>
      <strong>
        {r.diet} {r.requirements} · Allergens: {r.allergy || "Not listed"}
      </strong>
      <p>
        Spice {r.spice} · Texture {r.texture} · Salt {r.salt} · Oil {r.oil}
      </p>
      <ul>
        {r.ingredients.map((x, i) => (
          <li key={i}>{x.join(" · ")}</li>
        ))}
      </ul>
      <ol>
        {r.steps.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ol>
      <div className="paper">
        <h3>Ma's Special Instructions</h3>
        <em>{r.special}</em>
      </div>
    </>
  );
}
function Detail({ id }) {
  const r = apiState.recipes.find((x) => x.id === id);
  return (
    <section className="split">
      {r.photo ? (
        <img src={r.photo} alt={r.name} />
      ) : (
        <div className="noPhoto">Family recipe</div>
      )}
      <div>
        <Dish r={r} />
        <div className="row">
          <button onClick={() => go("send", r)}>Send a Meal</button>
          <button onClick={() => go("edit", r)}>Edit</button>
          <button
            className="outline"
            onClick={() =>
              run("recipe", { ...r, id: null, name: r.name + " copy" }, () =>
                go("vault"),
              )
            }
          >
            Duplicate
          </button>
          <button
            className="link"
            onClick={() =>
              confirm("Remove this recipe?") &&
              run("delete", { id }, () => go("vault"))
            }
          >
            Delete
          </button>
        </div>
      </div>
    </section>
  );
}
function Editor({ initial }) {
  const [d, set] = S(
      initial || {
        ingredients: [["", "", "g"]],
        steps: [""],
        servings: 2,
        diet: "Vegetarian",
        spice: "Mild",
        texture: "Tender",
        salt: "Light",
        oil: "Moderate",
      },
    ),
    f = fields(d, set);
  function repeat(k, empty) {
    return (
      <>
        {d[k].map((x, i) => (
          <div className="repeat" key={i}>
            {[x].flat().map((v, j) => (
              <input
                key={j}
                aria-label={k + " " + i + " " + j}
                required
                value={v}
                placeholder={
                  k === "steps"
                    ? "Step " + (i + 1)
                    : ["Ingredient", "Quantity", "Unit"][j]
                }
                onChange={(e) =>
                  set({
                    ...d,
                    [k]: d[k].map((a, n) =>
                      n !== i
                        ? a
                        : k === "steps"
                          ? e.target.value
                          : a.map((b, m) => (m === j ? e.target.value : b)),
                    ),
                  })
                }
              />
            ))}
            <button
              type="button"
              className="link"
              disabled={d[k].length === 1}
              onClick={() => set({ ...d, [k]: d[k].filter((_, n) => n !== i) })}
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          className="outline"
          onClick={() => set({ ...d, [k]: [...d[k], empty] })}
        >
          Add {k === "steps" ? "step" : "ingredient"}
        </button>
      </>
    );
  }
  return (
    <section className="narrow">
      <small>Private until ordered</small>
      <h2>{initial ? "Edit" : "Create"} a family recipe</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run("recipe", d, (id) => go("detail", id));
        }}
      >
        <div className="grid">
          {f("name", "Recipe name")}
          {f("region", "Regional cuisine")}
          {f("category", "Dish category")}
          {["servings", "prep", "cook"].map((k, i) =>
            f(
              k,
              ["Serving size", "Prep minutes", "Cooking minutes"][i],
              null,
              "number",
              false,
              { min: 1, max: 500 },
            ),
          )}
        </div>
        <h3>Ingredients</h3>
        {repeat("ingredients", ["", "", "g"])}
        <h3>Method</h3>
        {repeat("steps", "")}
        <div className="grid">
          {["spice", "texture", "salt", "oil"].map((k) => f(k, k))}
          {f("diet", "Diet", ["Vegetarian", "Non-vegetarian"])}
          {f("requirements", "Dietary requirements", null, "text", true)}
          {f("allergy", "Allergens", null, "text", true)}
          <Upload {...{ d, set }} k="photo" label="Dish photo" />
        </div>
        {f("special", "Ma's Special Instructions", null, "area", true)}
        <button>Save recipe</button>
      </form>
    </section>
  );
}
function People() {
  const { people, cities, slots, role } = apiState,
    blank = { city: cities[0], window: slots[0] },
    [d, set] = S(role === "family" ? blank : people[0]),
    f = fields(d, set);
  return (
    <section>
      <h2>
        {role === "family" ? "Family & recipients" : "Personal preferences"}
      </h2>
      {role === "family" && (
        <div className="row">
          {people.map((x) => (
            <button key={x.id} onClick={() => set(x)}>
              {x.name} · {x.city}
            </button>
          ))}
          <button onClick={() => set(blank)}>New recipient</button>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run("person", d, () => go("desk"));
        }}
      >
        <div className="grid">
          {f("name")}
          {f("relation", "Relationship")}
          {f("city", "City", cities)}
          {f("address", "Delivery address")}
          {f("window", "Preferred window", slots)}
          {f("diet", "Dietary preferences", null, "text", true)}
          {f("allergy", "Allergies", null, "text", true)}
          {f("notes", "Taste notes", null, "area", true)}
        </div>
        <button>Save preferences</button>
      </form>
    </section>
  );
}
function Send({ initial }) {
  const { recipes, people, slots, today, role } = apiState,
    recipient = role === "recipient";
  const [d, set] = S({
      recipe: recipient ? initial.recipe : initial?.id || recipes[0]?.id,
      recipient: people[0].id,
      day: today,
      slot: people[0].window,
      kind: initial?.planType || "Standard",
      occasion: "Everyday",
      rotation: [],
      message: {},
    }),
    [quote, Q] = S(),
    [msg, M] = S({}),
    [metric, F] = S(0);
  const p = people.find((x) => x.id == d.recipient),
    r = recipes.find((x) => x.id == d.recipe),
    plan = ["Weekly", "Monthly"].includes(d.kind);
  const f = fields(d, (x) => {
    Q(null);
    if (x.recipient != d.recipient)
      x.slot = people.find((y) => y.id == x.recipient).window;
    set(x);
  });
  const body = {
    ...d,
    recipe: +d.recipe,
    recipient: +d.recipient,
    rotation: [+d.recipe, ...d.rotation],
  };
  const match = (kitchen) =>
    run("match", { ...body, kitchen }, (v) =>
      Q({ ...v, kitchen: kitchen || v.options[0].id }),
    );
  const best = quote?.options[0],
    m = quote?.options.find((x) => x.id === quote.kitchen);
  if (!recipient && !r)
    return <Button to="edit">Create your first recipe</Button>;
  return (
    <section>
      <small>Little surprises · {p.city}</small>
      <h2>Send a Meal</h2>
      <div className="split">
        {r?.photo || initial?.photo ? (
          <img
            src={r?.photo || initial?.photo}
            alt={r?.name || initial?.name}
          />
        ) : (
          <div className="noPhoto">Family recipe</div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            match();
          }}
        >
          {recipient ? (
            <h3>{initial.name}</h3>
          ) : (
            f(
              "recipe",
              "Family recipe",
              recipes.map((x) => [x.id, x.name]),
            )
          )}
          {f(
            "recipient",
            "Recipient",
            people.map((x) => [x.id, x.name + " · " + x.city]),
          )}
          <strong>
            {p.address} · {p.diet} · Allergies: {p.allergy || "None listed"}
          </strong>
          <div className="pair">
            {f("day", "First delivery", null, "date", false, { min: today })}
            {f("slot", "Delivery window", slots)}
            {f("kind", "Meal or plan", [
              "Standard",
              "Special",
              "Premium",
              ...(recipient ? [] : ["Weekly", "Monthly"]),
            ])}
            {f("occasion", "Occasion", [
              "Everyday",
              "Birthday",
              "Exam day",
              "Festival",
              "Anniversary",
              "Other",
            ])}
          </div>
          {plan && (
            <>
              <h3>Rotate after {r.name}</h3>
              {recipes
                .filter((x) => x !== r)
                .map((x) => (
                  <label key={x.id}>
                    <input
                      type="checkbox"
                      checked={d.rotation.includes(x.id)}
                      onChange={(e) => {
                        Q(null);
                        set({
                          ...d,
                          rotation: e.target.checked
                            ? [...d.rotation, x.id]
                            : d.rotation.filter((id) => id !== x.id),
                        });
                      }}
                    />
                    {x.name}
                  </label>
                ))}
            </>
          )}
          <button>Match kitchens</button>
        </form>
      </div>
      {quote && (
        <div
          ref={(el) => {
            if (el && !el.dataset.done) {
              el.dataset.done = 1;
              el.scrollIntoView();
            }
          }}
        >
          <small>Simulated compatibility · {p.city}</small>
          <h2>{quote.error || "Kitchen matches"}</h2>
          {!quote.error && (
            <>
              <p>
                {best.name} ranks first for its weighted combination of{" "}
                {r?.region} expertise ({best.values[0]}) and ingredient fit (
                {best.values[1]}), alongside personalisation, reliability and
                distance. Acceptance is pending.
              </p>
              <label>
                Compare kitchens by
                <select value={metric} onChange={(e) => F(+e.target.value)}>
                  {factors.map((n, i) => (
                    <option key={n} value={i}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid">
                {quote.options
                  .filter((x) => x.score)
                  .slice(0, 3)
                  .map((x) => (
                    <article key={x.id}>
                      <img src={x.photo} alt="" />
                      <h3>
                        {x.name} · {x.score.toFixed(2)}
                      </h3>
                      {x.values.map((v, i) => (
                        <div
                          key={i}
                          className={i === metric ? "highlight" : ""}
                        >
                          {factors[i]} · {v}
                          <div className="bar" style={{ width: v + "%" }} />
                        </div>
                      ))}
                      <p>
                        {x.km} km · {x.prep} min prep · {x.minutes} min delivery
                        · {x.left} slots left
                      </p>
                      <button
                        className={x === m ? "" : "outline"}
                        onClick={() => match(x.id)}
                      >
                        {x === m ? "Selected" : "Choose"} · {money(x.price)}
                      </button>
                    </article>
                  ))}
              </div>
            </>
          )}
          <details>
            <summary>Screening results and exclusions</summary>
            {quote.options.map((x) => (
              <p key={x.id}>
                {x.name} — {x.reasons.join(", ") || "Eligible"}
              </p>
            ))}
          </details>
          {!quote.error && (
            <form
              className="paper narrow"
              onSubmit={(e) => {
                e.preventDefault();
                run(
                  "order",
                  {
                    ...body,
                    kitchen: m.id,
                    message: msg,
                    total: quote.total,
                    consent: true,
                  },
                  (id) => go("order", id),
                );
              }}
            >
              <h3>
                {m.name} · {money(m.price)}
              </h3>
              <p>
                Ingredients & preparation ₹{m.food} · Personalisation ₹
                {m.personal} · Delivery ₹{m.delivery} · Support ₹{m.support} ·
                Platform ₹{m.price - m.delivery - m.payout - m.support}
              </p>
              {plan && (
                <p>
                  First meal shown. {d.kind === "Weekly" ? 7 : 30} daily
                  deliveries, repeating your selection. We’ll prioritise this
                  kitchen when eligible.
                </p>
              )}
              <h2>A Note from Home</h2>
              {fields(msg, M)("text", "Personal message", null, "area", true)}
              {fields(msg, M)(
                "gift",
                "Gifting preferences",
                null,
                "text",
                true,
              )}
              <Upload d={msg} set={M} k="audio" label="Voice recording" />
              <Upload d={msg} set={M} k="image" label="Handwritten note" />
              <label>
                <input type="checkbox" required /> Share cooking details with
                the assigned kitchen and any replacement kitchen. This is a
                simulation.
              </label>
              <button>Confirm simulated payment · {money(quote.total)}</button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
function Plans() {
  const { plans, orders, recipes } = apiState;
  return (
    <section>
      <h2>The Weekly Tiffin</h2>
      <div className="row">
        {["Weekly", "Monthly"].map((x) => (
          <button key={x} onClick={() => go("send", { planType: x })}>
            {x} · {x === "Weekly" ? 7 : 30} meals
          </button>
        ))}
      </div>
      {!plans.length && (
        <p>No tiffins yet. Pick a plan to build your rotation.</p>
      )}
      {plans.map((p) => (
        <div key={p.id}>
          <h3>
            Plan {p.id} · {orders.filter((x) => x.plan === p.id).length} meals ·{" "}
            {p.status} · {money(p.price)}
          </h3>
          {["Active", "Paused"].includes(p.status) &&
            [p.status === "Active" ? "Paused" : "Active", "Cancelled"].map(
              (x, i) => (
                <button
                  key={x}
                  onClick={() =>
                    confirm("Set plan to " + x + "?") &&
                    run("plan", { id: p.id, status: x })
                  }
                >
                  {i ? "Cancel" : x === "Active" ? "Resume" : "Pause"}
                </button>
              ),
            )}
          <div className="calendar">
            {orders
              .filter((o) => o.plan === p.id)
              .reverse()
              .map((o) => (
                <div key={o.id}>
                  <small>
                    {new Date(o.day + "T12:00").toLocaleDateString("en-IN", {
                      weekday: "short",
                      day: "numeric",
                      month: "short",
                    })}
                  </small>
                  <button className="link" onClick={() => go("order", o.id)}>
                    {o.name}
                  </button>
                  {o.slot}
                  {o.status === 1 && (
                    <select
                      aria-label="Change meal"
                      value={o.recipe}
                      onChange={(e) =>
                        confirm("Change meal and recalculate the price?") &&
                        run("change", { id: o.id, recipe: +e.target.value })
                      }
                    >
                      {recipes.map((x) => (
                        <option key={x.id} value={x.id}>
                          {x.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              ))}
          </div>
        </div>
      ))}
    </section>
  );
}
function List({ orders }) {
  return orders.length ? (
    orders.map((o) => (
      <button className="line" key={o.id} onClick={() => go("order", o.id)}>
        <span>
          #{o.id} · {o.name}
          <br />
          {o.day} · {o.slot}
        </span>
        <span>
          {o.partner || "Needs reassignment"}
          <br />
          {o.planStatus || o.occasion}
        </span>
        <strong>
          {statuses[o.status] || "Cancelled"}
          {o.pending ? " · Approval requested" : ""}
        </strong>
      </button>
    ))
  ) : (
    <p>No meals here yet.</p>
  );
}
function Desk() {
  const { role, orders, people, recipes, k } = apiState,
    family = role === "family";
  if (role === "admin") return <Admin />;
  return (
    <section>
      {k ? (
        <>
          <small>Kitchen partner · {k.city}</small>
          <h2>{k.name}</h2>
          <Kitchen />
        </>
      ) : (
        <div className="split">
          <div>
            <small>
              {family ? "Kolkata · Family" : "Bengaluru · Recipient"}
            </small>
            <h2>Welcome, {family ? "Mita" : people[0].name}</h2>
            {family ? (
              <>
                <p>
                  {recipes.length} private recipes for{" "}
                  {people.map((x) => x.name).join(", ")}.
                </p>
                <div className="row">
                  <Button to="send">Send a Meal</Button>
                  <Button className="outline" to="edit">
                    Create a recipe
                  </Button>
                </div>
                <Button plain to="plans">
                  {apiState.plans.length} tiffin plans · Manage subscriptions
                </Button>
              </>
            ) : (
              <p>Open a meal to read your note from home.</p>
            )}
          </div>
          <img src={art(family ? "family" : "recipient")} alt="" />
        </div>
      )}
      <h3>{k ? "Incoming & scheduled preparations" : "Upcoming meals"}</h3>
      <List orders={orders.filter((x) => x.status >= 0 && x.status < 7)} />
      <h3>Past orders</h3>
      <List orders={orders.filter((x) => x.status === 7 || x.status < 0)} />
      {family && (
        <>
          <h3>Saved recipes</h3>
          <div className="row">
            {recipes.map((x) => (
              <button
                className="link"
                key={x.id}
                onClick={() => go("detail", x.id)}
              >
                {x.name}
              </button>
            ))}
          </div>
          <h3>Notes from home</h3>
          {orders
            .filter((x) => x.message.text)
            .slice(0, 3)
            .map((x) => (
              <p key={x.id}>{x.message.text}</p>
            ))}
        </>
      )}
      {!family && !k && <People />}
    </section>
  );
}
function Kitchen() {
  const { k, orders, slots } = apiState,
    [d, set] = S(k),
    [item, A] = S("");
  E(() => set(k), [k]);
  const done = orders.filter((o) => o.status === 7);
  return (
    <details>
      <summary>
        Inventory, capacity & performance · {done.length} fulfilled ·{" "}
        {money(done.reduce((a, b) => a + b.payout, 0))} earned
      </summary>
      <p>
        Expertise ·{" "}
        {Object.entries(k.expert)
          .map((x) => x.join(" "))
          .join(" / ")}
      </p>
      {fields(d, set)("capacity", "Meals per slot", null, "number")}
      {slots.map((s) => (
        <label key={s}>
          <input
            type="checkbox"
            checked={d.slots.includes(s)}
            onChange={(e) =>
              set({
                ...d,
                slots: e.target.checked
                  ? [...d.slots, s]
                  : d.slots.filter((x) => x !== s),
              })
            }
          />
          {s}
        </label>
      ))}
      <div className="grid filters">
        {Object.entries(d.stock).map(([n, v]) => (
          <label key={n}>
            {n}
            <select
              value={v}
              onChange={(e) =>
                set({ ...d, stock: { ...d.stock, [n]: +e.target.value } })
              }
            >
              {[100, 50, 25, 0].map((x) => (
                <option key={x} value={x}>
                  {x ? x + "% fit" : "Unavailable"}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <input
        placeholder="Additional ingredient"
        value={item}
        onChange={(e) => A(e.target.value)}
      />
      <button
        onClick={() =>
          run(
            "capacity",
            { ...d, stock: item ? { ...d.stock, [item]: 100 } : d.stock },
            () => {
              A("");
              set(apiState.k);
              go("desk");
            },
          )
        }
      >
        Confirm capacity & inventory
      </button>
      <h3>Customer feedback</h3>
      {done
        .filter((o) => o.feedback)
        .map((o) => (
          <p key={o.id}>
            {o.name} · {o.fidelity}% fidelity · {o.feedback.comment}
          </p>
        ))}
    </details>
  );
}
function Route({ o }) {
  const ref = useRef();
  E(() => {
    if (!o.location) return;
    const a = JSON.parse(o.location),
      b = o.person.point,
      map = L.map(ref.current, {
        scrollWheelZoom: false,
        maxZoom: 15,
      }).fitBounds([a, b], { padding: [55, 55] });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "© OpenStreetMap contributors",
    }).addTo(map);
    const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.003];
    L.polyline([a, mid, b], { color: "#B55725" }).addTo(map);
    [a, b].forEach((p, i) =>
      L.circleMarker(p, { color: "#526235" })
        .bindTooltip(i ? "Home" : "Kitchen", {
          permanent: true,
          direction: i ? "bottom" : "top",
        })
        .addTo(map),
    );
    const dot = L.circleMarker(o.status === 7 ? b : a, {
      radius: 6,
      fillOpacity: 1,
      color: "#321D11",
    }).addTo(map);
    let t = 0;
    const timer = setInterval(() => {
      if (o.status !== 6) return;
      t = (t + 0.01) % 2;
      let u = t < 1 ? a : mid,
        v = t < 1 ? mid : b;
      dot.setLatLng(u.map((x, i) => x + (v[i] - x) * (t % 1)));
    }, 100);
    return () => {
      clearInterval(timer);
      map.remove();
    };
  }, [o.status, o.id]);
  return (
    <>
      <small>Simulated delivery · fictional route</small>
      <div ref={ref} style={{ height: 280 }} />
    </>
  );
}
function Order({ id }) {
  const { role, orders } = apiState,
    o = orders.find((x) => x.id === id),
    [d, set] = S({ ratings: Array(6).fill(5) }),
    f = fields(d, set);
  if (!o) return <Button to="desk">Return to dashboard</Button>;
  const k = role === "kitchen",
    rec = role === "recipient",
    admin = role === "admin",
    s = o.status,
    msg = o.message;
  const ask = (action, key) => {
    let v = prompt("Enter " + key);
    if (v)
      run(action, { id, [key]: v }, () => {
        if (k && action === "reject") go("desk");
      });
  };
  return (
    <section>
      <small>
        Order #{id} · {o.kind} · {o.occasion} · {o.planStatus}
      </small>
      <h2>{o.name}</h2>
      <p>
        {o.day} · {o.slot} · {o.partner || "Awaiting reassignment"} ·{" "}
        {k ? "Payout " + money(o.payout) : money(o.price)} · Simulated
      </p>
      {o.person && (
        <p>
          {o.person.name} · {o.person.address}, {o.person.city}
        </p>
      )}
      <div className="split">
        <div>
          <h3>{statuses[s] || "Cancelled"}</h3>
          {o.pending && (
            <div className="paper">
              Requested change: {o.pending.join(" → ")}
              {role === "family" &&
                [true, false].map((b) => (
                  <button
                    key={String(b)}
                    onClick={() => run("decide", { id, approve: b })}
                  >
                    {b ? "Approve" : "Decline"}
                  </button>
                ))}
            </div>
          )}
          {o.changes?.map((x) => (
            <p key={x}>Approved: {x}</p>
          ))}
          {(k || admin) && s >= 0 && s < 7 && (
            <div className="row">
              {s > 0 && (
                <button
                  disabled={!!o.pending}
                  onClick={() => run("advance", { id, status: s })}
                >
                  {
                    [
                      "",
                      "Accept recipe",
                      "Confirm ingredients",
                      "Start preparation",
                      "Mark ready",
                      "Out for delivery",
                      "Mark delivered",
                    ][s]
                  }
                </button>
              )}
              {s <= 2 && (
                <button
                  className="outline"
                  onClick={() => ask("reject", "reason")}
                >
                  {admin ? "Reassign" : "Reject recipe"}
                </button>
              )}
              {admin && (
                <button onClick={() => run("cancel", { id })}>
                  Cancel order
                </button>
              )}
            </div>
          )}
          {s >= 0 && (
            <ol className="timeline">
              {statuses.map((x, i) => (
                <li key={x} className={i <= s ? "done" : ""}>
                  {x}
                </li>
              ))}
            </ol>
          )}
          {o.exceptions?.map((x, i) => (
            <p key={i}>{x.note}</p>
          ))}
          {o.history
            ?.filter((x) => x.note)
            .map((x) => (
              <p key={x.id}>{x.note}</p>
            ))}
          {msg && o.location && <Route o={o} />}
          {rec && s === 7 && (
            <button onClick={() => go("send", { ...o, reorder: true })}>
              Reorder meal
            </button>
          )}
        </div>
        <div>
          {k && (
            <>
              <strong>
                Ready by {o.slot.startsWith("Lunch") ? "11:45" : "18:45"} ·{" "}
                {o.warnings.join(" · ")} · {o.gift}
              </strong>
              {s > 0 && s <= 2 && !o.pending && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run("substitute", {
                      id,
                      item: d.item || o.dish.ingredients[0][0],
                      replacement: d.replacement,
                    });
                  }}
                >
                  {f(
                    "item",
                    "Ingredient",
                    o.dish.ingredients.map((x) => x[0]),
                  )}
                  {f("replacement", "Proposed replacement")}
                  <button>Request substitution</button>
                </form>
              )}
              <Dish r={o.dish} />
            </>
          )}
          {msg && (
            <>
              {o.photo && <img src={o.photo} alt={o.name} />}
              <div className="paper letter">
                <small>A Note from Home</small>
                <p>{msg.text || "With love, from home."}</p>
                {msg.image && <img src={msg.image} />}{" "}
                {msg.audio && <audio controls src={msg.audio} />} {msg.gift}
              </div>
            </>
          )}
          {o.feedback ? (
            <>
              <h3>Recipe fidelity · {o.fidelity}%</h3>
              <p>{o.feedback.comment}</p>
              {rate.map((n, i) => (
                <div key={n}>
                  {n} · {o.feedback.ratings[i]}/5
                </div>
              ))}
            </>
          ) : (
            rec &&
            s === 7 && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run("feedback", { id, ...d });
                }}
              >
                <h3>How close to home?</h3>
                {rate.map((n, i) => (
                  <label key={n}>
                    {n}
                    <select
                      value={d.ratings[i]}
                      onChange={(e) =>
                        set({
                          ...d,
                          ratings: d.ratings.map((v, j) =>
                            i === j ? +e.target.value : v,
                          ),
                        })
                      }
                    >
                      {[1, 2, 3, 4, 5].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                ))}
                {f("comment", "Suggestions", null, "area", true)}
                <button>Submit feedback</button>
              </form>
            )
          )}
          {o.concern ? (
            <p>
              Safety review · {o.concern} · {o.resolution || "Pending"}
              {admin && !o.resolution && (
                <button onClick={() => ask("resolve", "resolution")}>
                  Resolve
                </button>
              )}
            </p>
          ) : (
            rec && (
              <button className="link" onClick={() => ask("report", "concern")}>
                Report a food safety concern
              </button>
            )
          )}
        </div>
      </div>
    </section>
  );
}
const sum = (a, f) => a.reduce((t, x) => t + f(x), 0),
  avg = (a, f) => (sum(a, f) / (a.length || 1)).toFixed(1),
  con = (x) => x.price - x.payout - x.delivery - x.support;
function Plot({ title, items, group, value = () => 1 }) {
  const ref = useRef();
  E(() => {
    const labels = [...new Set(items.map(group))].sort(),
      chart = new Chart(ref.current, {
        type: "bar",
        data: {
          labels,
          datasets: [
            {
              label: title,
              data: labels.map((l) =>
                sum(
                  items.filter((x) => group(x) === l),
                  value,
                ),
              ),
              backgroundColor: ["#B55725", "#77854B"],
            },
          ],
        },
        options: { plugins: { legend: { display: false } } },
      });
    return () => chart.destroy();
  });
  return (
    <div>
      <h3>{title}</h3>
      <canvas ref={ref} />
    </div>
  );
}
function Admin() {
  const { orders, plans, counts } = apiState,
    done = orders.filter((x) => x.status === 7),
    live = orders.filter((x) => x.status >= 0 && x.status < 7),
    month = (x) => x.day.slice(0, 7);
  const [d, set] = S({
      price: 179,
      payout: 105,
      delivery: 30,
      support: 12,
      adoption: 0.5,
      frequency: 24,
    }),
    f = fields(d, set),
    annual = Math.round(((4026000 * d.adoption) / 100) * d.frequency);
  const buyers = [...new Set(done.map((x) => x.family))];
  return (
    <section>
      <small>
        Administration · simulated data · financial totals for delivered meals
      </small>
      <h2>Platform overview</h2>
      <div className="grid filters">
        {Object.entries({
          "Registered families": counts[0],
          Recipients: counts[1],
          "Verified kitchens": network.filter((x) => x.active).length,
          "Active orders": live.length,
          Completed: done.length,
          Cancelled: orders.length - live.length - done.length,
          "Active plans": plans.filter((x) => x.status === "Active").length,
          "Gross order value": money(sum(done, (x) => x.price)),
          Payouts: money(sum(done, (x) => x.payout)),
          "Variable operating costs": money(
            sum(done, (x) => x.support + x.delivery),
          ),
          Contribution: money(sum(done, con)),
          "Mean KCS": avg(done, (x) => x.score),
          "Mean fidelity":
            avg(
              done.filter((x) => x.feedback),
              (x) => x.fidelity,
            ) + "%",
          Repeat:
            avg(buyers, (i) =>
              done.filter((x) => x.family === i).length > 1 ? 100 : 0,
            ) + "%",
          "On time": avg(done, (x) => (x.ontime ? 100 : 0)) + "%",
        }).map(([a, b]) => (
          <article key={a}>
            {a}
            <h3>{b}</h3>
          </article>
        ))}
      </div>
      <div className="grid charts">
        <Plot title="Orders by city" items={orders} group={(x) => x.city} />
        <Plot title="Regional recipes" items={orders} group={(x) => x.region} />
        <Plot
          title="Gross value ₹"
          items={done}
          group={month}
          value={(x) => x.price}
        />
        <Plot title="Contribution ₹" items={done} group={month} value={con} />
        <Plot
          title="Order status"
          items={orders}
          group={(x) => statuses[x.status] || "Cancelled"}
        />
        <Plot
          title="New plans"
          items={plans}
          group={(x) => x.created.slice(0, 7)}
        />
      </div>
      <details>
        <summary>Illustrative unit economics & adoption</summary>
        <div className="grid">
          {["price", "payout", "delivery", "support", "frequency"].map((k) =>
            f(k, k, null, "number"),
          )}
          {f("adoption", "Adoption (%)", [
            [0.25, "Conservative · 0.25"],
            [0.5, "Moderate · 0.50"],
            [1, "Optimistic · 1.00"],
          ])}
        </div>
        <p>
          Contribution {money(con(d))} ·{" "}
          {((100 * con(d)) / (d.price || 1)).toFixed(1)}% margin
        </p>
        Historical baseline of 40.26 lakh students · {annual} annual orders ·{" "}
        {money(annual * d.price)} gross value · {money(annual * con(d))}{" "}
        contribution
      </details>
      <details>
        <summary>Kitchen performance & simulated verification</summary>
        {network.map((x) => {
          let a = done.filter((y) => y.kitchen === x.id);
          return (
            <div className="row" key={x.id}>
              {x.name} · {x.city} · {a.length} delivered ·{" "}
              {money(sum(a, (y) => y.payout))} paid
              <button
                className="link"
                onClick={() => run("verify", { id: x.id })}
              >
                {x.active ? "Suspend" : "Verify"}
              </button>
            </div>
          );
        })}
      </details>
      <details open>
        <summary>Safety reviews & exceptions</summary>
        <List
          orders={orders.filter(
            (x) =>
              x.concern ||
              x.status === 0 ||
              (x.exceptions?.length && x.status > 0 && x.status < 7),
          )}
        />
      </details>
      <details>
        <summary>Active orders</summary>
        <List orders={live} />
      </details>
      <details>
        <summary>Customer feedback</summary>
        <List orders={done.filter((x) => x.feedback)} />
      </details>
    </section>
  );
}
createRoot(document.querySelector("#root")).render(<App />);
