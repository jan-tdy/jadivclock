// What can be configured, the defaults and the validation rules.
"use strict";

const JC = (window.JC = window.JC || {});

// The release of jan-tdy/jadivclock the generated YAML is pinned to.
JC.FIRMWARE_REF = "v3.0.0";
JC.REPO_URL = "https://github.com/jan-tdy/jadivclock";
JC.FORMAT_VERSION = 1;

JC.DEVICE_FIELDS = [
  { key: "name", label: "Device name", type: "name", def: "jadivclock", hint: "lowercase letters, digits and hyphens" },
  { key: "friendly_name", label: "Friendly name", type: "text", def: "JadivClock" },
  { key: "timezone", label: "Time zone", type: "text", def: "Europe/Berlin", hint: "IANA name, e.g. America/New_York" },
  { key: "greeting", label: "Greeting", type: "text", def: "Hello", hint: "home screen header" },
  { key: "user_name", label: "Your name", type: "text", def: "" },
  { key: "ui_default_mode", label: "Orientation at first boot", type: "select", def: "dashboard",
    options: [["dashboard", "Landscape 480×320"], ["phone", "Portrait (phone) 320×480"]] },
  { key: "accent", label: "Accent colour", type: "color", def: "#ff8a00" },
  { key: "idle_return_seconds", label: "Landscape: back to home after (s)", type: "number", def: 20, min: 0, max: 3600, hint: "0 = never" },
  { key: "night_enabled", label: "Night clock", type: "check", def: true },
  { key: "night_from", label: "Night from (hour)", type: "number", def: 22, min: 0, max: 23 },
  { key: "night_to", label: "Night to (hour)", type: "number", def: 7, min: 0, max: 23 },
];

JC.HARDWARE_FIELDS = [
  { key: "touch_address", label: "Touch I²C address", type: "select", def: "0x5D", options: [["0x5D", "0x5D"], ["0x14", "0x14"]],
    hint: "varies by unit, see the i2c scan in the boot log" },
  { key: "panel_gamma", label: "Panel gamma", type: "select", def: "1",
    options: [["1", "Elecrow (recommended)"], ["0", "ESPHome stock"]] },
];

const entity = (key, label, domains, extra = {}) => ({ key, label, type: "entity", domains, def: "", ...extra });
const text = (key, label, def = "", extra = {}) => ({ key, label, type: "text", def, ...extra });

