#!/usr/bin/env python3
"""Render JadivClock v3 screens on a PC, without flashing.

It compiles LVGL, the real UI engine (components/jadivclock/jadivclock.h), the
static widgets of the merged config and the registration / on_load lambdas into
one host program, fills it with sample Home Assistant data and saves PNGs.

    <esphome-python> merge.py config.yaml merged.json
    python3 render.py merged.json OUT_DIR --build BUILD_DIR --lvgl LVGL_DIR \
        --roboto Roboto.ttf --mdi mdi.ttf  SHOT...

LVGL_DIR  managed_components/lvgl__lvgl of any ESPHome LVGL build
lv_conf   taken from BUILD_DIR/src/lv_conf.h (ESPHome's only-generate output)
SHOT      page[+popup]@land|port, e.g. home_page@land home_page+lamp@port

Needs g++, make and Pillow.
"""

import argparse
import glob
import json
import os
import re
import subprocess

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))

ap = argparse.ArgumentParser()
ap.add_argument("merged")
ap.add_argument("out")
ap.add_argument("--build", required=True)
ap.add_argument("--lvgl", required=True)
ap.add_argument("--roboto", required=True)
ap.add_argument("--mdi", required=True)
ap.add_argument("--work", required=True)
ap.add_argument("shots", nargs="+")
args = ap.parse_args()

cfg = json.load(open(args.merged, encoding="utf-8"))
W = os.path.abspath(args.work)
os.makedirs(f"{W}/obj", exist_ok=True)
os.makedirs(args.out, exist_ok=True)

lvgl = cfg["lvgl"]
pages = {p["id"]: p for p in lvgl["pages"]}
styles = {d["id"]: d for d in lvgl.get("style_definitions", [])}
fonts = {f["id"]: f for f in cfg.get("font", [])}
scripts = {s["id"]: s for s in cfg.get("script", [])}
globals_ = cfg.get("globals", [])
images = {i["id"] for i in cfg.get("image", []) if "id" in i}


def walk(items):
    for it in items or []:
        (kind, d), = it.items()
        d = d or {}
        yield kind, d
        yield from walk(d.get("widgets"))


widget_kind = {}
for p in lvgl["pages"] + [lvgl.get("top_layer", {})]:
    for kind, d in walk(p.get("widgets")):
        if "id" in d:
            widget_kind[d["id"]] = kind


def lam(v):
    return v["__lambda__"] if isinstance(v, dict) and "__lambda__" in v else v


def ident(name):
    if name in fonts:
        return f"F_{name}"
    if name in pages:
        return f"P_{name}"
    if widget_kind.get(name) == "keyboard":
        return f"K_{name}"
    if name in widget_kind:
        return f"wid_{name}"
    if name in scripts:
        return f"S_{name}"
    if name in images:
        return f"I_{name}"
    return f"G_{name}"


def translate(code):
    # like ESPHome: id(component).x means component->x, id(global) is its value
    def sub(m):
        name = ident(m[1])
        if not m[2]:
            return name
        return name + ("." if any(g["id"] == m[1] for g in globals_) else "->")

    return re.sub(r"\bid\((\w+)\)(\.)?", sub, str(code))


def cstr(t):
    return '"' + "".join(f"\\{b:03o}" for b in str(t).encode()) + '"'


def colour(v):
    return f"lv_color_hex(0x{int(str(v), 0):06X})"


def boolean(v):
    return str(v).lower() in ("true", "yes", "1", "on")


out = []
counter = 0


def style(obj, d, selector):
    for k, v in d.items():
        if v is None:
            continue
        if k in ("bg_color", "text_color", "border_color", "bg_grad_color"):
            out.append(f"lv_obj_set_style_{k}({obj}, {colour(v)}, {selector});")
        elif k in ("radius", "border_width", "shadow_width", "pad_row", "pad_column", "pad_all"):
            out.append(f"lv_obj_set_style_{k}({obj}, {int(v)}, {selector});")
        elif k in ("bg_opa", "text_opa"):
            o = {"TRANSP": 0, "COVER": 255}.get(v, v)
            out.append(f"lv_obj_set_style_{k}({obj}, {int(o)}, {selector});")
        elif k == "text_font":
            if v in fonts:
                out.append(f"lv_obj_set_style_text_font({obj}, F_{v}->get_lv_font(), {selector});")
        elif k == "bg_grad_dir":
            out.append(f"lv_obj_set_style_bg_grad_dir({obj}, LV_GRAD_DIR_{v}, {selector});")
        elif k == "text_align":
            out.append(f"lv_obj_set_style_text_align({obj}, LV_TEXT_ALIGN_{v}, {selector});")


