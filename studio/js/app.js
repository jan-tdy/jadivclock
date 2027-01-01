// The designer's user interface.
"use strict";

(() => {
  const STORE = "jadivclock-studio";
  const ENTITIES = "jadivclock-studio-entities";
  const $ = (id) => document.getElementById(id);

  const h = (tag, attrs = {}, ...children) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith("on")) e[k] = v;
      else if (k === "class") e.className = v;
      else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
    }
    e.append(...children.flat().filter((c) => c != null && c !== false));
    return e;
  };

  // storage can be unavailable (private mode, file://)
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* not persisted */ } },
  };

  let state = JC.defaultState();
  try {
    const saved = store.get(STORE);
    if (saved) state = JC.normalize(JSON.parse(saved));
  } catch { /* start fresh */ }

  const view = { page: "home", orientation: "both", open: new Set(["start", "lights"]) };

  // ------------------------------------------------------------------ preview --

  const ctx = {
    go(page) {
      if (page === "flashlight") return;
      view.page = page;
      renderPreview();
    },
    // dragging one home card onto another
    swap(from, to) {
      const land = this.land, mode = land ? "land" : "port";
      const tiles = JC.homeTiles(state, mode);
      if (from === to || !(from >= 0 && from < tiles.length)) return;
      [tiles[from], tiles[to]] = [tiles[to], tiles[from]];
      state.layout[`home_${mode}`] = tiles;
      changed(true);
    },
  };

  function renderPreview() {
    const pages = JC.previewPages(state);
    // the gear opens Settings even when it is not listed as a page
    if (view.page === "settings" && !pages.some(([k]) => k === "settings")) pages.push(["settings", "Settings"]);
    if (!pages.some(([k]) => k === view.page)) view.page = "home";
    const select = $("page");
    select.textContent = "";
    for (const [k, title] of pages) select.append(h("option", { value: k, selected: k === view.page }, title));
    for (const [mode, land] of [["land", true], ["port", false]]) {
      const frame = $(`frame-${mode}`);
      frame.hidden = !(view.orientation === "both" || view.orientation === mode);
      if (frame.hidden) continue;
      const screen = frame.querySelector(".screen"), fit = frame.querySelector(".fit-box");
      // shrink to the column on narrow windows
      const width = land ? 480 : 320, height = land ? 320 : 480;
      const avail = $("frames").clientWidth - 24;
      const k = Math.min(1, avail > 0 ? avail / width : 1);
      fit.style.width = width * k + "px";
      fit.style.height = height * k + "px";
      screen.style.transform = `scale(${k})`;
      JC.renderScreen(screen, state, view.page, land, { ...ctx, swap: (a, b) => ctx.swap.call({ land }, a, b) });
    }
  }

  // -------------------------------------------------------------------- forms --

  function suggestions(domains) {
    const id = "dl-" + domains.join("-");
    if (!$(id)) {
      const all = (store.get(ENTITIES) || "").split(/[\s,]+/).filter((e) => domains.includes(e.split(".")[0]));
      document.body.append(h("datalist", { id }, all.map((e) => h("option", { value: e }))));
    }
    return id;
  }

  function field(f, obj, rerender) {
    if (f.show && !f.show(obj)) return null;
    const set = (v, structural) => {
      obj[f.key] = v;
      changed(structural || rerender);
    };
    const wrap = (control, cls = "") =>
      h("label", { class: "field " + cls }, h("span", {}, f.label), control, f.hint ? h("small", {}, f.hint) : null);
    if (f.type === "check")
      return h("label", { class: "check" },
        h("input", { type: "checkbox", checked: obj[f.key], onchange: (e) => set(e.target.checked) }), h("span", {}, f.label));
    if (f.type === "select")
      return wrap(h("select", { onchange: (e) => set(e.target.value, true) },
        f.options.map(([v, t]) => h("option", { value: v, selected: v === obj[f.key] }, t))));
    if (f.type === "color")
      return wrap(h("input", { type: "color", value: obj[f.key], oninput: (e) => set(e.target.value) }), "narrow");
    if (f.type === "number")
      return wrap(h("input", { type: "number", value: obj[f.key], min: f.min, max: f.max, step: "any",
        oninput: (e) => set(e.target.value === "" ? f.def : Number(e.target.value)) }), "narrow");
    const attrs = { type: "text", value: obj[f.key], spellcheck: "false", autocomplete: "off",
                    oninput: (e) => set(e.target.value) };
    if (f.type === "entity") {
      attrs.placeholder = `${f.domains[0]}.…`;
      attrs.list = suggestions(f.domains);
    }
    if (f.type === "url") attrs.placeholder = "https://…";
    return wrap(h("input", attrs), f.type === "url" || f.type === "scripts" || f.wide ? "wide" : "");
  }

  const section = (id, title, body, head = null) => {
    const d = h("details", { class: "card", open: view.open.has(id), "data-id": id },
      h("summary", {}, h("span", { class: "title" }, title), head), body);
    d.ontoggle = () => (d.open ? view.open.add(id) : view.open.delete(id));
    return d;
  };

  function listEditor(featureId, list) {
    const items = state.features[featureId][list.key];
    const move = (i, by) => {
      const [it] = items.splice(i, 1);
      items.splice(i + by, 0, it);
      changed(true);
    };
    return h("div", { class: "list" },
      h("h4", {}, `${list.title} (${items.length}/${list.max})`),
      items.map((item, i) => h("div", { class: "item" },
        h("div", { class: "fields" }, list.item.map((f) => field(f, item, false))),
        h("div", { class: "tools" },
          h("button", { type: "button", title: "Move up", disabled: i === 0, onclick: () => move(i, -1) }, "↑"),
          h("button", { type: "button", title: "Move down", disabled: i === items.length - 1, onclick: () => move(i, 1) }, "↓"),
          h("button", { type: "button", title: "Remove", onclick: () => { items.splice(i, 1); changed(true); } }, "✕")))),
      h("button", { type: "button", class: "add", disabled: items.length >= list.max,
        onclick: () => { items.push(JC.newItem(list.item)); changed(true); } }, "+ Add"));
  }

  function featureCard(f) {
    const v = state.features[f.id];
    const toggle = h("input", { type: "checkbox", class: "switch", checked: v.on, title: "Include this feature",
      onclick: (e) => e.stopPropagation(),
      onchange: (e) => {
        v.on = e.target.checked;
        if (v.on) {
          view.open.add(f.id);
          // one empty row to fill in
          const first = (f.lists || [])[0];
          if (first && !v[first.key].length) v[first.key].push(JC.newItem(first.item));
        }
        changed(true);
      } });
    const body = h("div", { class: "body" }, h("p", { class: "blurb" }, f.blurb));
    if (v.on) {
      if (f.fields) body.append(h("div", { class: "fields" }, f.fields.map((x) => field(x, v, false)).filter(Boolean)));
      for (const l of f.lists || []) body.append(listEditor(f.id, l));
    }
    return section(f.id, f.title, body, toggle);
  }

  function orderEditor(key, choices, current, max, auto) {
    const explicit = state.layout[key].length > 0;
    const save = (list) => {
      state.layout[key] = list;
      changed(true);
    };
    const names = new Map(choices);
    const autoBox = h("label", { class: "check" },
      h("input", { type: "checkbox", checked: !explicit, disabled: !auto().length,
        onchange: (e) => save(e.target.checked ? [] : auto()) }),
      h("span", {}, "Arrange automatically"));
    let dragged = null;
    const rows = current.map((k, i) => h("li", {
      draggable: true,
      ondragstart: (e) => { dragged = i; e.dataTransfer.setData("text/plain", String(i)); },
      ondragover: (e) => e.preventDefault(),
      ondrop: (e) => {
        e.preventDefault();
        if (dragged == null) return;
        const list = [...current];
        const [it] = list.splice(dragged, 1);
        list.splice(i, 0, it);
        save(list);
      },
    },
      h("span", { class: "grip" }, "⠿"), h("span", { class: "grow" }, names.get(k) || k),
      h("button", { type: "button", title: "Earlier", disabled: i === 0,
        onclick: () => { const l = [...current]; [l[i - 1], l[i]] = [l[i], l[i - 1]]; save(l); } }, "↑"),
      h("button", { type: "button", title: "Later", disabled: i === current.length - 1,
        onclick: () => { const l = [...current]; [l[i + 1], l[i]] = [l[i], l[i + 1]]; save(l); } }, "↓"),
      h("button", { type: "button", title: "Remove", disabled: current.length === 1,
        onclick: () => save(current.filter((_, j) => j !== i)) }, "✕")));
    const rest = choices.filter(([k]) => !current.includes(k));
    const adder = h("select", {
      disabled: current.length >= max || !rest.length,
      onchange: (e) => e.target.value && save([...current, e.target.value]),
    }, h("option", { value: "" }, current.length >= max ? `Full (${max})` : "+ Add…"),
       rest.map(([k, t]) => h("option", { value: k }, t)));
    return h("div", {}, autoBox, h("ol", { class: "order" }, rows), adder);
  }

  function layoutCard() {
    const apps = JC.apps(state).map((a) => [a.key, a.label]);
    const tiles = JC.tileChoices(state);
    const column = (title, mode) => h("div", {},
      h("h4", {}, title),
      h("p", { class: "blurb" }, "Cards"),
      orderEditor(`home_${mode}`, tiles, JC.homeTiles(state, mode), JC.MAX_TILES, () => JC.autoTiles(state)),
      h("p", { class: "blurb" }, "Bottom bar (an “Apps” button is always added)"),
      orderEditor(`dock_${mode}`, apps, JC.homeDock(state, mode), JC.MAX_DOCK[mode], () => JC.autoDock(state, mode)));
    return section("layout", "Home screen", h("div", { class: "body" },
      h("p", { class: "blurb" }, "Up to six cards; they always fill the screen. You can also drag cards in the preview."),
      h("div", { class: "columns" }, column("Landscape", "land"), column("Portrait", "port"))));
  }

  function deviceCard() {
    const entities = h("textarea", { rows: 4, spellcheck: "false", placeholder: "light.kitchen\nsensor.outdoor_temperature\n…",
      onchange: (e) => {
        store.set(ENTITIES, e.target.value);
        document.querySelectorAll("datalist").forEach((d) => d.remove());
        renderForm();
      } }, store.get(ENTITIES) || "");
    return section("device", "Device", h("div", { class: "body" },
      h("div", { class: "fields" }, JC.DEVICE_FIELDS.map((f) => field(f, state.device, false))),
      h("h4", {}, "Hardware: Elecrow CrowPanel Advance 3.5″ (ESP32-S3, ILI9488)"),
      h("div", { class: "fields" }, JC.HARDWARE_FIELDS.map((f) => field(f, state.hardware, false))),
      h("h4", {}, "Entity suggestions (optional)"),
      h("p", { class: "blurb" }, "Paste your entity ids to get auto-completion. In Home Assistant: Developer tools → Template:"),
      h("code", { class: "copy" }, "{{ states | map(attribute='entity_id') | join('\\n') }}"),
      h("p", { class: "blurb" }, "The list stays in this browser and is not written into any file."),
      entities));
  }

  function renderForm() {
    const form = $("form");
    const scroll = form.scrollTop, y = window.scrollY;
    const active = document.activeElement;
    const focus = active && form.contains(active) ? [...form.querySelectorAll("input,select,textarea,button")].indexOf(active) : -1;
    form.textContent = "";
    form.append(deviceCard(), ...JC.FEATURES.map(featureCard), layoutCard());
    form.scrollTop = scroll;
    window.scrollTo(0, y);
    if (focus >= 0) form.querySelectorAll("input,select,textarea,button")[focus]?.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------- export --

  function renderExport() {
    const errors = JC.validate(state);
    const list = $("errors");
    list.textContent = "";
    list.hidden = !errors.length;
    for (const e of errors) list.append(h("li", {}, e));
    $("download-yaml").disabled = $("copy-yaml").disabled = errors.length > 0;
    $("yaml").textContent = JC.yaml(state);
    $("secrets").textContent = JC.secretsTemplate(state);
    if (document.activeElement !== $("ref")) $("ref").value = state.ref;
  }

  function changed(structural) {
    store.set(STORE, JSON.stringify(state));
    if (structural) renderForm();
    renderPreview();
    renderExport();
  }

  const save = (name, content, type) => {
    const a = h("a", { href: URL.createObjectURL(new Blob([content], { type })), download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const fileName = () => JC.clean(state.device.name).replace(/[^a-z0-9-]/g, "") || "jadivclock";

  const replace = (next) => {
    state = next;
    view.page = "home";
    changed(true);
  };

  $("form").onsubmit = (e) => e.preventDefault();
  $("ref").oninput = (e) => {
    const v = e.target.value.trim();
    const ok = /^[\w./-]+$/.test(v);
    e.target.setAttribute("aria-invalid", String(!ok));
    if (!ok) return;
    state.ref = v;
    changed(false);
  };
  $("ref").onchange = (e) => {
    e.target.removeAttribute("aria-invalid");
    e.target.value = state.ref;
  };
  $("download-yaml").onclick = () => save(`${fileName()}.yaml`, JC.yaml(state), "application/yaml");
  $("copy-yaml").onclick = async (e) => {
    try {
      await navigator.clipboard.writeText(JC.yaml(state));
      e.target.textContent = "Copied";
    } catch {
      e.target.textContent = "Copy failed";
    }
    setTimeout(() => (e.target.textContent = "Copy YAML"), 1500);
  };
  $("save-settings").onclick = () => save(`${fileName()}.studio.json`, JSON.stringify(state, null, 2) + "\n", "application/json");
  $("open-file").onclick = () => $("file").click();
  $("file").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("The file is too large to be a settings file.");
      replace(JC.parseFile(await file.text()));
    } catch (err) {
      alert(err.message);
    }
  };
  $("preset").onchange = (e) => {
    const name = e.target.value;
    e.target.value = "";
    if (!name) return;
    if (!confirm("Replace everything you have entered?")) return;
    replace(name === "empty" ? JC.defaultState() : JC.normalize(JC.PRESETS[name]));
  };
  $("page").onchange = (e) => ctx.go(e.target.value);
  document.querySelectorAll("[name=orientation]").forEach((r) => {
    r.onchange = () => {
      view.orientation = r.value;
      renderPreview();
    };
  });
  window.addEventListener("resize", renderPreview);
  document.fonts?.ready.then(renderPreview);

  renderForm();
  renderPreview();
  renderExport();
})();