// Every optional package. `list` = repeated items, `fields` = single settings.
JC.FEATURES = [
  {
    id: "lights", title: "Lights", blurb: "Home cards, popup and a page with brightness and colour temperature.",
    lists: [{ key: "items", title: "Lights", max: 8, item: [
      text("name", "Name", "Light", { required: true }),
      entity("entity", "Entity", ["light"], { required: true }),
      { key: "color_temp", label: "Colour temperature", type: "check", def: true },
    ] }],
  },
  {
    id: "thermometers", title: "Thermometers", blurb: "Cards with trend and curve, 24 h graph.",
    lists: [{ key: "items", title: "Thermometers", max: 6, item: [
      text("name", "Name", "Room", { required: true }),
      entity("temperature", "Temperature", ["sensor"], { required: true }),
      entity("humidity", "Humidity (optional)", ["sensor"]),
      { key: "outdoor", label: "Outdoor (shown in header)", type: "check", def: false },
    ] }],
  },
  {
    id: "sliders", title: "Sliders", blurb: "Set input_number / number entities.",
    lists: [{ key: "items", title: "Sliders", max: 3, item: [
      text("name", "Name", "Value", { required: true }),
      entity("entity", "Entity", ["input_number", "number"], { required: true }),
      { key: "min", label: "Min", type: "number", def: 0 },
      { key: "max", label: "Max", type: "number", def: 10 },
      { key: "step", label: "Step", type: "number", def: 1 },
    ] }],
  },
  {
    id: "vacuum", title: "Robot vacuum", blurb: "Status, start / pause, dock.",
    fields: [
      entity("entity", "Vacuum", ["vacuum"], { required: true }),
      entity("battery", "Battery sensor", ["sensor"]),
      entity("status", "Status sensor", ["sensor"]),
      entity("room", "Current room sensor", ["sensor"]),
      entity("progress", "Progress sensor", ["sensor"]),
      { key: "remote", label: "Drive pad (Tapo RV30 only)", type: "check", def: false },
    ],
  },
  {
    id: "calendar", title: "Calendar", blurb: "Next event on the home screen and a week view.",
    fields: [entity("entity", "Calendar", ["calendar"], { required: true })],
  },
  {
    id: "todoist", title: "Todoist tasks", blurb: "Needs todoist_token in secrets.yaml.",
    fields: [
      text("filter_today", "Filter: today", "today | overdue", { required: true }),
      text("filter_overdue", "Filter: overdue", "overdue", { required: true }),
    ],
  },
  {
    id: "weather", title: "Weather", blurb: "Open-Meteo, no API key.",
    fields: [
      text("lat", "Latitude", "52.52", { required: true, type: "coord" }),
      text("lon", "Longitude", "13.405", { required: true, type: "coord" }),
      text("title", "Title", "Weather"),
    ],
  },
  {
    id: "rain", title: "Rain warning", blurb: "Popup when rain starts within the hour. Uses the weather coordinates.",
    fields: [text("text", "Message", "Rain in %d min, close the windows", { required: true, hint: "keep %d for the minutes" })],
  },
  {
    id: "meteogram", title: "Meteogram picture", blurb: "A PNG from a URL. The URL goes into secrets.yaml as meteogram_url.",
  },
  {
    id: "map", title: "Map", blurb: "OpenStreetMap card with a device tracker, on the Smart page.",
    fields: [entity("tracker", "Device tracker", ["device_tracker", "person"], { required: true }), text("name", "Label", "Phone")],
  },
  {
    id: "radio", title: "Radio and announcements", blurb: "Stations and spoken messages on media players.",
    fields: [
      entity("tts_entity", "TTS engine (optional)", ["tts"]),
      text("tts_language", "TTS language", "en"),
    ],
    lists: [
      { key: "players", title: "Players", max: 3, item: [
        text("name", "Name", "Speaker", { required: true }),
        entity("entity", "Media player", ["media_player"], { required: true }),
      ] },
      { key: "stations", title: "Stations", max: 6, item: [
        text("name", "Name", "Station", { required: true }),
        { key: "url", label: "Stream URL", type: "url", def: "" },
        { key: "scripts", label: "Script per player (optional, comma separated)", type: "scripts", def: "" },
      ] },
      { key: "phrases", title: "Ready phrases", max: 4, item: [
        text("label", "Button", "Dinner", { required: true }),
        text("text", "Spoken text", "Dinner is ready.", { required: true }),
      ] },
    ],
  },
  {
    id: "codes", title: "Quick codes", blurb: "Buttons that press something in Home Assistant, with a confirmation.",
    fields: [
      entity("reporter_entity", "Who-is-it input_select (optional)", ["input_select"]),
      text("reporter_name", "Option to select", ""),
    ],
    lists: [{ key: "items", title: "Codes", max: 40, item: [
      text("label", "Button", "Code", { required: true }),
      text("question", "Question", ""),
      entity("entity", "Presses", ["input_button", "button", "script", "scene", "automation"], { required: true }),
      { key: "color", label: "Colour", type: "color", def: "#2a2a2a" },
      { key: "kind", label: "Dialog", type: "select", def: "confirm",
        options: [["confirm", "Yes / No"], ["values", "Choose a value"], ["slider", "Slider"]] },
      entity("value_entity", "Value entity", ["input_select", "input_number", "number"], { show: (c) => c.kind !== "confirm", required: true }),
      text("values", "Values (comma separated)", "-, 0, +", { show: (c) => c.kind === "values", required: true }),
      { key: "min", label: "Min", type: "number", def: 1, show: (c) => c.kind === "slider" },
      { key: "max", label: "Max", type: "number", def: 10, show: (c) => c.kind === "slider" },
    ] }],
  },
  { id: "messages", title: "Incoming messages", blurb: "A text entity on the panel: popup, beep and history." },
  {
    id: "send", title: "Send to another panel", blurb: "Messages and yes/no questions with an on-screen keyboard.",
    fields: [
      text("name", "Target name", "Kitchen panel", { required: true }),
      entity("broadcast", "Broadcast entity", ["text", "input_text"], { required: true }),
      entity("question", "Question entity", ["text", "input_text"], { required: true }),
      entity("answer", "Answer entity", ["text", "input_text"], { required: true }),
    ],
  },
  { id: "tools", title: "Timer, stopwatch, alarm, flashlight", blurb: "No configuration." },
  {
    id: "extras", title: "Extras", blurb: "Countdown, year progress, excuses, games, find my phone.",
    fields: [
      entity("find_script", "Find-my-phone script (optional)", ["script"]),
      text("excuses", "Your own excuses (separate with ;)", "", { wide: true }),
    ],
  },
];