def size(v):
    if isinstance(v, str) and v.endswith("%"):
        return f"lv_pct({v[:-1]})"
    if v == "SIZE_CONTENT":
        return "LV_SIZE_CONTENT"
    return str(int(v))


def widget(kind, d, parent):
    global counter
    counter += 1
    o = f"o{counter}"
    make = {"obj": "lv_obj_create", "button": "lv_button_create", "label": "lv_label_create",
            "slider": "lv_slider_create", "switch": "lv_switch_create", "keyboard": "lv_keyboard_create",
            "textarea": "lv_textarea_create", "bar": "lv_bar_create", "line": "lv_line_create",
            "image": "lv_image_create"}[kind]
    out.append(f"lv_obj_t *{o} = {make}({parent});")
    wid = d.get("id")
    if wid:
        name = ident(wid)
        out.append(f"{name}->obj = {o};" if name.startswith("K_") else f"{name} = {o};")
    if boolean(d.get("hidden", False)):
        out.append(f"lv_obj_add_flag({o}, LV_OBJ_FLAG_HIDDEN);")
    theme = lvgl.get("theme", {}).get(kind)
    if theme:
        style(o, theme, 0)
    st = d.get("styles")
    for name in ([st] if isinstance(st, str) else st or []):
        style(o, styles[name], 0)
    style(o, d, 0)
    for part, sel in (("indicator", "LV_PART_INDICATOR"), ("knob", "LV_PART_KNOB"), ("items", "LV_PART_ITEMS")):
        if part in d:
            style(o, d[part], sel)
    if "width" in d:
        out.append(f"lv_obj_set_width({o}, {size(d['width'])});")
    if "height" in d:
        out.append(f"lv_obj_set_height({o}, {size(d['height'])});")
    if "scrollable" in d and not boolean(d["scrollable"]):
        out.append(f"lv_obj_remove_flag({o}, LV_OBJ_FLAG_SCROLLABLE);")
    if "scrollbar_mode" in d:
        out.append(f"lv_obj_set_scrollbar_mode({o}, LV_SCROLLBAR_MODE_{d['scrollbar_mode']});")
    if kind == "textarea":
        out.append(f"lv_textarea_set_placeholder_text({o}, {cstr(d.get('placeholder_text', ''))});")
        if boolean(d.get("one_line", False)):
            out.append(f"lv_textarea_set_one_line({o}, true);")
    x, y = int(d.get("x", 0)), int(d.get("y", 0))
    if "align" in d:
        out.append(f"lv_obj_align({o}, LV_ALIGN_{d['align']}, {x}, {y});")
    elif "x" in d or "y" in d:
        out.append(f"lv_obj_set_pos({o}, {x}, {y});")
    if isinstance(d.get("layout"), dict) and str(d["layout"].get("type", "")).upper() == "FLEX":
        flow = str(d["layout"].get("flex_flow", "ROW_WRAP")).upper()
        out.append(f"lv_obj_set_flex_flow({o}, LV_FLEX_FLOW_{flow});")
        style(o, d["layout"], 0)
    if kind == "label":
        out.append(f"lv_label_set_text({o}, {cstr(lam(d.get('text', '')) if not isinstance(d.get('text'), dict) else '')});")
        if "long_mode" in d:
            mode = str(d["long_mode"]).replace("DOT", "DOTS").replace("DOTSS", "DOTS")
            out.append(f"lv_label_set_long_mode({o}, LV_LABEL_LONG_MODE_{mode});")
    if kind in ("slider", "bar"):
        prefix = "lv_slider" if kind == "slider" else "lv_bar"
        out.append(f"{prefix}_set_range({o}, {int(d.get('min_value', 0))}, {int(d.get('max_value', 100))});")
        out.append(f"{prefix}_set_value({o}, {int(d.get('value', 0))}, LV_ANIM_OFF);")
    if kind == "switch" and boolean((d.get("state") or {}).get("checked", False)):
        out.append(f"lv_obj_add_state({o}, LV_STATE_CHECKED);")
    for child in d.get("widgets") or []:
        (k, v), = child.items()
        widget(k, v or {}, o)
    if kind == "keyboard" and d.get("textarea"):
        out.append(f"lv_keyboard_set_textarea({o}, wid_{d['textarea']});")


