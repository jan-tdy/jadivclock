// Draws the panel screens in the browser. The layout arithmetic mirrors
// components/jadivclock/jadivclock.h; keep the two in step.
"use strict";

(() => {
  // LVGL line heights of Roboto at the sizes the firmware uses
  const LH = { 12: 15, 16: 19, 20: 24, 26: 31, 40: 47, 64: 75 };
  const F = { tiny: 12, small: 16, med: 20, status: 26, xl: 40, big: 64 };
  const C = { card: "#1A1A1A", hi: "#2A2A2A", track: "#333333", text: "#FFFFFF", sub: "#D6DAE3", dim: "#8E95A3",
              blue: "#0EA5E9", icy: "#7DD3FC", curve: "#34D399", cool: "#D6E8FF" };

  // Pages whose content does not depend on the configuration are shown as
  // pictures rendered by the firmware itself (assets/shots).
  const PICTURES = {
    calendar: "calendar_page", todo: "todo_page", weather: "weather_page", messages: "notif_history_page",
    timer: "timer_page", stopwatch: "stopwatch_page", alarm: "alarm_page", extras: "extras_page",
    settings: "settings_page", graph: "graph_page", meteogram: null, send: "bc_send_page",
  };

  const el = (parent, x, y, w, h, cls = "") => {
    const d = document.createElement("div");
    d.className = "w " + cls;
    Object.assign(d.style, { left: x + "px", top: y + "px" });
    if (w != null) d.style.width = w + "px";
    if (h != null) d.style.height = h + "px";
    parent.appendChild(d);
    return d;
  };
  const box = (p, x, y, w, h, color = C.card, radius = 0) => {
    const d = el(p, x, y, w, h);
    d.style.background = color;
    d.style.borderRadius = radius + "px";
    d.style.overflow = "hidden";
    return d;
  };
  const label = (p, text, size, color, x, y, o = {}) => {
    const d = el(p, x, y, o.w ?? null, null, "t");
    d.textContent = text;
    Object.assign(d.style, { fontSize: size + "px", lineHeight: LH[size] + "px", color });
    if (o.align) d.style.textAlign = o.align;
    if (o.lines > 1) {
      d.classList.add("clamp");
      d.style.webkitLineClamp = o.lines;
    } else if (o.w != null) d.classList.add("dots");
    return d;
  };
  // the equivalent of lv_obj_align()
  const align = (d, how, dx = 0, dy = 0) => {
    const s = d.style;
    s.left = s.top = s.right = s.bottom = "";
    let tx = 0, ty = 0;
    if (how.includes("LEFT")) s.left = dx + "px";
    else if (how.includes("RIGHT")) s.right = -dx + "px";
    else { s.left = `calc(50% + ${dx}px)`; tx = -50; }
    if (how.startsWith("TOP")) s.top = dy + "px";
    else if (how.startsWith("BOTTOM")) s.bottom = -dy + "px";
    else { s.top = `calc(50% + ${dy}px)`; ty = -50; }
    s.transform = `translate(${tx}%, ${ty}%)`;
    return d;
  };
  const icon = (p, name, size, color, x = 0, y = 0) => {
    const d = el(p, x, y, size, size, "icon");
    const [bx, by, bw, bh] = window.JC_ICON_BOX;
    d.innerHTML = `<svg viewBox="${bx} ${by} ${bw} ${bh}" width="${size}" height="${size}">` +
      `<path transform="scale(1,-1)" fill="${color}" d="${window.JC_ICONS[name] || ""}"/></svg>`;
    return d;
  };
  const centred = (p, text, size, color, dx = 0, dy = 0) => align(label(p, text, size, color, 0, 0), "CENTER", dx, dy);
  const button = (p, r, color, radius, go, ctx) => {
    const b = box(p, r.x, r.y, r.w, r.h, color, radius);
    if (go) {
      b.classList.add("tap");
      b.onclick = () => ctx.go(go);
    }
    return b;
  };

  const slider = (p, x, y, w, h, pct, fill, radius, o = {}) => {
    const vertical = h > w;
    const track = box(p, x, y, w, h, o.track || C.track, radius);
    if (o.gradient) track.style.background = o.gradient;
    else if (vertical) box(track, 0, h * (1 - pct), w, h * pct, fill, radius);
    else box(track, 0, 0, w * pct, h, fill, radius);
    if (o.knob) {
      const r = (vertical ? w : h) + 2 * o.knob;
      const cx = vertical ? x + w / 2 : x + w * pct, cy = vertical ? y + h * (1 - pct) : y + h / 2;
      const k = box(p, cx - r / 2, cy - r / 2, r, r, C.text, r / 2);
      if (o.ring) k.style.cssText += `;box-sizing:border-box;border:3px solid ${C.track}`;
    }
    return track;
  };

  const spark = (p, data, x, y, w, h, width = 2) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("width", w);
    svg.setAttribute("height", h + 4);
    svg.style.cssText = `position:absolute;left:${x}px;top:${y - 2}px;overflow:visible;pointer-events:none`;
    const lo = Math.min(...data), hi = Math.max(...data);
    const pts = data.map((v, i) => `${(i * w) / (data.length - 1)},${h + 2 - ((v - lo) / (hi - lo || 1)) * h}`).join(" ");
    svg.innerHTML = `<polyline fill="none" stroke="${C.curve}" stroke-width="${width}" stroke-linejoin="round" points="${pts}"/>`;
    p.appendChild(svg);
  };

  // jc::grid()
  const grid = (n, cols, x0, y0, W, H, gap) => {
    const out = [];
    if (n <= 0 || cols <= 0) return out;
    cols = Math.min(cols, n);
    const rows = Math.ceil(n / cols), int = Math.trunc;
    let done = 0;
    for (let r = 0; r < rows; r++) {
      const inRow = Math.min(cols, n - done);
      const y = y0 + int((r * (H + gap)) / rows), h = y0 + int(((r + 1) * (H + gap)) / rows) - gap - y;
      for (let c = 0; c < inRow; c++) {
        const x = x0 + int((c * (W + gap)) / inRow);
        out.push({ x, y, w: x0 + int(((c + 1) * (W + gap)) / inRow) - gap - x, h });
      }
      done += inRow;
    }
    return out;
  };

  // ------------------------------------------------------------ sample data --
  const on = (i) => i % 3 !== 1;
  const pct = (i) => (on(i) ? (i % 2 ? 0.39 : 0.65) : 0);
  const pctText = (i) => (on(i) ? `${Math.round(pct(i) * 100)} %` : "Off");
  const temp = (i) => 12.3 + i * 3.1;
  const hist = (i) => Array.from({ length: 48 }, (_, k) => temp(i) - 2 + 2 * Math.sin(k / 7.6 + i) + 0.15 * Math.sin(k * 1.7));

  const items = (s, id, list = "items") => (s.features[id].on ? s.features[id][list] : []);
  const outside = (s) => {
    const i = items(s, "thermometers").findIndex((t) => t.outdoor);
    return i < 0 ? "" : `${Math.round(temp(i))}° outside`;
  };

  // ------------------------------------------------------------------ pages --

  const header = (scr, ctx, title) => {
    align(label(scr, title, F.med, C.text, 0, 0), "TOP_MID", 0, 12);
    const b = button(scr, { x: 10, y: 6, w: 44, h: 32 }, C.hi, 15, "home", ctx);
    align(icon(b, "back", 22, C.text), "CENTER");
  };

  function tile(page, key, r, ctx, index) {
    const s = ctx.state, { w, h } = r;
    const [kind, rest] = key.split(/:(.*)/s);
    const i = Number(rest) - 1;
    const app = kind === "app" ? JC.apps(s).find((a) => a.key === rest) : null;
    const target = { light: "lights", temp: "graph", vacuum: "vacuum", calendar: "calendar", weather: "weather", app: rest }[kind];
    const c = button(page, r, app ? app.tint : C.card, 16, target, ctx);
    c.draggable = true;
    c.title = "Drag onto another card to swap";
    c.ondragstart = (e) => e.dataTransfer.setData("text/plain", String(index));
    c.ondragover = (e) => e.preventDefault();
    c.ondrop = (e) => {
      e.preventDefault();
      ctx.swap(Number(e.dataTransfer.getData("text/plain")), index);
    };

    if (kind === "light") {
      const dot = box(c, 10, 10, 38, 38, C.track, 19);
      align(icon(dot, "bulb", 22, on(i) ? s.device.accent : C.sub), "CENTER");
      label(c, items(s, "lights")[i].name, F.small, C.text, 54, 20, { w: w - 58 });
      label(c, pctText(i), F.status, C.text, 12, h - 42);
      slider(c, 12, h - 12, w - 24, 6, pct(i), s.device.accent, 3);
    } else if (kind === "temp") {
      const t = items(s, "thermometers")[i];
      label(c, t.name, F.small, C.sub, 12, 8, { w: w - 20 });
      label(c, `${temp(i).toFixed(1)}°`, F.xl, C.text, 12, h >= 140 ? Math.trunc(h / 2) - 24 : 28);
      if (t.humidity) label(c, `${48 + i * 7}% humidity`, F.small, C.icy, 12, h - 23);
    } else if (kind === "vacuum") {
      icon(c, "vacuum", 32, "#2DD4BF", 12, 10);
      if (s.features.vacuum.battery) align(label(c, "87 %", F.small, C.sub, 0, 0), "TOP_RIGHT", -12, 16);
      label(c, "Vacuum", F.small, C.text, 12, h - 44);
      label(c, s.features.vacuum.status ? "Charging" : "docked", F.small, C.sub, 12, h - 24, { w: w - 24 });
    } else if (kind === "calendar") {
      icon(c, "calendar", 32, "#3FA9F5", 12, 10);
      label(c, "4.1. 09:30", F.small, "#3FA9F5", 52, 18, { w: w - 56 });
      label(c, "Dentist check-up", F.small, C.text, 12, h - 42, { w: w - 24, lines: 2 });
    } else if (kind === "weather") {
      label(c, s.features.weather.title, F.small, C.sub, 12, 8, { w: w - 56 });
      icon(c, "weather", 32, "#FFC233", w - 44, 10);
      label(c, "11°", F.xl, C.text, 12, h >= 140 ? Math.trunc(h / 2) - 24 : 28);
      label(c, "Partly cloudy", F.small, C.icy, 12, h - 23, { w: w - 24 });
    } else if (kind === "slider") {
      const d = items(s, "sliders")[i];
      label(c, d.name, F.small, C.sub, 12, 12, { w: w - 70 });
      align(label(c, String(Math.round(d.min + (d.max - d.min) * 0.6)), F.status, C.text, 0, 0), "TOP_RIGHT", -12, 6);
      slider(c, 18, h - 36, w - 36, 18, 0.6, "#86EFAC", 9, { knob: 5 });
    } else if (app) {
      align(icon(c, app.icon, 32, app.color), "CENTER", 0, -12);
      centred(c, app.label, F.small, C.text, 0, 22);
    }
  }

  function home(scr, ctx) {
    const s = ctx.state, land = ctx.land, mode = land ? "land" : "port";
    const messages = s.features.messages.on;
    label(scr, "14:52", F.xl, C.text, 12, land ? 4 : 6);
    const greeting = [`${s.device.greeting} ${s.device.user_name}`.trim(), outside(s)].filter(Boolean).join(" · ");
    if (land) {
      label(scr, "Fri 1 Jan 2027", F.small, C.sub, 128, 7);
      label(scr, greeting, F.med, C.icy, 128, 27, { w: messages ? 214 : 286 });
      const gear = button(scr, { x: 428, y: 9, w: 44, h: 34 }, C.hi, 17, "settings", ctx);
      align(icon(gear, "cog", 22, C.text), "CENTER");
    } else {
      label(scr, "Fri 1 Jan 2027", F.small, C.sub, 14, 52);
      align(label(scr, "WiFi -58 dBm", F.small, "#B4BAC6", 0, 0), "TOP_RIGHT", messages ? -88 : -12, 15);
      label(scr, outside(s), F.med, C.icy, 156, 46, { w: 152, align: "right" });
    }
    if (messages) {
      const n = button(scr, land ? { x: 350, y: 9, w: 72, h: 34 } : { x: 242, y: 10, w: 68, h: 28 }, "#F59E0B", 14, "messages", ctx);
      centred(n, "MSG 2", F.small, C.text);
    }

    const tiles = JC.homeTiles(s, mode), n = tiles.length;
    const cols = land ? (n === 4 ? 2 : 3) : 2;
    const cells = land ? grid(n, cols, 6, 56, 468, 202, 6) : grid(n, cols, 10, 78, 300, 316, 8);
    tiles.forEach((key, i) => tile(scr, key, cells[i], ctx, i));

    const apps = JC.apps(s);
    const dock = JC.homeDock(s, mode).map((k) => apps.find((a) => a.key === k));
    const m = dock.length + 1;
    const bar = land ? grid(m, m, 6, 264, 468, 50, 5) : grid(m, m, 10, 402, 300, 66, m > 4 ? 6 : 12);
    for (let i = 0; i < m; i++) {
      const a = i < m - 1 ? dock[i] : null;
      const b = button(scr, bar[i], C.card, 16, a ? a.key : "apps", ctx);
      const name = a ? a.icon : "apps", color = a ? a.color : "#B08CE0";
      if (land) {
        align(icon(b, name, 22, color), "TOP_MID", 0, 5);
        align(label(b, a ? a.label : "Apps", F.small, C.text, 0, 0), "BOTTOM_MID", 0, -4);
      } else align(icon(b, name, 32, color), "CENTER");
    }
  }

  const holder = (scr, x, y, w, h, scroll) => {
    const d = el(scr, x, y, w, h, "holder");
    if (scroll === "y") d.style.overflowY = "auto";
    else if (scroll === "x") d.style.overflowX = "auto";
    else d.style.overflow = "hidden";
    return d;
  };

  function apps(scr, ctx) {
    header(scr, ctx, "Apps");
    const s = ctx.state, land = ctx.land, W = land ? 480 : 320, H = (land ? 320 : 480) - 48;
    const list = JC.apps(s), cols = land ? 5 : 3, rows = Math.ceil(list.length / cols), gap = 7;
    const cw = Math.trunc((W - 16 - gap * (cols - 1)) / cols), ch = land ? 84 : 98;
    const area = holder(scr, 0, 48, W, H, rows * (ch + gap) - gap > H ? "y" : "");
    list.forEach((a, i) => {
      const b = button(area, { x: 8 + (i % cols) * (cw + gap), y: Math.trunc(i / cols) * (ch + gap), w: cw, h: ch }, a.tint, 16, a.key, ctx);
      align(icon(b, a.icon, 32, a.color), "CENTER", 0, -12);
      centred(b, a.label, F.small, C.text, 0, 22);
    });
  }

  function lights(scr, ctx) {
    header(scr, ctx, "Lights");
    const s = ctx.state, land = ctx.land, W = land ? 480 : 320, H = (land ? 320 : 480) - 46;
    const list = items(s, "lights"), n = list.length, int = Math.trunc;
    if (!n) return;
    const card = (area, i, r) => {
      const l = list[i], c = box(area, r.x, r.y, r.w, r.h, C.card, 20), accent = s.device.accent;
      const vertical = r.h > r.w - 30;
      const tg = box(c, 12, 10, 42, 42, C.track, 21);
      align(icon(tg, "bulb", 22, on(i) ? accent : C.sub), "CENTER");
      label(c, l.name, F.med, C.text, 64, 10, { w: r.w - 72 });
      label(c, pctText(i), F.small, C.sub, 64, 36);
      let br, ct;
      if (vertical) {
        const ctw = l.color_temp ? Math.max(40, int((r.w - 36) / 3)) : 0;
        br = { x: 12, y: 62, w: r.w - 24 - (l.color_temp ? ctw + 12 : 0), h: r.h - 74 };
        ct = { x: r.w - 12 - ctw, y: 62, w: ctw, h: r.h - 74 };
      } else {
        const cth = Math.min(44, int((r.h - 84) / 3));
        br = { x: 12, y: 60, w: r.w - 24, h: r.h - 72 - (l.color_temp ? cth + 12 : 0) };
        ct = { x: 12, y: r.h - 12 - cth, w: r.w - 24, h: cth };
      }
      slider(c, br.x, br.y, br.w, br.h, pct(i), accent, 18);
      if (l.color_temp)
        slider(c, ct.x, ct.y, ct.w, ct.h, 0.22, accent, 18, {
          gradient: `linear-gradient(to ${vertical ? "top" : "right"}, ${accent}, ${C.cool})`,
          knob: vertical ? -8 : -6, ring: true,
        });
    };
    if (land) {
      const cw = n === 1 ? W - 12 : n === 2 ? int((W - 18) / 2) : int((W - 24) / 3);
      const area = holder(scr, 0, 46, W, H, n > 3 ? "x" : "");
      list.forEach((_, i) => card(area, i, { x: 6 + i * (cw + 6), y: 0, w: cw, h: H - 6 }));
    } else {
      const ch = n === 1 ? H - 6 : int((H - 10) / 2);
      const area = holder(scr, 0, 46, W, H, n > 2 ? "y" : "");
      list.forEach((_, i) => card(area, i, { x: 6, y: i * (ch + 4), w: W - 12, h: ch }));
    }
  }

  function smart(scr, ctx) {
    header(scr, ctx, "Smart");
    const s = ctx.state, land = ctx.land, W = land ? 480 : 320, H = (land ? 320 : 480) - 46, int = Math.trunc;
    const th_ = items(s, "thermometers"), sl = items(s, "sliders").slice(0, 3), map = s.features.map.on;
    const nt = th_.length, ns = sl.length;
    const cols = land ? Math.min(nt, nt > 4 ? 3 : 4) : Math.min(nt, 2);
    const rows = nt ? Math.ceil(nt / cols) : 0;
    let th = land ? 96 : 80;
    if (!map && !ns && rows) th = Math.min(130, int((H - 6 - 8 * (rows - 1)) / rows));
    const used = rows ? rows * th + (rows - 1) * 8 + 8 : 0;
    const side = land && map && ns > 0, slH = 62;
    const slTotal = ns ? ns * slH + (ns - 1) * 6 : 0;
    let mapH = 0;
    if (map) mapH = side ? Math.max(150, slTotal) : Math.max(land ? 150 : 120, H - used - (slTotal ? slTotal + 8 : 0) - 6);
    const below = side ? Math.max(slTotal, mapH) : slTotal + (slTotal && mapH ? 8 : 0) + mapH;
    const area = holder(scr, 0, 46, W, H, used + below > H ? "y" : "");

    const cells = grid(nt, cols, 6, 0, W - 12, rows ? rows * th + (rows - 1) * 8 : 0, 6);
    th_.forEach((t, i) => {
      const r = cells[i], c = button(area, r, C.card, 16, "graph", ctx);
      label(c, t.name, F.small, C.sub, 10, 6, { w: r.w - 34 });
      label(c, `${temp(i).toFixed(1)}°`, r.w >= 110 && r.h >= 90 ? F.xl : F.status, C.text, 9, r.h >= 90 ? 26 : 24);
      align(label(c, ["v", "-", "^"][i % 3], F.med, ["#86EFAC", C.text, "#DC2626"][i % 3], 0, 0), "TOP_RIGHT", -8, 4);
      if (t.humidity) align(label(c, `${48 + i * 7}%`, F.small, C.icy, 0, 0), "BOTTOM_RIGHT", -8, -5);
      const gh = r.h < 92 ? 14 : 20;
      spark(c, hist(i), 10, r.h - gh - 5, r.w - 20 - (t.humidity ? 38 : 0), gh);
    });

    const y = used, sw = side ? W - 12 - 172 : W - 12;
    sl.forEach((d, i) => {
      const c = box(area, 6, y + i * (slH + 6), sw, slH, C.card, 20);
      label(c, d.name, F.small, C.sub, 12, 21, { w: 70 });
      slider(c, 92, 20, sw - 92 - 56, 22, 0.6, "#86EFAC", 11, { knob: 4 });
      align(label(c, String(Math.round(d.min + (d.max - d.min) * 0.6)), F.med, C.text, 0, 0), "RIGHT_MID", -10, 0);
    });
    if (map) {
      const mx = side ? W - 6 - 166 : 6, my = side ? y : y + (slTotal ? slTotal + 8 : 0), mw = side ? 166 : W - 12;
      const c = box(area, mx, my, mw, mapH, C.card, 0);
      c.classList.add("map");
      centred(c, "Map", F.small, C.sub);
      box(c, mw / 2 - 10, mapH / 2 - 34, 20, 20, C.blue, 10).style.cssText += ";box-sizing:border-box;border:3px solid #fff";
      label(c, `${s.features.map.name}: home`, F.tiny, C.text, 4, mapH - 18).style.background = C.card;
      const at = align(label(c, "© OpenStreetMap", F.tiny, C.track, 0, 0), "TOP_RIGHT");
      at.style.background = C.text;
    }
  }

  function vacuum(scr, ctx) {
    header(scr, ctx, "Vacuum");
    const s = ctx.state, land = ctx.land, f = s.features.vacuum, drive = f.remote;
    const W = land ? 480 : 320, H = (land ? 320 : 480) - 46, int = Math.trunc;
    const p = holder(scr, 0, 46, W, H, "");
    let stat, main, dock, drv;
    if (land) {
      const lw = drive ? 232 : W - 12, mw = drive ? 150 : lw - 162;
      stat = { x: 6, y: 0, w: lw, h: H - 102 };
      main = { x: 6, y: H - 96, w: mw, h: 90 };
      dock = { x: 6 + mw + 6, y: H - 96, w: lw - mw - 6, h: 90 };
      drv = { x: 244, y: 0, w: W - 250, h: H - 6 };
    } else {
      const sh = drive ? 116 : H - 78;
      stat = { x: 6, y: 0, w: W - 12, h: sh };
      main = { x: 6, y: sh + 6, w: W - 120, h: drive ? 56 : 66 };
      dock = { x: W - 108, y: sh + 6, w: 102, h: drive ? 56 : 66 };
      drv = { x: 6, y: sh + 68, w: W - 12, h: H - sh - 74 };
    }
    const c = box(p, stat.x, stat.y, stat.w, stat.h, C.card, 20);
    const dot = box(c, 12, 12, 56, 56, "#10332F", 28);
    align(icon(dot, "vacuum", 32, "#2DD4BF"), "CENTER");
    label(c, f.status ? "Charging" : "docked", F.med, C.text, 80, 14, { w: stat.w - 90 });
    if (f.room) label(c, "Living room", F.small, C.sub, 80, 44, { w: stat.w - 90 });
    if (f.battery) align(label(c, "Battery: 87%", F.small, C.text, 0, 0), "BOTTOM_LEFT", 14, -12);
    if (f.progress) {
      const l = label(c, "Progress: 0%", F.small, C.sub, 0, 0);
      stat.w >= 290 ? align(l, "BOTTOM_RIGHT", -14, -12) : align(l, "BOTTOM_LEFT", 14, -34);
    }
    if (f.battery && stat.h >= 150) {
      const bar = slider(c, 14, stat.h - 70, stat.w - 28, 10, 0.87, "#2DD4BF", 5);
      bar.style.borderRadius = "5px";
    }
    const m = box(p, main.x, main.y, main.w, main.h, C.blue, 18);
    centred(m, "Clean", F.med, C.text);
    const d = box(p, dock.x, dock.y, dock.w, dock.h, C.card, 18);
    align(icon(d, "dock", 22, C.text), "CENTER", 0, -9);
    centred(d, "Dock", F.small, C.text, 0, 14);
    if (drive) {
      const dc = box(p, drv.x, drv.y, drv.w, drv.h, C.card, 20);
      const tg = box(dc, 8, 10, drv.w - 16, 40, C.blue, 14);
      centred(tg, "TAKE CONTROL", F.small, C.text);
      const pad = el(dc, int((drv.w - 210) / 2), drv.h - 178, 210, 168);
      [["up", 72, 0, 66, C.track], ["left", 0, 58, 66, C.track], ["right", 144, 58, 66, C.track], ["down", 72, 116, 66, C.track], ["stop", 75, 58, 60, "#E5484D"]]
        .forEach(([name, x, y, w, color]) => align(icon(box(pad, x, y, w, 52, color, name === "stop" ? 26 : 18), name, 32, C.text), "CENTER"));
    }
  }

  function radio(scr, ctx) {
    header(scr, ctx, "Radio");
    const s = ctx.state, land = ctx.land, f = s.features.radio, int = Math.trunc;
    const W = land ? 480 : 320, H = (land ? 320 : 480) - 46;
    const players = f.players, stations = f.stations.slice(0, 6), phrases = f.phrases.slice(0, 4);
    const np = players.length, ns = stations.length, speech = !!f.tts_entity.trim();
    const lw = land && speech ? 232 : W - 12;
    const top = np > 1 ? 42 : 0, cols = ns > 1 ? 2 : 1, rows = ns ? Math.ceil(ns / cols) : 0;
    const room = (land ? H : speech ? 220 : H) - top - 130;
    const sh = rows ? Math.max(38, Math.min(72, int(room / rows) - 6)) : 0;
    const sayRows = int((phrases.length + 1) / 2), speechH = speech ? 24 + sayRows * 48 + 52 : 0;
    const leftH = top + rows * (sh + 6) + 44 + 8 + 22 + 40;
    const total = land ? Math.max(leftH, speechH) : leftH + (speech ? speechH + 8 : 0);
    const area = holder(scr, 0, 46, W, H, total > H ? "y" : "");
    const cap = (r, color, text, size) => {
      const b = box(area, r.x, r.y, r.w, r.h, color, 16);
      centred(b, text, size, C.text).classList.add("fit");
    };
    if (np > 1) grid(np, np, 6, 0, lw, 34, 4).forEach((r, i) => cap(r, i === 0 ? C.blue : C.card, players[i].name, F.small));
    let y = top;
    const colors = ["#7C3AED", "#2563EB", "#0D9488", "#C2410C", "#BE185D", "#4D7C0F"];
    grid(ns, cols, 6, y, lw, rows ? rows * (sh + 6) - 6 : 0, 6).forEach((r, i) => cap(r, colors[i], stations[i].name, F.med));
    y += rows * (sh + 6);
    cap({ x: 6, y, w: lw, h: 44 }, C.hi, "Stop", F.med);
    y += 52;
    label(area, "Playing", F.small, C.sub, 8, y);
    label(area, "35 %", F.small, C.text, 6 + lw - 50, y);
    y += 24;
    slider(area, 6, y, lw, 34, 0.35, C.blue, 16);
    y += 42;
    if (speech) {
      const sx = land ? 244 : 6, sw = land ? W - 250 : W - 12;
      let sy = land ? 0 : y;
      label(area, "Say out loud", F.small, C.sub, sx + 2, sy + 2);
      sy += 24;
      grid(phrases.length, 2, sx, sy, sw, sayRows ? sayRows * 48 - 4 : 0, 4).forEach((r, i) => cap(r, C.card, phrases[i].label, F.small));
      sy += sayRows * 48;
      cap({ x: sx, y: sy, w: sw, h: 52 }, C.blue, "Write a message...", F.med);
    }
  }

  function codes(scr, ctx) {
    header(scr, ctx, "Codes");
    const s = ctx.state, land = ctx.land, list = items(s, "codes"), n = list.length, int = Math.trunc;
    const W = land ? 480 : 320, H = (land ? 320 : 480) - 50;
    if (!n) return;
    const cols = land ? (n <= 4 ? 2 : n <= 9 ? 3 : 5) : n <= 4 ? 1 : n <= 10 ? 2 : 3;
    const rows = Math.ceil(n / cols), min = land ? 32 : 40;
    const h = Math.max(min, Math.min(96, int((H - 6 * (rows - 1)) / rows)));
    const total = rows * h + 6 * (rows - 1);
    const area = holder(scr, 0, 46, W, H, total > H ? "y" : "");
    grid(n, cols, 8, 0, W - 16, total, 6).forEach((r, i) => {
      const b = box(area, r.x, r.y, r.w, r.h, list[i].color, 12);
      centred(b, list[i].label, F.small, C.text).classList.add("fit");
    });
  }

  function picture(scr, ctx, page) {
    const name = PICTURES[page];
    if (!name) {
      header(scr, ctx, page === "meteogram" ? "Meteogram" : page);
      centred(scr, "Your picture is shown here", F.small, C.sub);
      return;
    }
    const img = document.createElement("img");
    img.src = `assets/shots/${name}-${ctx.land ? "land" : "port"}.png`;
    img.alt = `${page} page`;
    scr.appendChild(img);
    // the back arrow of the picture
    const back = el(scr, 10, 6, 44, 32, "tap");
    back.onclick = () => ctx.go("home");
  }

  const BUILD = { home, apps, lights, smart, vacuum, radio, codes };

  // Pages the current configuration has, for the page picker.
  JC.previewPages = (state) => {
    const out = [["home", "Home"], ["apps", "Apps"]];
    for (const a of JC.apps(state)) out.push([a.key, a.label]);
    if (state.features.thermometers.on && state.features.thermometers.items.length) out.push(["graph", "Temperature graph"]);
    return out.filter(([k]) => k !== "flashlight");
  };

  JC.renderScreen = (host, state, page, land, ctx) => {
    const W = land ? 480 : 320, H = land ? 320 : 480;
    host.textContent = "";
    host.style.width = W + "px";
    host.style.height = H + "px";
    const c = { ...ctx, state, land };
    (BUILD[page] || ((scr) => picture(scr, c, page)))(host, c);
  };
})();