// Apps the firmware registers, in its order. `when` decides whether the
// package would register it.
const has = (s, id) => s.features[id].on;
const count = (s, id, list = "items") => (s.features[id].on ? s.features[id][list].length : 0);
JC.APPS = [
  { key: "lights", label: "Lights", icon: "bulb", color: "#FFC233", tint: "#3A2E0E", when: (s) => count(s, "lights") > 0 },
  { key: "smart", label: "Smart", icon: "smart", color: "#2DD4BF", tint: "#10332F",
    when: (s) => count(s, "thermometers") > 0 || count(s, "sliders") > 0 || has(s, "map") },
  { key: "vacuum", label: "Vacuum", icon: "vacuum", color: "#2DD4BF", tint: "#10332F", when: (s) => has(s, "vacuum") },
  { key: "calendar", label: "Calendar", icon: "calendar", color: "#3FA9F5", tint: "#17324A", when: (s) => has(s, "calendar") },
  { key: "todo", label: "Tasks", icon: "tasks", color: "#FF6B6B", tint: "#481D21", when: (s) => has(s, "todoist") },
  { key: "weather", label: "Weather", icon: "weather", color: "#3FA9F5", tint: "#17324A", when: (s) => has(s, "weather") },
  { key: "meteogram", label: "Meteogram", icon: "weather", color: "#3FA9F5", tint: "#17324A",
    when: (s) => has(s, "meteogram") && !has(s, "weather") },
  { key: "radio", label: "Radio", icon: "radio", color: "#F472B6", tint: "#2A2E38", when: (s) => count(s, "radio", "players") > 0 },
  { key: "codes", label: "Codes", icon: "codes", color: "#FFC233", tint: "#43350E", when: (s) => count(s, "codes") > 0 },
  { key: "send", label: "Send", icon: "send", color: "#38BDF8", tint: "#10283F", when: (s) => has(s, "send") },
  { key: "messages", label: "Messages", icon: "messages", color: "#FFC233", tint: "#43350E", when: (s) => has(s, "messages") },
  { key: "timer", label: "Timer", icon: "timer", color: "#FF8A3D", tint: "#4A2A14", when: (s) => has(s, "tools") },
  { key: "stopwatch", label: "Stopwatch", icon: "stopwatch", color: "#2DD4BF", tint: "#103B38", when: (s) => has(s, "tools") },
  { key: "alarm", label: "Alarm", icon: "alarm", color: "#F472B6", tint: "#461D36", when: (s) => has(s, "tools") },
  { key: "flashlight", label: "Light", icon: "flashlight", color: "#FFC233", tint: "#43350E", when: (s) => has(s, "tools") },
  { key: "extras", label: "Extras", icon: "extras", color: "#B08CE0", tint: "#32234A", when: (s) => has(s, "extras") },
  { key: "settings", label: "Settings", icon: "cog", color: "#D1D5DB", tint: "#2A2E38", when: () => true },
];
JC.apps = (state) => JC.APPS.filter((a) => a.when(state));

JC.MAX_TILES = 6;
JC.MAX_DOCK = { land: 5, port: 4 };