# ---------------------------------------------------------------- the program

boot = []
for item in cfg["esphome"].get("on_boot", []):
    if int(item.get("priority", 0)) in (800, 700, 650):
        for action in item.get("then", []):
            if "lambda" in action:
                boot.append((int(item["priority"]), translate(lam(action["lambda"]))))
boot.sort(key=lambda b: -b[0])


def script_lambdas(name, preset):
    body = []
    for action in scripts[name].get("then", []):
        if "lambda" in action:
            body.append("[&]() {\n" + translate(lam(action["lambda"])) + "\n}();")
    return "{\n" + preset + "\n" + "\n".join(body) + "\n}"


def popup_code(name):
    if name == "lamp":
        return script_lambdas("lamp_open", "const int which = 0;") + script_lambdas("lamp_sync", "")
    if name.startswith("code"):
        return f"jc::S().code_open({int(name[4:] or 0)});"
    if name == "popup":
        return ('lv_label_set_text(wid_lbl_popup, "Dinner is ready, come downstairs!");\n'
                "lv_obj_remove_flag(wid_popup_dialog, LV_OBJ_FLAG_HIDDEN);")
    if name == "answer":
        return ('lv_label_set_text(wid_lbl_bc_answer, "Answer from Kitchen panel:\\nYes, in five minutes");\n'
                "lv_obj_remove_flag(wid_bc_answer_dlg, LV_OBJ_FLAG_HIDDEN);")
    if name == "ring":
        return ('lv_label_set_text(wid_lbl_ring_text, "Time is up!");\n'
                "lv_obj_remove_flag(wid_ring_dlg, LV_OBJ_FLAG_HIDDEN);")
    return f"lv_obj_remove_flag(wid_{name}, LV_OBJ_FLAG_HIDDEN);"


shots = []
for spec in args.shots:
    head, mode = spec.split("@")
    page, _, popup = head.partition("+")
    if page not in pages:
        print(f"skipping {spec}: no page {page}")
        continue
    shots.append((spec, page, popup, mode == "land"))

bodies = []
for i, (spec, pid, popup, land) in enumerate(shots):
    out = []
    p = pages[pid]
    out.append(f"jc::S().landscape = {str(land).lower()};")
    out.append(f"ui_mode_set({str(land).lower()});")
    out.append("lv_obj_t *scr = lv_obj_create(NULL);")
    out.append(f"P_{pid}->obj = scr;")
    style("scr", p, 0)
    if "scrollable" in p and not boolean(p["scrollable"]):
        out.append("lv_obj_remove_flag(scr, LV_OBJ_FLAG_SCROLLABLE);")
    for child in p.get("widgets") or []:
        (k, v), = child.items()
        widget(k, v or {}, "scr")
    out.append("lv_obj_clean(lv_display_get_layer_top(disp));")
    for child in lvgl.get("top_layer", {}).get("widgets") or []:
        (k, v), = child.items()
        widget(k, v or {}, "lv_display_get_layer_top(disp)")
    out.append("lv_screen_load(scr);")
    if pid == "home_page":
        out.append("jc::home_build(scr);")
    for ev in p.get("on_load") or []:
        if "lambda" in ev:
            out.append("[&]() {\n" + translate(lam(ev["lambda"])) + "\n}();")
        elif "script.execute" in ev and ev["script.execute"] in scripts:
            out.append(script_lambdas(ev["script.execute"], ""))
    refresh = {"timer_page": "timer_refresh", "alarm_page": "alarm_refresh", "stopwatch_page": "sw_refresh",
               "countdown_page": "countdown_refresh", "year_page": "year_refresh", "memory_page": "pex_new"}
    if pid in refresh and refresh[pid] in scripts:
        if refresh[pid] == "pex_new":
            out.append(script_lambdas("pex_new", "") + script_lambdas("pex_draw", ""))
        else:
            out.append(script_lambdas(refresh[pid], ""))
    if pid == "todo_page":
        out.append('lv_label_set_text(wid_lbl_todo_clock, "14:52");')
    if popup:
        out.append(popup_code(popup))
    out.append(f'shoot(scr, "{W}/{i}.ppm");')
    bodies.append(f"static void shot{i}(void) {{\n  " + "\n  ".join(out) + "\n}")

