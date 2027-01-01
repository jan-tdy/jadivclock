// State -> ESPHome YAML, and the way back from a generated file.
"use strict";

(() => {
  // A JSON string is a valid YAML double-quoted scalar.
  const q = (v) => JSON.stringify(JC.clean(v));
  const flow = (v) => {
    if (Array.isArray(v)) return `[${v.map(flow).join(", ")}]`;
    if (v && typeof v === "object")
      return `{${Object.entries(v).map(([k, x]) => `${k}: ${flow(x)}`).join(", ")}}`;
    return typeof v === "string" ? q(v) : String(v);
  };
  const hex = (c, def) => (/^#[0-9a-f]{6}$/i.test(c) ? "0x" + c.slice(1).toUpperCase() : def);
  const split = (s, sep) => String(s).split(sep).map((x) => x.trim());

  // package files and substitutions for the enabled features
  JC.compile = (state) => {
    const d = state.device, f = state.features;
    const files = ["packages/v3/core.yaml", "packages/v3/hw/crowpanel_35.yaml"];
    const add = (name) => files.push(`packages/v3/features/${name}.yaml`);
    const subs = [];
    const section = (title) => subs.push([title]);
    const set = (key, value) => subs.push([key, value]);

    section("Device");
    set("name", d.name);
    set("friendly_name", d.friendly_name);
    set("timezone", d.timezone);
    set("greeting", d.greeting);
    set("user_name", d.user_name);
    set("ui_default_mode", d.ui_default_mode);
    set("accent_color", hex(d.accent, "0xFF8A00"));
    set("idle_return_seconds", String(Math.max(0, Math.round(d.idle_return_seconds))));
    set("night_enabled", d.night_enabled ? "true" : "false");
    set("night_from", String(d.night_from));
    set("night_to", String(d.night_to));
    set("touch_address", state.hardware.touch_address);
    set("panel_gamma", state.hardware.panel_gamma);

    if (f.lights.on) {
      add("lights");
      section("Lights");
      set("jc_lights", f.lights.items.map((l) => ({ name: l.name, entity: l.entity, ...(l.color_temp ? {} : { color_temp: false }) })));
    }
    if (f.thermometers.on) {
      add("thermometers");
      section("Thermometers");
      set("jc_thermometers", f.thermometers.items.map((t) => ({
        name: t.name, temperature: t.temperature,
        ...(t.humidity.trim() ? { humidity: t.humidity } : {}), ...(t.outdoor ? { outdoor: true } : {}),
      })));
    }
    if (f.sliders.on) {
      add("sliders");
      section("Sliders");
      set("jc_sliders", f.sliders.items.map((s) => ({ name: s.name, entity: s.entity, min: s.min, max: s.max, step: s.step })));
    }
    if (f.map.on) {
      add("map");
      section("Map");
      set("map_tracker", f.map.tracker);
      set("map_name", f.map.name);
    }
    if (f.vacuum.on) {
      add("vacuum");
      section("Vacuum");
      set("vacuum_entity", f.vacuum.entity);
      for (const k of ["battery", "status", "room", "progress"]) if (f.vacuum[k].trim()) set(`vacuum_${k}`, f.vacuum[k]);
      if (f.vacuum.remote) add("vacuum_remote_tapo");
    }
    if (f.calendar.on) {
      add("calendar");
      section("Calendar");
      set("calendar_entity", f.calendar.entity);
    }
    if (f.todoist.on) {
      add("todoist");
      section("Todoist (token: todoist_token in secrets.yaml)");
      set("todoist_filter_today", f.todoist.filter_today);
      set("todoist_filter_overdue", f.todoist.filter_overdue);
    }
    if (f.weather.on) {
      add("weather");
      section("Weather");
      set("weather_lat", f.weather.lat.trim());
      set("weather_lon", f.weather.lon.trim());
      set("weather_title", f.weather.title);
    }
    if (f.rain.on) {
      add("rain_alert");
      section("Rain warning");
      set("rain_text", f.rain.text);
    }
    if (f.meteogram.on) add("meteogram");
    if (f.radio.on) {
      add("radio");
      section("Radio");
      set("jc_players", f.radio.players.map((p) => ({ name: p.name, entity: p.entity })));
      set("jc_stations", f.radio.stations.map((s) => ({
        name: s.name, url: s.url.trim(), ...(s.scripts.trim() ? { scripts: split(s.scripts, ",") } : {}),
      })));
      set("jc_phrases", f.radio.phrases.map((p) => ({ label: p.label, text: p.text })));
      set("tts_entity", f.radio.tts_entity.trim());
      set("tts_language", f.radio.tts_language);
    }
    if (f.codes.on) {
      add("codes");
      section("Quick codes");
      set("jc_codes", f.codes.items.map((c) => {
        const out = { label: c.label, entity: c.entity, color: hex(c.color, "0x2A2A2A") };
        if (c.question.trim()) out.question = c.question;
        if (c.kind === "values") Object.assign(out, { value_entity: c.value_entity, values: split(c.values, ",").filter(Boolean) });
        if (c.kind === "slider") Object.assign(out, { value_entity: c.value_entity, min: c.min, max: c.max });
        return out;
      }));
      if (f.codes.reporter_entity.trim()) {
        set("codes_reporter_entity", f.codes.reporter_entity);
        set("codes_reporter_name", f.codes.reporter_name);
      }
    }
    if (f.messages.on) add("messages");
    if (f.send.on) {
      add("send");
      section("Send to another panel");
      set("bc_target_name", f.send.name);
      set("bc_target_broadcast_entity", f.send.broadcast);
      set("bc_target_question_entity", f.send.question);
      set("bc_target_answer_entity", f.send.answer);
      set("bc_broadcast_domain", f.send.broadcast.split(".")[0]);
      set("bc_question_domain", f.send.question.split(".")[0]);
    }
    if (f.tools.on) add("tools");
    if (f.extras.on) {
      add("extras");
      section("Extras");
      set("find_phone_script", f.extras.find_script.trim());
      set("jc_excuses", split(f.extras.excuses, ";").filter(Boolean));
    }

    const layout = [["jc_home_landscape", "home_land"], ["jc_home_portrait", "home_port"],
                    ["jc_dock_landscape", "dock_land"], ["jc_dock_portrait", "dock_port"]]
      .filter(([, k]) => state.layout[k].length);
    if (layout.length) {
      section("Home screen (a list left out = arranged automatically)");
      for (const [key, k] of layout) {
        const mode = k.endsWith("land") ? "land" : "port";
        set(key, k.startsWith("home") ? JC.homeTiles(state, mode) : JC.homeDock(state, mode));
      }
    }

    const secrets = ["wifi_ssid", "wifi_password", "api_encryption_key", "ota_password"];
    if (f.todoist.on) secrets.push("todoist_token");
    if (f.meteogram.on) secrets.push("meteogram_url");
    return { files, subs, secrets };
  };

  const b64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
  const unb64 = (data) => new TextDecoder().decode(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)));

  JC.yaml = (state) => {
    const { files, subs, secrets } = JC.compile(state);
    const ref = state.ref;
    const out = [
      `# ${JC.clean(state.device.friendly_name)} - generated by JadivClock Studio (${JC.REPO_URL})`,
      "# Hardware: Elecrow CrowPanel Advance 3.5\". Requires ESPHome 2026.12 or newer.",
      "#",
      `# secrets.yaml needs: ${secrets.join(", ")}`,
      "# After adding the device to Home Assistant, allow it to perform actions",
      "# (ESPHome integration > the device > Configure).",
      "",
      "substitutions:",
      `  # firmware release this file is pinned to`,
      `  jc_ref: ${q(ref)}`,
    ];
    for (const [key, value] of subs) {
      if (value === undefined) out.push("", `  # ${key}`);
      else if (Array.isArray(value) && value.length && typeof value[0] === "object") {
        out.push(`  ${key}:`);
        for (const item of value) out.push(`    - ${flow(item)}`);
      } else out.push(`  ${key}: ${flow(value)}`);
    }
    out.push("", "packages:", "  jadivclock:", `    url: ${JC.REPO_URL}`, `    ref: ${ref}`, "    refresh: 1d", "    files:");
    for (const file of files) out.push(`      - ${file}`);
    // the designer's own settings, so that this file can be opened again
    out.push("", `# jadivclock-studio: ${b64(JSON.stringify(state))}`, "");
    return out.join("\n");
  };

  JC.secretsTemplate = (state) =>
    JC.compile(state).secrets.map((k) => `${k}: ""`).join("\n") + "\n";

  // Opens a saved .json, or a .yaml this designer generated.
  JC.parseFile = (content) => {
    const marker = content.match(/^# jadivclock-studio: ([A-Za-z0-9+/=]+)\s*$/m);
    let raw;
    try {
      raw = JSON.parse(marker ? unb64(marker[1]) : content);
    } catch {
      throw new Error("Could not read the file: expected a settings .json or a YAML generated by this designer.");
    }
    return JC.normalize(raw);
  };
})();