// Everything that can become a home card with the current features.
JC.tileChoices = (s) => {
  const out = [];
  const list = (id) => (s.features[id].on ? s.features[id].items : []);
  list("lights").forEach((l, i) => out.push([`light:${i + 1}`, `Light: ${l.name}`]));
  list("thermometers").forEach((t, i) => out.push([`temp:${i + 1}`, `Temperature: ${t.name}`]));
  list("sliders").slice(0, 3).forEach((d, i) => out.push([`slider:${i + 1}`, `Slider: ${d.name}`]));
  if (has(s, "vacuum")) out.push(["vacuum", "Vacuum"]);
  if (has(s, "calendar")) out.push(["calendar", "Next calendar event"]);
  if (has(s, "weather")) out.push(["weather", "Weather now"]);
  JC.apps(s).forEach((a) => out.push([`app:${a.key}`, `App button: ${a.label}`]));
  return out;
};

// Same rules as jc::home_tiles() / jc::home_dock() in the firmware.
JC.autoTiles = (s) => {
  const keys = [];
  const n = (id) => (s.features[id].on ? s.features[id].items.length : 0);
  for (let i = 1; i <= Math.min(2, n("lights")); i++) keys.push(`light:${i}`);
  for (let i = 1; i <= Math.min(2, n("thermometers")); i++) keys.push(`temp:${i}`);
  keys.push("vacuum", "calendar", "weather", "slider:1", "app:todo", "app:radio", "app:codes", "app:timer", "app:extras",
    "app:settings");
  const ok = new Set(JC.tileChoices(s).map((c) => c[0]));
  return keys.filter((k) => ok.has(k)).slice(0, JC.MAX_TILES);
};
JC.homeTiles = (s, mode) => {
  const conf = s.layout[`home_${mode}`];
  if (!conf.length) return JC.autoTiles(s);
  const ok = new Set(JC.tileChoices(s).map((c) => c[0]));
  return conf.filter((k) => ok.has(k)).slice(0, JC.MAX_TILES);
};
JC.autoDock = (s, mode) => JC.apps(s).filter((a) => a.key !== "settings").slice(0, JC.MAX_DOCK[mode] - 1).map((a) => a.key);
JC.homeDock = (s, mode) => {
  const conf = s.layout[`dock_${mode}`];
  if (!conf.length) return JC.autoDock(s, mode);
  const ok = new Set(JC.apps(s).map((a) => a.key));
  return conf.filter((k) => ok.has(k)).slice(0, JC.MAX_DOCK[mode]);
};

// ------------------------------------------------------------------ state ---

JC.newItem = (fields) => Object.fromEntries(fields.map((f) => [f.key, f.def]));

JC.defaultState = () => {
  const s = {
    version: JC.FORMAT_VERSION,
    ref: JC.FIRMWARE_REF,
    device: JC.newItem(JC.DEVICE_FIELDS),
    hardware: JC.newItem(JC.HARDWARE_FIELDS),
    features: {},
    layout: { home_land: [], home_port: [], dock_land: [], dock_port: [] },
  };
  for (const f of JC.FEATURES) {
    const v = { on: false, ...JC.newItem(f.fields || []) };
    for (const l of f.lists || []) v[l.key] = [];
    s.features[f.id] = v;
  }
  return s;
};

// Accepts a saved settings object of any shape and returns a complete state:
// unknown keys are dropped, missing or mistyped ones get their defaults.
JC.normalize = (raw) => {
  const s = JC.defaultState();
  if (!raw || typeof raw !== "object" || !raw.features) throw new Error("This is not a JadivClock Studio settings file.");
  if (raw.version > JC.FORMAT_VERSION) throw new Error("The file was saved by a newer version of the designer.");
  const value = (f, v) => {
    if (f.type === "check") return typeof v === "boolean" ? v : f.def;
    if (f.type === "number") return v !== "" && v !== null && Number.isFinite(Number(v)) ? Number(v) : f.def;
    return typeof v === "string" ? v : f.def;
  };
  const object = (fields, src) => Object.fromEntries(fields.map((f) => [f.key, value(f, (src || {})[f.key])]));
  s.device = object(JC.DEVICE_FIELDS, raw.device);
  s.hardware = object(JC.HARDWARE_FIELDS, raw.hardware);
  if (typeof raw.ref === "string" && /^[\w./-]+$/.test(raw.ref)) s.ref = raw.ref;
  for (const f of JC.FEATURES) {
    const src = raw.features[f.id] || {};
    const v = { on: src.on === true, ...object(f.fields || [], src) };
    for (const l of f.lists || [])
      v[l.key] = (Array.isArray(src[l.key]) ? src[l.key] : []).slice(0, l.max).map((it) => object(l.item, it));
    s.features[f.id] = v;
  }
  for (const k of Object.keys(s.layout)) {
    const a = (raw.layout || {})[k];
    s.layout[k] = Array.isArray(a) ? a.filter((x) => typeof x === "string").slice(0, JC.MAX_TILES) : [];
  }
  return s;
};