# declarations
decl = []
for name in fonts:
    decl.append(f"static FontStub *F_{name};")
for name in pages:
    decl.append(f"static PageStub P_obj_{name}; static PageStub *P_{name} = &P_obj_{name};")
for name, kind in widget_kind.items():
    if kind == "keyboard":
        decl.append(f"static PageStub K_obj_{name}; static PageStub *K_{name} = &K_obj_{name};")
    else:
        decl.append(f"static lv_obj_t *wid_{name};")
for name in scripts:
    decl.append(f"static Stub S_obj_{name}; static Stub *S_{name} = &S_obj_{name};")
for name in images:
    decl.append(f"static ImageStub I_obj_{name}; static ImageStub *I_{name} = &I_obj_{name};")
for g in globals_:
    init = g.get("initial_value")
    t = g["type"]
    decl.append(f"static {t} G_{g['id']}" + (f" = {init};" if init is not None else "{};"))
# components lambdas may name
for extra in ("backlight", "wifi_rssi", "esp_temp", "wifi_ip", "sntp_time", "my_display", "sw_rain_warn"):
    if extra not in widget_kind:
        decl.append(f"static ComponentStub C_{extra}_obj; static ComponentStub *G_{extra} = &C_{extra}_obj;")

load = "\n  ".join(
    f"F_{k} = load(\"{args.mdi if 'icon' in k else args.roboto}\", {int(f['size'])});" for k, f in fonts.items())

sizes = [(480, 320) if land else (320, 480) for _, _, _, land in shots]

main = f"""#include <cstdio>
#include <cstdlib>
#include <ctime>
#include <cmath>
#include <array>
#include <string>
#include <vector>
#include "lvgl.h"
#include "jadivclock.h"

struct FontStub {{ const lv_font_t *f; const lv_font_t *get_lv_font() const {{ return f; }} }};
struct PageStub {{ lv_obj_t *obj; }};
struct Stub {{
  template<typename... A> void execute(A...) {{}}
  void stop() {{}}
  bool is_running() {{ return false; }}
}};
struct ImageStub {{ int get_width() {{ return 0; }} lv_image_dsc_t *get_lv_image_dsc() {{ return nullptr; }} }};
struct ComponentStub {{ float state = 0; bool has_state() {{ return false; }} }};
namespace esphome {{
namespace online_image {{ using OnlineImage = ImageStub; }}
inline uint32_t random_uint32() {{ return rand(); }}
struct ESPTime {{
  int second, minute, hour, day_of_week, day_of_month, day_of_year, month, year;
  long timestamp;
  bool is_valid() const {{ return true; }}
  void recalc_timestamp_local() {{ timestamp = (year - 2027) * 365L * 86400 + (month - 1) * 30L * 86400 + (day_of_month - 1) * 86400L; }}
}};
}}
using esphome::ESPTime;
static uint32_t millis() {{ return 123456; }}
struct ClockStub {{ ESPTime now() {{ return ESPTime{{0, 52, 14, 6, 1, 1, 1, 2027, 53520}}; }} }};

{chr(10).join(d for d in decl if 'G_sntp_time' not in d)}
static ClockStub C_clock; static ClockStub *G_sntp_time = &C_clock;

static void ui_mode_set(bool land) {{ {"G_ui_mode = land ? \"dashboard\" : \"phone\";" if any(g['id'] == 'ui_mode' for g in globals_) else "(void) land;"} }}

static uint8_t buf[480 * 480 / 4 * 2 + 64] __attribute__((aligned(64)));
static uint16_t fb[480 * 480];
static int W_, H_;
static lv_display_t *disp;
static FontStub *load(const char *path, int size) {{
  FILE *f = fopen(path, "rb");
  if (!f) {{ fprintf(stderr, "no font %s\\n", path); exit(2); }}
  fseek(f, 0, SEEK_END); long n = ftell(f); rewind(f);
  void *m = malloc(n); if (fread(m, 1, n, f) != (size_t) n) exit(2); fclose(f);
  return new FontStub{{lv_tiny_ttf_create_data(m, n, size)}};
}}
static void flush(lv_display_t *d, const lv_area_t *a, uint8_t *px) {{
  uint16_t *p = (uint16_t *) px;
  for (int y = a->y1; y <= a->y2; y++)
    for (int x = a->x1; x <= a->x2; x++) fb[y * W_ + x] = *p++;
  lv_display_flush_ready(d);
}}
static void shoot(lv_obj_t *scr, const char *path) {{
  lv_obj_update_layout(scr);
  lv_obj_invalidate(scr);
  lv_obj_invalidate(lv_display_get_layer_top(disp));
  lv_refr_now(disp);
  FILE *f = fopen(path, "wb");
  fprintf(f, "P6 %d %d 255\\n", W_, H_);
  for (int i = 0; i < W_ * H_; i++) {{
    const uint16_t v = (uint16_t) ((fb[i] >> 8) | (fb[i] << 8));
    const int r = v >> 11, g = (v >> 5) & 63, b = v & 31;
    fputc((r << 3) | (r >> 2), f); fputc((g << 2) | (g >> 4), f); fputc((b << 3) | (b >> 2), f);
  }}
  fclose(f);
}}

// Registration lambdas of the packages.
static void boot(void) {{
{chr(10).join("[&]() {" + chr(10) + code + chr(10) + "}();" for _, code in boot)}
}}

// What Home Assistant and the network would deliver.
static void sample(void) {{
  auto &s = jc::S();
  s.clock = "14:52"; s.date = "Fri 1 Jan 2027"; s.greeting = "Hello Alex · 12° outside";
  s.outside = "12° outside"; s.wifi = "WiFi -58 dBm"; s.online = true; s.unread = s.has_messages ? 2 : 0;
  int i = 0;
  for (auto &l : s.lights) {{ l.on = i % 3 != 1; l.brightness = i % 2 ? 100 : 166; l.kelvin = 3000; i++; }}
  i = 0;
  for (auto &t : s.thermos) {{
    t.temp = 12.3f + i * 3.1f; t.hum = t.humidity[0] ? 48 + i * 7 : NAN; t.trend_ref = t.temp - 0.4f * (i % 3 - 1);
    t.history.clear();
    for (int k = 0; k < 48; k++) t.history.push_back(t.temp - 2 + 2 * sinf(k / 7.6f + i) + 0.15f * sinf(k * 1.7f));
    i++;
  }}
  for (auto &d : s.sliders) d.value = d.min + (d.max - d.min) * 0.6f;
  for (auto &p : s.players) {{ p.state = "playing"; p.volume = 0.35f; }}
  s.vac.state = "docked"; s.vac.status = "Charging"; s.vac.room = "Living room"; s.vac.battery = 87; s.vac.progress = 0;
  s.event.message = "Dentist check-up"; s.event.start = "2027-01-04 09:30:00";
  s.wx_temp = 11; s.wx_code = 2;
{{sample_extra}}
}}

{chr(10).join(bodies)}

int main(void) {{
  lv_init();
  {load}
  boot();
  sample();
"""

samples = []
have = {g["id"] for g in globals_}
if "todo_v_title" in have:
    samples.append("""  G_todo_v_title = {"Pay the electricity bill and check last month's invoice", "Buy milk", "Water the plants", "Dentist check-up", "Order filament"};
  G_todo_v_time = {"09:00", "14:00-15:00", "18:30", "09:30", "all day"};
  G_todo_v_id = {"1", "2", "3", "", "5"};
  G_todo_v_flag = {1, 2, 4 | 8, 16, 3};
  G_todo_loaded = true;""")
if "cal_v_title" in have:
    samples.append("""  G_cal_state = 1;
  G_cal_info = {1, 2, 3, 4, 5, 6, 7, 5, 6, 0, 1, 2, 3, 4, 640, 0};
  G_cal_v_title = {"Kick-off", "Dentist check-up", "Meeting", "Lunch with Sam", "Car service", "Football", "Grandma's birthday", "Dinner", "Invoices", "Observatory"};
  G_cal_v_day = {0, 0, 1, 1, 2, 2, 3, 4, 5, 6};
  G_cal_v_s = {600, 570, 690, 780, 615, 660, -1, 1140, 600, 1200};
  G_cal_v_e = {660, 690, 750, 840, 720, 780, -1, 1260, 690, 1320};""")