// ------------------------------------------------------------- validation ---

// `$`, Jinja markers and characters outside the BMP cannot be put into the
// config (ESPHome would interpret them, and the fonts have no emoji anyway).
JC.clean = (v) => String(v).replace(/[$\r\n\t]|<%|%>|\{#|[^\u0000-\uD7FF\uE000-\uFFFF]/g, " ").trim();

const ENTITY = /^[a-z_]+\.[a-z0-9_]+$/;

function checkField(f, v, obj, where, errors) {
  if (f.show && !f.show(obj)) return;
  const at = `${where}: ${f.label}`;
  const s = String(v ?? "").trim();
  if (!s) {
    if (f.required) errors.push(`${at} is required.`);
    return;
  }
  if (f.type !== "check" && f.type !== "number" && JC.clean(s) !== s)
    errors.push(`${at} contains characters that cannot be used ($, line breaks, emoji…).`);
  if (f.type === "entity") {
    if (!ENTITY.test(s)) errors.push(`${at}: "${s}" is not an entity id.`);
    else if (!f.domains.includes(s.split(".")[0])) errors.push(`${at}: expected ${f.domains.map((d) => d + ".*").join(" or ")}.`);
  }
  if (f.type === "name" && !/^[a-z0-9][a-z0-9-]{0,30}$/.test(s)) errors.push(`${at}: use lowercase letters, digits and hyphens.`);
  if (f.type === "coord" && !Number.isFinite(Number(s))) errors.push(`${at}: "${s}" is not a number.`);
  if (f.type === "url" && !/^https?:\/\/\S+$/.test(s)) errors.push(`${at}: must start with http:// or https://.`);
}

JC.validate = (state) => {
  const errors = [];
  for (const f of JC.DEVICE_FIELDS) checkField(f, state.device[f.key], state.device, "Device", errors);
  if (!String(state.device.name).trim()) errors.push("Device: Device name is required.");
  if (!String(state.device.timezone).trim()) errors.push("Device: Time zone is required.");
  for (const f of JC.FEATURES) {
    const v = state.features[f.id];
    if (!v.on) continue;
    for (const field of f.fields || []) checkField(field, v[field.key], v, f.title, errors);
    for (const l of f.lists || [])
      v[l.key].forEach((it, i) => l.item.forEach((field) => checkField(field, it[field.key], it, `${f.title} #${i + 1}`, errors)));
  }
  const empty = (id, list = "items") => state.features[id].on && !state.features[id][list].length;
  for (const id of ["lights", "thermometers", "sliders", "codes"])
    if (empty(id)) errors.push(`${JC.FEATURES.find((f) => f.id === id).title}: add at least one item or switch the feature off.`);
  if (empty("radio", "players")) errors.push("Radio: add at least one player or switch the feature off.");
  const radio = state.features.radio;
  if (radio.on)
    radio.stations.forEach((st, i) => {
      if (!st.url.trim() && !st.scripts.trim()) errors.push(`Radio station #${i + 1}: give a stream URL or a script.`);
    });
  const rain = state.features.rain;
  if (rain.on) {
    if (!state.features.weather.on) errors.push("Rain warning: switch Weather on too, it provides the coordinates.");
    if ((rain.text.match(/%/g) || []).length !== 1 || !rain.text.includes("%d"))
      errors.push("Rain warning: the message needs exactly one %d and no other % sign.");
  }
  return errors;
};