if "wx_ok" in have:
    samples.append("""  G_wx_ok = true; G_wx_n = 7; G_wx_dow = 5; G_wx_hours = 168;
  G_wx_cur = {11.4f, 2, 8, 71};
  G_wx_code = {0, 2, 63, 3, 95, 71, 1};
  G_wx_max = {21, 20, 19, 18, 17, 16, 15};
  G_wx_min = {11, 11, 12, 12, 13, 13, 14};
  G_wx_mm = {0, 0, 4.2f, 0.3f, 12, 2, 0};
  G_wx_pp = {5, 20, 80, 30, 95, 60, 10};
  for (int i = 0; i < 168; i++) G_wx_hour[i] = 14 + 6 * sinf((i % 24 - 9) / 24.0f * 6.283f) - i / 60.0f;""")
if "notif_history" in have:
    samples.append(r"""  G_notif_history = "15:02  Dinner is ready, come downstairs before it gets cold!\n14:40  ¿Quién está en casa? Señor Muñoz\n13:11  Žltý kôň úpel ďábelské ódy\n09:05  Kitchen panel: Yes";""")
main = main.replace("{sample_extra}", "\n".join(samples))

for i, (w, h) in enumerate(sizes):
    main += f"""  W_ = {w}; H_ = {h};
  disp = lv_display_create(W_, H_);
  lv_display_set_color_format(disp, LV_COLOR_FORMAT_RGB565_SWAPPED);
  lv_display_set_buffers(disp, buf, NULL, W_ * H_ / 4 * 2, LV_DISPLAY_RENDER_MODE_PARTIAL);
  lv_display_set_flush_cb(disp, flush);
  lv_display_set_default(disp);
  shot{i}();
"""
main += "  return 0;\n}\n"
open(f"{W}/main.cpp", "w").write(main)

# ------------------------------------------------------------------- compile

conf = open(f"{args.build}/src/lv_conf.h").read()
for k, v in (("LV_USE_STDLIB_MALLOC", "LV_STDLIB_CLIB"), ("LV_COLOR_FORMAT_DEFAULT", "LV_COLOR_FORMAT_RGB565_SWAPPED"),
             ("LV_DRAW_BUF_ALIGN", "4")):
    conf = re.sub(rf"(?m)^#define {k} .*$", f"#define {k} {v}", conf)
conf += "\n#define LV_USE_TINY_TTF 1\n#define LV_TINY_TTF_FILE_SUPPORT 0\n"
if not os.path.exists(f"{W}/lv_conf.h") or open(f"{W}/lv_conf.h").read() != conf:
    open(f"{W}/lv_conf.h", "w").write(conf)
    if os.path.exists(f"{W}/liblvgl.a"):
        os.remove(f"{W}/liblvgl.a")

LVGL = os.path.abspath(args.lvgl)
flags = f"-O1 -w -DLV_CONF_INCLUDE_SIMPLE -I{W} -I{LVGL} -I{LVGL}/src -I{REPO}/components/jadivclock"
if not os.path.exists(f"{W}/liblvgl.a"):
    srcs = glob.glob(f"{LVGL}/src/**/*.c", recursive=True)
    mk = [f"CFLAGS = {flags}", "OBJS = " + " ".join(f"obj/{i}.o" for i in range(len(srcs))),
          "liblvgl.a: $(OBJS)\n\tar rcs $@ $(OBJS)"]
    mk += [f"obj/{i}.o: {s} lv_conf.h\n\tgcc $(CFLAGS) -c $< -o $@" for i, s in enumerate(srcs)]
    open(f"{W}/Makefile", "w").write("\n".join(mk) + "\n")
    subprocess.run(["make", "-s", "-j4", "-C", W], check=True)
subprocess.run(f"g++ -std=gnu++17 {flags} {W}/main.cpp {W}/liblvgl.a -lm -o {W}/shot", shell=True, check=True)
subprocess.run([f"{W}/shot"], check=True)

for i, (spec, *_rest) in enumerate(shots):
    name = spec.replace("@", "-").replace("+", "-")
    Image.open(f"{W}/{i}.ppm").convert("RGB").save(f"{args.out}/{name}.png")
print(f"saved {len(shots)} screens to {args.out}")
