#pragma once
// JadivClock UI engine (header only).
//
// The packages in packages/v3 fill State with whatever the user configured and
// call the *_build() functions, which lay the pages out at runtime. Nothing in
// here depends on ESPHome: it only needs LVGL, so it can also be compiled on a
// PC to render previews (tools/render).
//
// Home Assistant actions are not called from here. Widgets call the std::function
// hooks in State, which the packages point at ESPHome scripts.

#include <lvgl.h>

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <string>
#include <vector>

namespace jc {

// ---------------------------------------------------------------- constants --

constexpr uint32_t C_BG = 0x000000;
constexpr uint32_t C_CARD = 0x1A1A1A;
constexpr uint32_t C_CARD_HI = 0x2A2A2A;
constexpr uint32_t C_TRACK = 0x333333;
constexpr uint32_t C_TEXT = 0xFFFFFF;
constexpr uint32_t C_SUB = 0xD6DAE3;
constexpr uint32_t C_DIM = 0x8E95A3;
constexpr uint32_t C_BLUE = 0x0EA5E9;
constexpr uint32_t C_ICY = 0x7DD3FC;
constexpr uint32_t C_CURVE = 0x34D399;
constexpr uint32_t C_COOL = 0xD6E8FF;

// Material Design Icons glyphs (all of them are listed in the fonts of core.yaml)
constexpr const char *I_BULB = "\U000F0335";
constexpr const char *I_VACUUM = "\U000F070D";
constexpr const char *I_CALENDAR = "\U000F00EF";
constexpr const char *I_COG = "\U000F0493";
constexpr const char *I_APPS = "\U000F003B";
constexpr const char *I_BACK = "\U000F004D";
constexpr const char *I_LEFT = "\U000F0141";
constexpr const char *I_RIGHT = "\U000F0142";
constexpr const char *I_UP = "\U000F0143";
constexpr const char *I_DOWN = "\U000F0140";
constexpr const char *I_STOP = "\U000F04DB";
constexpr const char *I_DOCK = "\U000F05F8";

constexpr int MAX_LIGHTS = 8;
constexpr int MAX_THERMOS = 6;
constexpr int MAX_TILES = 6;
constexpr int HISTORY = 48;  // one point per half hour, 24 h

// -------------------------------------------------------------------- model --

struct Light {
  const char *name;
  const char *entity;
  bool color_temp;
  bool on = false;
  float brightness = NAN;  // 0..255 as Home Assistant reports it
  float kelvin = NAN;
};

struct Thermo {
  const char *name;
  const char *temperature;
  const char *humidity;  // "" when there is none
  bool outdoor;
  float temp = NAN;
  float hum = NAN;
  float trend_ref = NAN;
  std::vector<float> history;
};

struct Slider {
  const char *name;
  const char *entity;
  float min;
  float max;
  float step;
  float value = NAN;
};

struct Player {
  const char *name;
  const char *entity;
  std::string state;
  float volume = NAN;
};

struct Station {
  const char *name;
  const char *url;
  std::vector<const char *> scripts;  // one per player, "" = play the url
  uint32_t color;
};

struct Phrase {
  const char *label;
  const char *text;
};

struct Code {
  const char *label;
  const char *question;
  const char *entity;
  uint32_t color;
  std::vector<const char *> values;  // non-empty: choose a value
  const char *value_entity;
  int min;
  int max;  // max > min with a value_entity and no values: slider dialog
};

struct Vacuum {
  std::string state, status, room;
  float battery = NAN;
  float progress = NAN;
  bool has_battery = false;
  bool has_progress = false;
};

struct Event {
  std::string message, start, all_day;
};

struct App {
  const char *key;
  const char *label;
  const char *icon;
  uint32_t color;  // icon
  uint32_t tint;   // tile background
  int order;
  std::function<void()> open;
};

struct Fonts {
  const lv_font_t *icon = nullptr;    // MDI 32
  const lv_font_t *icon_s = nullptr;  // MDI 22
  const lv_font_t *big = nullptr;     // 64, digits only
  const lv_font_t *xl = nullptr;      // 40
  const lv_font_t *status = nullptr;  // 26
  const lv_font_t *med = nullptr;     // 20
  const lv_font_t *small = nullptr;   // 16
  const lv_font_t *tiny = nullptr;    // 12
};

struct State {
  Fonts f;
  bool landscape = true;
  uint32_t accent = 0xFF8A00;
  bool dirty = true;

  std::vector<Light> lights;
  std::vector<Thermo> thermos;
  std::vector<Slider> sliders;
  std::vector<Player> players;
  std::vector<Station> stations;
  std::vector<Phrase> phrases;
  std::vector<Code> codes;
  Vacuum vac;
  Event event;
  std::vector<App> apps;

  // home screen composition, per orientation; empty = automatic
  std::vector<std::string> home_land, home_port, dock_land, dock_port;

  // header texts, refreshed once a second
  std::string clock = "--:--", date, greeting, outside, wifi;
  bool online = true;
  int unread = 0;

  // which features are installed
  bool has_vacuum = false, has_calendar = false, has_weather = false, has_messages = false, has_tts = false;

  // weather tile
  float wx_temp = NAN;
  int wx_code = -1;
  const char *wx_label = "Weather";

  int graph_room = 0;
  int radio_player = 0;
  bool rv_active = false;

  // ---- hooks, set by the packages -----------------------------------------
  std::function<void()> apps_open, settings_open, messages_open, calendar_open, vacuum_open, weather_open;
  std::function<void(int)> light_open, light_toggle, graph_open, radio_play;
  std::function<void(int, int)> light_brightness, light_kelvin;
  std::function<void(int, float)> slider_set;
  std::function<void(const char *)> vac_command;  // "start", "pause", "dock"
  std::function<void()> rv_toggle, rv_release;
  std::function<void(const char *)> rv_press;  // "forward", "left", ...
  std::function<void()> radio_stop, radio_write;
  std::function<void(float)> radio_volume;
  std::function<void(const char *)> radio_say;
  std::function<void(int, const char *)> code_send;  // value may be nullptr
  std::function<void(int)> code_open;
  std::function<void(lv_obj_t *, int, int)> map_build;  // card, width, height
  std::function<void()> todo_today, todo_overdue, image_open, notify_clear;
  std::function<void(const std::string &)> notify;  // message history
  std::function<bool()> busy;  // ringing / flashlight: no night clock
  std::function<bool()> stay;  // a page meant to be watched: no auto return
  std::vector<std::function<void()>> on_home;     // run when going home
  std::vector<std::function<void()>> refreshers;  // run with refresh()
};

inline State &S() {
  static State s;
  return s;
}

// ------------------------------------------------------------- registration --

inline void add_light(const char *name, const char *entity, bool color_temp) {
  if ((int) S().lights.size() < MAX_LIGHTS) S().lights.push_back(Light{name, entity, color_temp});
}
inline void add_thermo(const char *name, const char *temp, const char *hum, bool outdoor) {
  if ((int) S().thermos.size() < MAX_THERMOS) {
    Thermo t{name, temp, hum, outdoor};
    S().thermos.push_back(t);
  }
}
inline void add_app(const char *key, const char *label, const char *icon, uint32_t color, uint32_t tint, int order,
                    std::function<void()> open) {
  auto &v = S().apps;
  for (const App &a : v)
    if (strcmp(a.key, key) == 0) return;  // several packages share one page
  auto it = v.begin();
  while (it != v.end() && it->order <= order) ++it;
  v.insert(it, App{key, label, icon, color, tint, order, std::move(open)});
}
inline const App *find_app(const std::string &key) {
  for (const App &a : S().apps)
    if (key == a.key) return &a;
  return nullptr;
}

// Home Assistant sends states as text; "unavailable" and friends become NaN.
inline float to_float(const std::string &s) {
  char *end = nullptr;
  const float v = strtof(s.c_str(), &end);
  return s.empty() || end == s.c_str() ? NAN : v;
}

// ------------------------------------------------------------------ widgets --

struct Rect {
  int x, y, w, h;
};

// n cells in at most `cols` columns filling W x H. An incomplete last row is
// stretched, so there is never an empty cell.
inline std::vector<Rect> grid(int n, int cols, int x0, int y0, int W, int H, int gap) {
  std::vector<Rect> out;
  if (n <= 0 || cols <= 0) return out;
  if (cols > n) cols = n;
  const int rows = (n + cols - 1) / cols;
  int done = 0;
  for (int r = 0; r < rows; r++) {
    const int in_row = std::min(cols, n - done);
    const int y = y0 + r * (H + gap) / rows;
    const int h = y0 + (r + 1) * (H + gap) / rows - gap - y;
    for (int c = 0; c < in_row; c++) {
      const int x = x0 + c * (W + gap) / in_row;
      const int w = x0 + (c + 1) * (W + gap) / in_row - gap - x;
      out.push_back(Rect{x, y, w, h});
    }
    done += in_row;
  }
  return out;
}

inline void plain(lv_obj_t *o) {
  lv_obj_set_style_border_width(o, 0, LV_PART_MAIN);
  lv_obj_set_style_shadow_width(o, 0, LV_PART_MAIN);
  lv_obj_set_style_pad_all(o, 0, LV_PART_MAIN);
  lv_obj_set_style_outline_width(o, 0, LV_PART_MAIN);
  lv_obj_remove_flag(o, LV_OBJ_FLAG_SCROLLABLE);
}

inline lv_obj_t *box(lv_obj_t *parent, int x, int y, int w, int h, uint32_t color, int radius) {
  lv_obj_t *o = lv_obj_create(parent);
  plain(o);
  lv_obj_set_pos(o, x, y);
  lv_obj_set_size(o, w, h);
  lv_obj_set_style_bg_color(o, lv_color_hex(color), LV_PART_MAIN);
  lv_obj_set_style_bg_opa(o, LV_OPA_COVER, LV_PART_MAIN);
  lv_obj_set_style_radius(o, radius, LV_PART_MAIN);
  return o;
}

// An invisible container; scrollable along `dir` when it is not LV_DIR_NONE.
inline lv_obj_t *holder(lv_obj_t *parent, int x, int y, int w, int h, lv_dir_t dir = LV_DIR_NONE) {
  lv_obj_t *o = box(parent, x, y, w, h, C_BG, 0);
  lv_obj_set_style_bg_opa(o, LV_OPA_TRANSP, LV_PART_MAIN);
  lv_obj_remove_flag(o, LV_OBJ_FLAG_CLICKABLE);
  if (dir != LV_DIR_NONE) {
    lv_obj_add_flag(o, LV_OBJ_FLAG_SCROLLABLE);
    lv_obj_add_flag(o, LV_OBJ_FLAG_CLICKABLE);
    lv_obj_set_scroll_dir(o, dir);
    lv_obj_set_scrollbar_mode(o, LV_SCROLLBAR_MODE_AUTO);
  }
  return o;
}

inline lv_obj_t *label(lv_obj_t *parent, const lv_font_t *font, uint32_t color, int x, int y, const char *text) {
  lv_obj_t *l = lv_label_create(parent);
  if (font) lv_obj_set_style_text_font(l, font, LV_PART_MAIN);
  lv_obj_set_style_text_color(l, lv_color_hex(color), LV_PART_MAIN);
  lv_obj_set_pos(l, x, y);
  lv_label_set_text(l, text);
  return l;
}

// One line cut with "..." at `w` pixels (`lines` lines tall).
inline lv_obj_t *label_fit(lv_obj_t *parent, const lv_font_t *font, uint32_t color, int x, int y, int w,
                           const char *text, int lines = 1) {
  lv_obj_t *l = label(parent, font, color, x, y, text);
  lv_obj_set_size(l, w, lv_font_get_line_height(font) * lines);
  lv_label_set_long_mode(l, LV_LABEL_LONG_MODE_DOTS);
  return l;
}

inline lv_obj_t *centred(lv_obj_t *parent, const lv_font_t *font, uint32_t color, const char *text, int dx = 0,
                         int dy = 0) {
  lv_obj_t *l = label(parent, font, color, 0, 0, text);
  lv_obj_align(l, LV_ALIGN_CENTER, dx, dy);
  return l;
}

inline void set_text(lv_obj_t *l, const std::string &s) {
  if (l && strcmp(lv_label_get_text(l), s.c_str()) != 0) lv_label_set_text(l, s.c_str());
}

inline lv_obj_t *button(lv_obj_t *parent, int x, int y, int w, int h, uint32_t color, int radius) {
  lv_obj_t *o = lv_button_create(parent);
  plain(o);
  lv_obj_set_pos(o, x, y);
  lv_obj_set_size(o, w, h);
  lv_obj_set_style_bg_color(o, lv_color_hex(color), LV_PART_MAIN);
  lv_obj_set_style_bg_opa(o, LV_OPA_COVER, LV_PART_MAIN);
  lv_obj_set_style_radius(o, radius, LV_PART_MAIN);
  return o;
}

// A card that reacts to a tap: lighter while pressed.
inline lv_obj_t *card_button(lv_obj_t *parent, const Rect &r, uint32_t color = C_CARD) {
  lv_obj_t *o = button(parent, r.x, r.y, r.w, r.h, color, 16);
  if (color == C_CARD) lv_obj_set_style_bg_color(o, lv_color_hex(C_TRACK), (lv_style_selector_t) LV_PART_MAIN | (lv_style_selector_t) LV_STATE_PRESSED);
  return o;
}

inline void on_click(lv_obj_t *o, lv_event_cb_t cb, int arg = 0) {
  lv_obj_add_event_cb(o, cb, LV_EVENT_CLICKED, (void *) (intptr_t) arg);
}
inline int arg_of(lv_event_t *e) { return (int) (intptr_t) lv_event_get_user_data(e); }
inline lv_obj_t *target_of(lv_event_t *e) { return (lv_obj_t *) lv_event_get_target(e); }

inline lv_obj_t *slider(lv_obj_t *parent, int x, int y, int w, int h, int min, int max, uint32_t fill, int radius) {
  lv_obj_t *s = lv_slider_create(parent);
  lv_obj_set_pos(s, x, y);
  lv_obj_set_size(s, w, h);
  lv_slider_set_range(s, min, max);
  lv_obj_set_style_radius(s, radius, LV_PART_MAIN);
  lv_obj_set_style_bg_color(s, lv_color_hex(C_TRACK), LV_PART_MAIN);
  lv_obj_set_style_bg_opa(s, LV_OPA_COVER, LV_PART_MAIN);
  lv_obj_set_style_pad_all(s, 0, LV_PART_MAIN);
  lv_obj_set_style_radius(s, radius, LV_PART_INDICATOR);
  lv_obj_set_style_bg_color(s, lv_color_hex(fill), LV_PART_INDICATOR);
  lv_obj_set_style_bg_opa(s, LV_OPA_COVER, LV_PART_INDICATOR);
  lv_obj_set_style_bg_opa(s, LV_OPA_TRANSP, LV_PART_KNOB);
  lv_obj_set_style_border_width(s, 0, LV_PART_KNOB);
  lv_obj_set_style_shadow_width(s, 0, LV_PART_KNOB);
  lv_obj_set_style_pad_all(s, 0, LV_PART_KNOB);
  return s;
}
inline void set_slider(lv_obj_t *s, int v) {
  if (s && !lv_obj_has_state(s, LV_STATE_PRESSED)) lv_slider_set_value(s, v, LV_ANIM_OFF);
}

// ------------------------------------------------------------------ formats --

inline std::string number(float v, const char *fmt) {
  if (std::isnan(v)) return "--";
  char b[32];
  snprintf(b, sizeof(b), fmt, v);
  return b;
}
inline int light_percent(const Light &l) {
  if (!l.on) return 0;
  return std::isnan(l.brightness) ? 100 : (int) lroundf(l.brightness / 2.55f);
}
inline std::string light_text(const Light &l) {
  if (!l.on) return "Off";
  char b[12];
  snprintf(b, sizeof(b), "%d %%", light_percent(l));
  return b;
}
// "YYYY-MM-DD HH:MM:SS" -> "4.1. 09:30" (all day: "4.1.")
inline std::string event_when(const Event &e) {
  int y, mo, d, h = 0, mi = 0;
  if (e.message.empty() || sscanf(e.start.c_str(), "%d-%d-%d %d:%d", &y, &mo, &d, &h, &mi) < 3) return "";
  char b[24];
  if (e.all_day == "on" || e.all_day == "True")
    snprintf(b, sizeof(b), "%d.%d.", d, mo);
  else
    snprintf(b, sizeof(b), "%d.%d. %02d:%02d", d, mo, h, mi);
  return b;
}

// WMO weather codes as Open-Meteo reports them
inline const char *wx_icon(int c) {
  if (c < 0) return "\U000F0595";
  if (c == 0) return "\U000F0599";
  if (c <= 2) return "\U000F0595";
  if (c == 3) return "\U000F0590";
  if (c == 45 || c == 48) return "\U000F0591";
  if (c >= 95) return c >= 96 ? "\U000F067E" : "\U000F0593";
  if ((c >= 71 && c <= 77) || c == 85 || c == 86) return "\U000F0598";
  if (c == 65 || c == 67 || c == 82) return "\U000F0596";
  return "\U000F0597";
}
inline uint32_t wx_tint(int c) {
  if (c <= 2) return 0xFFC233;
  if (c == 3 || c == 45 || c == 48) return 0xB4BAC6;
  if (c >= 95) return 0xFFB020;
  return 0x4AA8FF;
}
inline const char *wx_text(int c) {
  if (c < 0) return "";
  if (c == 0) return "Clear";
  if (c <= 2) return "Partly cloudy";
  if (c == 3) return "Cloudy";
  if (c == 45 || c == 48) return "Fog";
  if (c >= 51 && c <= 57) return "Drizzle";
  if (c >= 61 && c <= 67) return "Rain";
  if (c >= 71 && c <= 77) return "Snow";
  if (c >= 80 && c <= 82) return "Showers";
  if (c >= 95) return "Storm";
  return "";
}

// =================================================================== HOME ====

struct Tile {
  int kind;  // 0 light, 1 temp, 2 vacuum, 3 calendar, 4 weather, 5 slider, 6 app
  int idx;
  const App *app;
  lv_obj_t *a = nullptr, *b = nullptr, *c = nullptr, *d = nullptr;
};

struct HomeUi {
  std::vector<Tile> tiles;
  lv_obj_t *clock = nullptr, *date = nullptr, *greeting = nullptr, *wifi = nullptr;
  lv_obj_t *notif = nullptr, *notif_text = nullptr;
};
inline HomeUi &home_ui() {
  static HomeUi h;
  return h;
}

// "light:1" -> Tile. Returns false when the thing is not configured, so that it
// takes no space on the screen.
inline bool parse_tile(const std::string &key, Tile &t) {
  const size_t colon = key.find(':');
  const std::string kind = key.substr(0, colon);
  const std::string rest = colon == std::string::npos ? "" : key.substr(colon + 1);
  const int n = atoi(rest.c_str()) - 1;  // 1-based in YAML
  t = Tile{0, 0, nullptr};
  t.idx = n;
  if (kind == "light") return n >= 0 && n < (int) S().lights.size() && (t.kind = 0, true);
  if (kind == "temp") return n >= 0 && n < (int) S().thermos.size() && (t.kind = 1, true);
  if (kind == "vacuum") return S().has_vacuum && (t.kind = 2, true);
  if (kind == "calendar") return S().has_calendar && (t.kind = 3, true);
  if (kind == "weather") return S().has_weather && (t.kind = 4, true);
  if (kind == "slider") return n >= 0 && n < (int) S().sliders.size() && (t.kind = 5, true);
  if (kind == "app") {
    t.app = find_app(rest);
    t.kind = 6;
    return t.app != nullptr;
  }
  return false;
}

inline std::vector<Tile> home_tiles(bool land) {
  const std::vector<std::string> &conf = land ? S().home_land : S().home_port;
  std::vector<std::string> keys = conf;
  if (keys.empty()) {
    char b[16];
    for (int i = 1; i <= std::min(2, (int) S().lights.size()); i++) {
      snprintf(b, sizeof(b), "light:%d", i);
      keys.push_back(b);
    }
    for (int i = 1; i <= std::min(2, (int) S().thermos.size()); i++) {
      snprintf(b, sizeof(b), "temp:%d", i);
      keys.push_back(b);
    }
    for (const char *k : {"vacuum", "calendar", "weather", "slider:1", "app:todo", "app:radio", "app:codes",
                          "app:timer", "app:extras", "app:settings"})
      keys.push_back(k);
  }
  std::vector<Tile> out;
  for (const std::string &k : keys) {
    Tile t{0, 0, nullptr};
    if ((int) out.size() < MAX_TILES && parse_tile(k, t)) out.push_back(t);
  }
  return out;
}

inline std::vector<const App *> home_dock(bool land) {
  const std::vector<std::string> &conf = land ? S().dock_land : S().dock_port;
  const size_t max = land ? 5 : 4;
  std::vector<const App *> out;
  if (conf.empty()) {
    for (const App &a : S().apps)
      if (out.size() < max - 1 && strcmp(a.key, "settings") != 0) out.push_back(&a);
  } else {
    for (const std::string &k : conf) {
      const App *a = find_app(k);
      if (a && out.size() < max) out.push_back(a);
    }
  }
  return out;
}

inline void tile_build(lv_obj_t *page, Tile &t, const Rect &r) {
  State &s = S();
  const Fonts &f = s.f;
  const int w = r.w, h = r.h;
  lv_obj_t *c = nullptr;
  if (t.kind == 5)
    c = box(page, r.x, r.y, w, h, C_CARD, 16);
  else
    c = card_button(page, r, t.kind == 6 ? t.app->tint : C_CARD);

  switch (t.kind) {
    case 0: {  // light
      const Light &l = s.lights[t.idx];
      lv_obj_t *dot = box(c, 10, 10, 38, 38, C_TRACK, 19);
      lv_obj_remove_flag(dot, LV_OBJ_FLAG_CLICKABLE);
      t.a = centred(dot, f.icon_s, C_SUB, I_BULB);
      label_fit(c, f.small, C_TEXT, 54, 20, w - 58, l.name);
      t.b = label(c, f.status, C_TEXT, 12, h - 42, "--");
      t.c = lv_bar_create(c);
      plain(t.c);
      lv_obj_set_pos(t.c, 12, h - 12);
      lv_obj_set_size(t.c, w - 24, 6);
      lv_bar_set_range(t.c, 0, 100);
      lv_obj_set_style_radius(t.c, 3, LV_PART_MAIN);
      lv_obj_set_style_bg_color(t.c, lv_color_hex(C_TRACK), LV_PART_MAIN);
      lv_obj_set_style_bg_opa(t.c, LV_OPA_COVER, LV_PART_MAIN);
      lv_obj_set_style_radius(t.c, 3, LV_PART_INDICATOR);
      lv_obj_set_style_bg_color(t.c, lv_color_hex(s.accent), LV_PART_INDICATOR);
      lv_obj_set_style_bg_opa(t.c, LV_OPA_COVER, LV_PART_INDICATOR);
      lv_obj_remove_flag(t.c, LV_OBJ_FLAG_CLICKABLE);
      on_click(c, [](lv_event_t *e) {
        if (S().light_open) S().light_open(arg_of(e));
      }, t.idx);
      break;
    }
    case 1: {  // temperature
      label_fit(c, f.small, C_SUB, 12, 8, w - 20, s.thermos[t.idx].name);
      t.a = label(c, f.xl, C_TEXT, 12, h >= 140 ? h / 2 - 24 : 28, "--");
      t.b = label(c, f.small, C_ICY, 12, h - 23, "");
      on_click(c, [](lv_event_t *e) {
        if (S().graph_open) S().graph_open(arg_of(e));
      }, t.idx);
      break;
    }
    case 2: {  // vacuum
      label(c, f.icon, 0x2DD4BF, 12, 10, I_VACUUM);
      t.a = label(c, f.small, C_SUB, 0, 0, "");
      lv_obj_align(t.a, LV_ALIGN_TOP_RIGHT, -12, 16);
      label(c, f.small, C_TEXT, 12, h - 44, "Vacuum");
      t.b = label_fit(c, f.small, C_SUB, 12, h - 24, w - 24, "--");
      on_click(c, [](lv_event_t *) {
        if (S().vacuum_open) S().vacuum_open();
      });
      break;
    }
    case 3: {  // calendar
      label(c, f.icon, 0x3FA9F5, 12, 10, I_CALENDAR);
      t.a = label_fit(c, f.small, 0x3FA9F5, 52, 18, w - 56, "");
      t.b = label_fit(c, f.small, C_TEXT, 12, h - 42, w - 24, "Nothing planned", 2);
      on_click(c, [](lv_event_t *) {
        if (S().calendar_open) S().calendar_open();
      });
      break;
    }
    case 4: {  // weather
      label_fit(c, f.small, C_SUB, 12, 8, w - 56, s.wx_label);
      t.c = label(c, f.icon, 0xFFC233, w - 44, 10, wx_icon(-1));
      t.a = label(c, f.xl, C_TEXT, 12, h >= 140 ? h / 2 - 24 : 28, "--");
      t.b = label_fit(c, f.small, C_ICY, 12, h - 23, w - 24, "");
      on_click(c, [](lv_event_t *) {
        if (S().weather_open) S().weather_open();
      });
      break;
    }
    case 5: {  // slider (input_number / number)
      const Slider &d = s.sliders[t.idx];
      label_fit(c, f.small, C_SUB, 12, 12, w - 70, d.name);
      t.a = label(c, f.status, C_TEXT, 0, 0, "--");
      lv_obj_align(t.a, LV_ALIGN_TOP_RIGHT, -12, 6);
      const float step = d.step > 0 ? d.step : 1;
      t.b = slider(c, 18, h - 36, w - 36, 18, 0, (int) lroundf((d.max - d.min) / step), 0x86EFAC, 9);
      lv_obj_set_style_bg_color(t.b, lv_color_hex(C_TEXT), LV_PART_KNOB);
      lv_obj_set_style_bg_opa(t.b, LV_OPA_COVER, LV_PART_KNOB);
      lv_obj_set_style_pad_all(t.b, 5, LV_PART_KNOB);
      lv_obj_set_ext_click_area(t.b, 12);
      lv_obj_add_event_cb(t.b, [](lv_event_t *e) {
        const int i = arg_of(e);
        const Slider &d = S().sliders[i];
        const float step = d.step > 0 ? d.step : 1;
        if (S().slider_set) S().slider_set(i, d.min + lv_slider_get_value(target_of(e)) * step);
      }, LV_EVENT_RELEASED, (void *) (intptr_t) t.idx);
      break;
    }
    case 6: {  // app
      centred(c, f.icon, t.app->color, t.app->icon, 0, -12);
      centred(c, f.small, C_TEXT, t.app->label, 0, 22);
      lv_obj_add_event_cb(c, [](lv_event_t *e) {
        const App *a = (const App *) lv_event_get_user_data(e);
        if (a->open) a->open();
      }, LV_EVENT_CLICKED, (void *) t.app);
      break;
    }
  }
}

inline void tile_update(Tile &t) {
  State &s = S();
  switch (t.kind) {
    case 0: {
      const Light &l = s.lights[t.idx];
      lv_obj_set_style_text_color(t.a, lv_color_hex(l.on ? s.accent : C_SUB), LV_PART_MAIN);
      set_text(t.b, light_text(l));
      lv_bar_set_value(t.c, light_percent(l), LV_ANIM_OFF);
      break;
    }
    case 1: {
      const Thermo &th = s.thermos[t.idx];
      set_text(t.a, number(th.temp, "%.1f°"));
      set_text(t.b, std::isnan(th.hum) ? "" : number(th.hum, "%.0f%% humidity"));
      break;
    }
    case 2:
      set_text(t.a, s.vac.has_battery ? number(s.vac.battery, "%.0f %%") : "");
      set_text(t.b, !s.vac.status.empty() ? s.vac.status : !s.vac.state.empty() ? s.vac.state : "--");
      break;
    case 3:
      set_text(t.a, event_when(s.event));
      set_text(t.b, s.event.message.empty() ? "Nothing planned" : s.event.message);
      break;
    case 4:
      set_text(t.a, number(s.wx_temp, "%.0f°"));
      set_text(t.b, wx_text(s.wx_code));
      set_text(t.c, wx_icon(s.wx_code));
      lv_obj_set_style_text_color(t.c, lv_color_hex(s.wx_code < 0 ? C_DIM : wx_tint(s.wx_code)), LV_PART_MAIN);
      break;
    case 5: {
      const Slider &d = s.sliders[t.idx];
      set_text(t.a, number(d.value, "%.0f"));
      const float step = d.step > 0 ? d.step : 1;
      if (!std::isnan(d.value)) set_slider(t.b, (int) lroundf((d.value - d.min) / step));
      break;
    }
    default:
      break;
  }
}

inline void home_header_update() {
  State &s = S();
  HomeUi &u = home_ui();
  if (!u.clock) return;
  set_text(u.clock, s.clock);
  set_text(u.date, s.date);
  if (u.greeting) {
    // portrait has room for the outdoor temperature only
    set_text(u.greeting, !s.landscape ? s.outside : s.online ? s.greeting : "No Wi-Fi");
    lv_obj_set_style_text_color(u.greeting, lv_color_hex(s.online || !s.landscape ? C_ICY : 0xF87171), LV_PART_MAIN);
  }
  if (u.wifi) {
    set_text(u.wifi, s.online ? s.wifi : "No Wi-Fi");
    lv_obj_set_style_text_color(u.wifi, lv_color_hex(s.online ? 0xB4BAC6 : 0xF87171), LV_PART_MAIN);
  }
  if (u.notif) {
    lv_obj_set_style_bg_color(u.notif, lv_color_hex(s.unread > 0 ? 0xF59E0B : C_CARD_HI), LV_PART_MAIN);
    char b[16];
    snprintf(b, sizeof(b), "MSG %d", s.unread);
    set_text(u.notif_text, b);
  }
}

inline void home_update() {
  home_header_update();
  for (Tile &t : home_ui().tiles) tile_update(t);
}

inline void home_build(lv_obj_t *page) {
  State &s = S();
  const Fonts &f = s.f;
  const bool land = s.landscape;
  HomeUi &u = home_ui();
  lv_obj_clean(page);
  u = HomeUi{};

  // header
  u.clock = label(page, f.xl, C_TEXT, 12, land ? 4 : 6, "--:--");
  if (land) {
    u.date = label(page, f.small, C_SUB, 128, 7, "");
    u.greeting = label_fit(page, f.med, C_ICY, 128, 27, s.has_messages ? 214 : 286, "");
  } else {
    u.date = label(page, f.small, C_SUB, 14, 52, "");
    u.wifi = label(page, f.small, 0xB4BAC6, 0, 0, "");
    lv_obj_align(u.wifi, LV_ALIGN_TOP_RIGHT, s.has_messages ? -88 : -12, 15);
    // the outdoor temperature sits under the Wi-Fi line
    u.greeting = label_fit(page, f.med, C_ICY, 156, 46, 152, "");
    lv_obj_set_style_text_align(u.greeting, LV_TEXT_ALIGN_RIGHT, LV_PART_MAIN);
  }
  if (land) {
    lv_obj_t *gear = button(page, 428, 9, 44, 34, C_CARD_HI, 17);
    centred(gear, f.icon_s, C_TEXT, I_COG);
    on_click(gear, [](lv_event_t *) {
      if (S().settings_open) S().settings_open();
    });
  }
  if (s.has_messages) {
    u.notif = button(page, land ? 350 : 242, land ? 9 : 10, land ? 72 : 68, land ? 34 : 28, C_CARD_HI, 14);
    u.notif_text = centred(u.notif, f.small, C_TEXT, "MSG 0");
    on_click(u.notif, [](lv_event_t *) {
      if (S().messages_open) S().messages_open();
    });
  }

  // cards
  u.tiles = home_tiles(land);
  const int n = (int) u.tiles.size();
  const int cols = land ? (n == 4 ? 2 : 3) : 2;
  const std::vector<Rect> cells =
      land ? grid(n, cols, 6, 56, 468, 202, 6) : grid(n, cols, 10, 78, 300, 316, 8);
  for (int i = 0; i < n; i++) tile_build(page, u.tiles[i], cells[i]);

  // dock: the chosen apps, then "Apps" with everything
  std::vector<const App *> dock = home_dock(land);
  const int m = (int) dock.size() + 1;
  const std::vector<Rect> bar =
      land ? grid(m, m, 6, 264, 468, 50, 5) : grid(m, m, 10, 402, 300, 66, m > 4 ? 6 : 12);
  for (int i = 0; i < m; i++) {
    const App *a = i < m - 1 ? dock[i] : nullptr;
    lv_obj_t *b = card_button(page, bar[i]);
    const char *icon = a ? a->icon : I_APPS;
    const uint32_t color = a ? a->color : 0xB08CE0;
    if (land) {
      lv_obj_t *ic = label(b, f.icon_s, color, 0, 0, icon);
      lv_obj_align(ic, LV_ALIGN_TOP_MID, 0, 5);
      lv_obj_t *l = label(b, f.small, C_TEXT, 0, 0, a ? a->label : "Apps");
      lv_obj_align(l, LV_ALIGN_BOTTOM_MID, 0, -4);
    } else {
      centred(b, f.icon, color, icon);
    }
    lv_obj_add_event_cb(b, [](lv_event_t *e) {
      const App *a = (const App *) lv_event_get_user_data(e);
      if (!a) {
        if (S().apps_open) S().apps_open();
      } else if (a->open) {
        a->open();
      }
    }, LV_EVENT_CLICKED, (void *) a);
  }
  home_update();
}

// =================================================================== APPS ====

// Every installed feature, in a scrolling grid.
inline void apps_build(lv_obj_t *parent, int W, int H) {
  State &s = S();
  lv_obj_clean(parent);
  const int n = (int) s.apps.size();
  const int cols = s.landscape ? 5 : 3;
  const int rows = (n + cols - 1) / cols;
  const int gap = 7;
  const int cw = (W - 16 - gap * (cols - 1)) / cols;
  const int ch = s.landscape ? 84 : 98;
  lv_obj_t *area = holder(parent, 0, 0, W, H, rows * (ch + gap) - gap > H ? LV_DIR_VER : LV_DIR_NONE);
  for (int i = 0; i < n; i++) {
    const App &a = s.apps[i];
    lv_obj_t *b = button(area, 8 + (i % cols) * (cw + gap), (i / cols) * (ch + gap), cw, ch, a.tint, 16);
    centred(b, s.f.icon, a.color, a.icon, 0, -12);
    centred(b, s.f.small, C_TEXT, a.label, 0, 22);
    lv_obj_add_event_cb(b, [](lv_event_t *e) {
      const App *a = (const App *) lv_event_get_user_data(e);
      if (a->open) a->open();
    }, LV_EVENT_CLICKED, (void *) &a);
  }
}

// ================================================================= LIGHTS ====

struct LightUi {
  lv_obj_t *icon = nullptr, *value = nullptr, *br = nullptr, *ct = nullptr;
};
inline std::vector<LightUi> &lights_ui() {
  static std::vector<LightUi> v;
  return v;
}

inline void lights_update() {
  State &s = S();
  auto &ui = lights_ui();
  for (size_t i = 0; i < ui.size() && i < s.lights.size(); i++) {
    const Light &l = s.lights[i];
    lv_obj_set_style_text_color(ui[i].icon, lv_color_hex(l.on ? s.accent : C_SUB), LV_PART_MAIN);
    if (!lv_obj_has_state(ui[i].br, LV_STATE_PRESSED)) {
      set_slider(ui[i].br, light_percent(l));
      set_text(ui[i].value, light_text(l));
    }
    if (ui[i].ct && !std::isnan(l.kelvin)) set_slider(ui[i].ct, (int) l.kelvin);
  }
}

inline void light_card(lv_obj_t *parent, int i, const Rect &r) {
  State &s = S();
  const Light &l = s.lights[i];
  LightUi &u = lights_ui()[i];
  lv_obj_t *card = box(parent, r.x, r.y, r.w, r.h, C_CARD, 20);
  const bool vertical = r.h > r.w - 30;

  lv_obj_t *tg = button(card, 12, 10, 42, 42, C_TRACK, 21);
  u.icon = centred(tg, s.f.icon_s, C_SUB, I_BULB);
  on_click(tg, [](lv_event_t *e) {
    if (S().light_toggle) S().light_toggle(arg_of(e));
  }, i);
  label_fit(card, s.f.med, C_TEXT, 64, 10, r.w - 72, l.name);
  u.value = label(card, s.f.small, C_SUB, 64, 36, "--");

  Rect br, ct{0, 0, 0, 0};
  if (vertical) {
    const int ctw = l.color_temp ? std::max(40, (r.w - 36) / 3) : 0;
    br = Rect{12, 62, r.w - 24 - (l.color_temp ? ctw + 12 : 0), r.h - 74};
    ct = Rect{r.w - 12 - ctw, 62, ctw, r.h - 74};
  } else {
    const int cth = std::min(44, (r.h - 84) / 3);
    br = Rect{12, 60, r.w - 24, r.h - 72 - (l.color_temp ? cth + 12 : 0)};
    ct = Rect{12, r.h - 12 - cth, r.w - 24, cth};
  }

  u.br = slider(card, br.x, br.y, br.w, br.h, 0, 100, s.accent, 18);
  lv_obj_add_event_cb(u.br, [](lv_event_t *e) {
    const int i = arg_of(e);
    const int v = lv_slider_get_value(target_of(e));
    char b[12];
    if (v < 1)
      snprintf(b, sizeof(b), "Off");
    else
      snprintf(b, sizeof(b), "%d %%", v);
    set_text(lights_ui()[i].value, b);
  }, LV_EVENT_VALUE_CHANGED, (void *) (intptr_t) i);
  lv_obj_add_event_cb(u.br, [](lv_event_t *e) {
    if (S().light_brightness) S().light_brightness(arg_of(e), lv_slider_get_value(target_of(e)));
  }, LV_EVENT_RELEASED, (void *) (intptr_t) i);

  u.ct = nullptr;
  if (!l.color_temp) return;
  u.ct = slider(card, ct.x, ct.y, ct.w, ct.h, 2000, 6500, s.accent, 18);
  lv_slider_set_value(u.ct, 3000, LV_ANIM_OFF);
  // warm at the low end: bottom when vertical, left when horizontal
  lv_obj_set_style_bg_color(u.ct, lv_color_hex(vertical ? C_COOL : s.accent), LV_PART_MAIN);
  lv_obj_set_style_bg_grad_color(u.ct, lv_color_hex(vertical ? s.accent : C_COOL), LV_PART_MAIN);
  lv_obj_set_style_bg_grad_dir(u.ct, vertical ? LV_GRAD_DIR_VER : LV_GRAD_DIR_HOR, LV_PART_MAIN);
  lv_obj_set_style_bg_opa(u.ct, LV_OPA_TRANSP, LV_PART_INDICATOR);
  lv_obj_set_style_bg_color(u.ct, lv_color_hex(C_TEXT), LV_PART_KNOB);
  lv_obj_set_style_bg_opa(u.ct, LV_OPA_COVER, LV_PART_KNOB);
  lv_obj_set_style_border_width(u.ct, 3, LV_PART_KNOB);
  lv_obj_set_style_border_color(u.ct, lv_color_hex(C_TRACK), LV_PART_KNOB);
  lv_obj_set_style_pad_all(u.ct, vertical ? -8 : -6, LV_PART_KNOB);
  lv_obj_add_event_cb(u.ct, [](lv_event_t *e) {
    // 250 K steps, finer is impossible to hit with a finger
    int v = ((lv_slider_get_value(target_of(e)) + 125) / 250) * 250;
    lv_slider_set_value(target_of(e), v, LV_ANIM_OFF);
    if (S().light_kelvin) S().light_kelvin(arg_of(e), v);
  }, LV_EVENT_RELEASED, (void *) (intptr_t) i);
}

inline void lights_build(lv_obj_t *parent, int W, int H) {
  State &s = S();
  const int n = (int) s.lights.size();
  lv_obj_clean(parent);
  lights_ui().assign(n, LightUi{});
  if (n == 0) return;
  if (s.landscape) {
    // one row; more than three lights scroll sideways
    const int cw = n == 1 ? W - 12 : n == 2 ? (W - 18) / 2 : (W - 24) / 3;
    lv_obj_t *area = holder(parent, 0, 0, W, H, n > 3 ? LV_DIR_HOR : LV_DIR_NONE);
    for (int i = 0; i < n; i++) light_card(area, i, Rect{6 + i * (cw + 6), 0, cw, H - 6});
  } else {
    const int ch = n == 1 ? H - 6 : (H - 10) / 2;
    lv_obj_t *area = holder(parent, 0, 0, W, H, n > 2 ? LV_DIR_VER : LV_DIR_NONE);
    for (int i = 0; i < n; i++) light_card(area, i, Rect{6, i * (ch + 4), W - 12, ch});
  }
  lights_update();
}

// ========================================================= SMART / GRAPHS ====

struct ThermoUi {
  lv_obj_t *temp = nullptr, *hum = nullptr, *trend = nullptr, *line = nullptr;
  int w = 0, h = 0;
};
struct SmartUi {
  std::vector<ThermoUi> thermos;
  std::vector<lv_obj_t *> slider, value;
};
inline SmartUi &smart_ui() {
  static SmartUi u;
  return u;
}

// The small curve along the bottom of a temperature card. `right` pixels at the
// right end are left free for the humidity.
inline void spark(lv_obj_t *line, const std::vector<float> &v, int w, int h, int right) {
  static lv_point_precise_t pts[MAX_THERMOS][HISTORY];
  const int k = (int) (intptr_t) lv_obj_get_user_data(line);
  const int n = std::min((int) v.size(), HISTORY);
  float lo = 1000, hi = -1000;
  for (int i = 0; i < n; i++) {
    if (v[i] < lo) lo = v[i];
    if (v[i] > hi) hi = v[i];
  }
  if (n < 2 || hi < lo) {
    lv_obj_add_flag(line, LV_OBJ_FLAG_HIDDEN);
    return;
  }
  // a nearly constant temperature must not look like a roller coaster
  if (hi - lo < 1.0f) {
    const float mid = (hi + lo) / 2;
    lo = mid - 0.5f;
    hi = mid + 0.5f;
  }
  const int gh = h < 92 ? 14 : 20;
  const int gw = w - 20 - right, y0 = h - gh - 5;
  float last = (lo + hi) / 2;
  for (int i = 0; i < n; i++) {
    if (!std::isnan(v[i])) last = v[i];
    pts[k][i].x = 10 + i * gw / (n - 1);
    pts[k][i].y = y0 + gh - (int) ((last - lo) / (hi - lo) * gh);
  }
  lv_line_set_points(line, pts[k], n);
  lv_obj_remove_flag(line, LV_OBJ_FLAG_HIDDEN);
}

inline lv_obj_t *curve(lv_obj_t *parent, int width) {
  lv_obj_t *ln = lv_line_create(parent);
  lv_obj_set_style_line_width(ln, width, LV_PART_MAIN);
  lv_obj_set_style_line_color(ln, lv_color_hex(C_CURVE), LV_PART_MAIN);
  lv_obj_set_style_line_rounded(ln, true, LV_PART_MAIN);
  lv_obj_remove_flag(ln, LV_OBJ_FLAG_CLICKABLE);
  return ln;
}

inline void smart_update() {
  State &s = S();
  SmartUi &u = smart_ui();
  for (size_t i = 0; i < u.thermos.size() && i < s.thermos.size(); i++) {
    const Thermo &t = s.thermos[i];
    ThermoUi &c = u.thermos[i];
    set_text(c.temp, number(t.temp, "%.1f°"));
    set_text(c.hum, std::isnan(t.hum) ? "" : number(t.hum, "%.0f%%"));
    const char *arrow = "";
    uint32_t color = C_TEXT;
    if (!std::isnan(t.temp) && !std::isnan(t.trend_ref)) {
      arrow = "-";
      if (t.temp > t.trend_ref + 0.2f) {
        arrow = "^";
        color = 0xDC2626;
      } else if (t.temp < t.trend_ref - 0.2f) {
        arrow = "v";
        color = 0x86EFAC;
      }
    }
    set_text(c.trend, arrow);
    lv_obj_set_style_text_color(c.trend, lv_color_hex(color), LV_PART_MAIN);
    spark(c.line, t.history, c.w, c.h, t.humidity[0] ? 38 : 0);
  }
  for (size_t i = 0; i < u.slider.size() && i < s.sliders.size(); i++) {
    const Slider &d = s.sliders[i];
    const float step = d.step > 0 ? d.step : 1;
    set_text(u.value[i], number(d.value, "%.0f"));
    if (!std::isnan(d.value)) set_slider(u.slider[i], (int) lroundf((d.value - d.min) / step));
  }
}

// Thermometer cards, then sliders and the map (whichever are configured).
inline void smart_build(lv_obj_t *parent, int W, int H) {
  State &s = S();
  const bool land = s.landscape;
  SmartUi &u = smart_ui();
  u = SmartUi{};
  lv_obj_clean(parent);
  const int nt = (int) s.thermos.size(), ns = (int) s.sliders.size();
  const bool map = (bool) s.map_build;
  const int cols = land ? std::min(nt, nt > 4 ? 3 : 4) : std::min(nt, 2);
  const int rows = nt ? (nt + cols - 1) / cols : 0;
  int th = land ? 96 : 80;
  // with nothing below them the thermometer cards grow into the free space
  if (!map && !ns && rows) th = std::min(130, (H - 6 - 8 * (rows - 1)) / rows);
  const int used = rows ? rows * th + (rows - 1) * 8 + 8 : 0;

  const bool side = land && map && ns;  // sliders left, map right
  const int sl_h = 62;
  const int sl_total = ns ? ns * sl_h + (ns - 1) * 6 : 0;
  int map_h = 0;
  if (map) map_h = side ? std::max(150, sl_total) : std::max(land ? 150 : 120, H - used - (sl_total ? sl_total + 8 : 0) - 6);
  const int below = side ? std::max(sl_total, map_h) : sl_total + (sl_total && map_h ? 8 : 0) + map_h;
  lv_obj_t *area = holder(parent, 0, 0, W, H, used + below > H ? LV_DIR_VER : LV_DIR_NONE);

  const std::vector<Rect> cells = grid(nt, cols, 6, 0, W - 12, rows ? rows * th + (rows - 1) * 8 : 0, 6);
  u.thermos.assign(nt, ThermoUi{});
  for (int i = 0; i < nt; i++) {
    const Rect &r = cells[i];
    ThermoUi &c = u.thermos[i];
    c.w = r.w;
    c.h = r.h;
    lv_obj_t *card = card_button(area, r);
    on_click(card, [](lv_event_t *e) {
      if (S().graph_open) S().graph_open(arg_of(e));
    }, i);
    label_fit(card, s.f.small, C_SUB, 10, 6, r.w - 34, s.thermos[i].name);
    c.temp = label(card, r.w >= 110 && r.h >= 90 ? s.f.xl : s.f.status, C_TEXT, 9, r.h >= 90 ? 26 : 24, "--");
    c.trend = label(card, s.f.med, C_TEXT, 0, 0, "");
    lv_obj_align(c.trend, LV_ALIGN_TOP_RIGHT, -8, 4);
    c.hum = label(card, s.f.small, C_ICY, 0, 0, "");
    lv_obj_align(c.hum, LV_ALIGN_BOTTOM_RIGHT, -8, -5);
    c.line = curve(card, 2);
    lv_obj_set_user_data(c.line, (void *) (intptr_t) i);
    lv_obj_add_flag(c.line, LV_OBJ_FLAG_HIDDEN);
  }

  int y = used;
  const int sw = side ? W - 12 - 172 : W - 12;
  for (int i = 0; i < ns; i++) {
    const Slider &d = s.sliders[i];
    lv_obj_t *card = box(area, 6, y + i * (sl_h + 6), sw, sl_h, C_CARD, 20);
    lv_obj_t *name = label_fit(card, s.f.small, C_SUB, 12, 21, 70, d.name);
    (void) name;
    const float step = d.step > 0 ? d.step : 1;
    lv_obj_t *sl = slider(card, 92, 20, sw - 92 - 56, 22, 0, (int) lroundf((d.max - d.min) / step), 0x86EFAC, 11);
    lv_obj_set_style_bg_color(sl, lv_color_hex(C_TEXT), LV_PART_KNOB);
    lv_obj_set_style_bg_opa(sl, LV_OPA_COVER, LV_PART_KNOB);
    lv_obj_set_style_pad_all(sl, 4, LV_PART_KNOB);
    lv_obj_set_ext_click_area(sl, 14);
    lv_obj_add_event_cb(sl, [](lv_event_t *e) {
      const int i = arg_of(e);
      const Slider &d = S().sliders[i];
      const float step = d.step > 0 ? d.step : 1;
      if (S().slider_set) S().slider_set(i, d.min + lv_slider_get_value(target_of(e)) * step);
    }, LV_EVENT_RELEASED, (void *) (intptr_t) i);
    lv_obj_t *val = label(card, s.f.med, C_TEXT, 0, 0, "--");
    lv_obj_align(val, LV_ALIGN_RIGHT_MID, -10, 0);
    u.slider.push_back(sl);
    u.value.push_back(val);
  }
  if (map) {
    const int mx = side ? W - 6 - 166 : 6;
    const int my = side ? y : y + (sl_total ? sl_total + 8 : 0);
    const int mw = side ? 166 : W - 12;
    lv_obj_t *card = box(area, mx, my, mw, map_h, C_CARD, 0);
    s.map_build(card, mw, map_h);
  }
  smart_update();
}

inline void graph_draw(lv_obj_t *area, int W, int H) {
  State &s = S();
  lv_obj_clean(area);
  const int room = s.graph_room;
  if (room < 0 || room >= (int) s.thermos.size()) return;
  const Thermo &t = s.thermos[room];
  const std::vector<float> &v = t.history;
  const int n = std::min((int) v.size(), HISTORY);
  float lo = 1000, hi = -1000;
  for (int i = 0; i < n; i++) {
    if (v[i] < lo) lo = v[i];
    if (v[i] > hi) hi = v[i];
  }
  char b[64];
  label(area, s.f.xl, C_TEXT, 14, 4, number(t.temp, "%.1f°").c_str());
  if (n < 2 || hi < lo) {
    label(area, s.f.med, 0xB4BAC6, 14, 90, "No data yet");
    return;
  }
  snprintf(b, sizeof(b), "min %.1f°  max %.1f°", lo, hi);
  label(area, s.f.med, 0xB4BAC6, s.landscape ? 140 : 128, 18, b);
  // scale in whole degrees, divisible by three so the grid lines land on degrees
  int bottom = (int) floorf(lo), top = (int) ceilf(hi);
  while (top - bottom < 3 || (top - bottom) % 3) {
    if ((top - bottom) % 2)
      bottom--;
    else
      top++;
  }
  const int gx = 40, gy = 66, gw = W - gx - 14, gh = H - gy - 30;
  for (int i = 0; i <= 3; i++) {
    const int y = gy + gh * i / 3;
    box(area, gx, y, gw, 1, C_TRACK, 0);
    snprintf(b, sizeof(b), "%.0f°", top - (top - bottom) * i / 3.0f);
    label(area, s.f.tiny, C_DIM, 6, y - 7, b);
  }
  static lv_point_precise_t pts[HISTORY];
  float last = (lo + hi) / 2;
  for (int i = 0; i < n; i++) {
    if (!std::isnan(v[i])) last = v[i];
    pts[i].x = gx + i * gw / (n - 1);
    pts[i].y = gy + gh - (int) ((last - bottom) / (top - bottom) * gh);
  }
  lv_obj_t *ln = curve(area, 3);
  lv_line_set_points(ln, pts, n);
  const int hours = n / 2;  // one point per half hour
  snprintf(b, sizeof(b), "-%d h", hours);
  label(area, s.f.tiny, C_DIM, gx, gy + gh + 6, b);
  snprintf(b, sizeof(b), "-%d h", hours / 2);
  label(area, s.f.tiny, C_DIM, gx + gw / 2 - 12, gy + gh + 6, b);
  label(area, s.f.tiny, C_DIM, gx + gw - 26, gy + gh + 6, "now");
}

// Room tabs plus the 24 h curve of the selected thermometer.
inline void graph_build(lv_obj_t *parent, int W, int H) {
  State &s = S();
  lv_obj_clean(parent);
  const int n = (int) s.thermos.size();
  static lv_obj_t *tabs[MAX_THERMOS];
  static lv_obj_t *area;
  static int area_w, area_h;
  const std::vector<Rect> cells = grid(n, n, 6, 0, W - 12, 32, 4);
  for (int i = 0; i < n; i++) {
    tabs[i] = button(parent, cells[i].x, 0, cells[i].w, 32, i == s.graph_room ? C_BLUE : C_CARD, 16);
    lv_obj_t *l = label_fit(tabs[i], s.f.small, C_TEXT, 0, 0, cells[i].w - 6, s.thermos[i].name);
    lv_obj_set_style_text_align(l, LV_TEXT_ALIGN_CENTER, LV_PART_MAIN);
    lv_obj_center(l);
    on_click(tabs[i], [](lv_event_t *e) {
      State &s = S();
      s.graph_room = arg_of(e);
      for (int k = 0; k < (int) s.thermos.size(); k++)
        lv_obj_set_style_bg_color(tabs[k], lv_color_hex(k == s.graph_room ? C_BLUE : C_CARD), LV_PART_MAIN);
      graph_draw(area, area_w, area_h);
    }, i);
  }
  area_w = W;
  area_h = H - 38;
  area = holder(parent, 0, 38, area_w, area_h);
  graph_draw(area, area_w, area_h);
}

// ================================================================= VACUUM ====

struct VacUi {
  lv_obj_t *status = nullptr, *room = nullptr, *battery = nullptr, *progress = nullptr, *bar = nullptr;
  lv_obj_t *main = nullptr, *remote = nullptr;
};
inline VacUi &vac_ui() {
  static VacUi u;
  return u;
}

inline void vacuum_update() {
  State &s = S();
  VacUi &u = vac_ui();
  if (!u.status) return;
  const Vacuum &v = s.vac;
  set_text(u.status, !v.status.empty() ? v.status : !v.state.empty() ? v.state : "--");
  set_text(u.room, v.room);
  set_text(u.battery, v.has_battery ? "Battery: " + number(v.battery, "%.0f%%") : "");
  set_text(u.progress, v.has_progress ? "Progress: " + number(v.progress, "%.0f%%") : "");
  if (u.bar) lv_bar_set_value(u.bar, std::isnan(v.battery) ? 0 : (int) v.battery, LV_ANIM_OFF);
  set_text(u.main, v.state == "cleaning" ? "Pause" : v.state == "paused" ? "Resume" : "Clean");
  if (u.remote) set_text(u.remote, s.rv_active ? "HAND BACK CONTROL" : "TAKE CONTROL");
}

inline void drive_button(lv_obj_t *parent, lv_align_t align, const char *icon, const char *dir) {
  lv_obj_t *b = button(parent, 0, 0, 66, 52, C_TRACK, 18);
  lv_obj_align(b, align, 0, 0);
  centred(b, S().f.icon, C_TEXT, icon);
  lv_obj_add_event_cb(b, [](lv_event_t *e) {
    if (S().rv_press) S().rv_press((const char *) lv_event_get_user_data(e));
  }, LV_EVENT_PRESSED, (void *) dir);
  auto release = [](lv_event_t *) {
    if (S().rv_release) S().rv_release();
  };
  lv_obj_add_event_cb(b, release, LV_EVENT_RELEASED, nullptr);
  lv_obj_add_event_cb(b, release, LV_EVENT_PRESS_LOST, nullptr);
}

inline void vacuum_build(lv_obj_t *parent, int W, int H) {
  State &s = S();
  const bool land = s.landscape;
  const bool drive = (bool) s.rv_toggle;
  VacUi &u = vac_ui();
  u = VacUi{};
  lv_obj_clean(parent);

  Rect stat, main, dock, drv{0, 0, 0, 0};
  if (land) {
    const int lw = drive ? 232 : W - 12;
    stat = Rect{6, 0, lw, H - 102};
    const int mw = drive ? 150 : lw - 162;
    main = Rect{6, H - 96, mw, 90};
    dock = Rect{6 + mw + 6, H - 96, lw - mw - 6, 90};
    drv = Rect{244, 0, W - 250, H - 6};
  } else {
    const int sh = drive ? 116 : H - 78;
    stat = Rect{6, 0, W - 12, sh};
    main = Rect{6, sh + 6, W - 120, 56};
    dock = Rect{W - 108, sh + 6, 102, drive ? 56 : 66};
    if (!drive) main.h = 66;
    drv = Rect{6, sh + 68, W - 12, H - sh - 74};
  }

  lv_obj_t *card = box(parent, stat.x, stat.y, stat.w, stat.h, C_CARD, 20);
  lv_obj_t *dot = box(card, 12, 12, 56, 56, 0x10332F, 28);
  centred(dot, s.f.icon, 0x2DD4BF, I_VACUUM);
  u.status = label_fit(card, s.f.med, C_TEXT, 80, 14, stat.w - 90, "--");
  u.room = label_fit(card, s.f.small, C_SUB, 80, 44, stat.w - 90, "");
  u.battery = label(card, s.f.small, C_TEXT, 0, 0, "");
  lv_obj_align(u.battery, LV_ALIGN_BOTTOM_LEFT, 14, -12);
  u.progress = label(card, s.f.small, C_SUB, 0, 0, "");
  // side by side only when both fit on one line
  if (stat.w >= 290)
    lv_obj_align(u.progress, LV_ALIGN_BOTTOM_RIGHT, -14, -12);
  else
    lv_obj_align(u.progress, LV_ALIGN_BOTTOM_LEFT, 14, -34);
  if (s.vac.has_battery && stat.h >= 150) {
    u.bar = lv_bar_create(card);
    plain(u.bar);
    lv_obj_set_size(u.bar, stat.w - 28, 10);
    lv_obj_align(u.bar, LV_ALIGN_BOTTOM_MID, 0, -60);
    lv_bar_set_range(u.bar, 0, 100);
    lv_obj_set_style_radius(u.bar, 5, LV_PART_MAIN);
    lv_obj_set_style_bg_color(u.bar, lv_color_hex(C_TRACK), LV_PART_MAIN);
    lv_obj_set_style_bg_opa(u.bar, LV_OPA_COVER, LV_PART_MAIN);
    lv_obj_set_style_radius(u.bar, 5, LV_PART_INDICATOR);
    lv_obj_set_style_bg_color(u.bar, lv_color_hex(0x2DD4BF), LV_PART_INDICATOR);
    lv_obj_set_style_bg_opa(u.bar, LV_OPA_COVER, LV_PART_INDICATOR);
  }

  lv_obj_t *m = button(parent, main.x, main.y, main.w, main.h, C_BLUE, 18);
  u.main = centred(m, s.f.med, C_TEXT, "Clean");
  on_click(m, [](lv_event_t *) {
    if (S().vac_command) S().vac_command(S().vac.state == "cleaning" ? "pause" : "start");
  });
  lv_obj_t *d = button(parent, dock.x, dock.y, dock.w, dock.h, C_CARD, 18);
  centred(d, s.f.icon_s, C_TEXT, I_DOCK, 0, -9);
  centred(d, s.f.small, C_TEXT, "Dock", 0, 14);
  on_click(d, [](lv_event_t *) {
    if (S().vac_command) S().vac_command("dock");
  });

  if (drive) {
    lv_obj_t *dc = box(parent, drv.x, drv.y, drv.w, drv.h, C_CARD, 20);
    lv_obj_t *tg = button(dc, 8, 10, drv.w - 16, 40, C_BLUE, 14);
    u.remote = centred(tg, s.f.small, C_TEXT, "TAKE CONTROL");
    on_click(tg, [](lv_event_t *) {
      if (S().rv_toggle) S().rv_toggle();
    });
    lv_obj_t *pad = holder(dc, (drv.w - 210) / 2, drv.h - 178, 210, 168);
    drive_button(pad, LV_ALIGN_TOP_MID, I_UP, "forward");
    drive_button(pad, LV_ALIGN_LEFT_MID, I_LEFT, "left");
    drive_button(pad, LV_ALIGN_RIGHT_MID, I_RIGHT, "right");
    drive_button(pad, LV_ALIGN_BOTTOM_MID, I_DOWN, "backward");
    lv_obj_t *st = button(pad, 0, 0, 60, 52, 0xE5484D, 26);
    lv_obj_align(st, LV_ALIGN_CENTER, 0, 0);
    centred(st, s.f.icon, C_TEXT, I_STOP);
    on_click(st, [](lv_event_t *) {
      if (S().rv_release) S().rv_release();
    });
  }
  vacuum_update();
}

// ================================================================== RADIO ====

struct RadioUi {
  std::vector<lv_obj_t *> players;
  lv_obj_t *state = nullptr, *vol_text = nullptr, *vol = nullptr;
};
inline RadioUi &radio_ui() {
  static RadioUi u;
  return u;
}

inline void radio_update() {
  State &s = S();
  RadioUi &u = radio_ui();
  if (!u.state || s.players.empty()) return;
  if (s.radio_player < 0 || s.radio_player >= (int) s.players.size()) s.radio_player = 0;
  for (size_t i = 0; i < u.players.size(); i++)
    lv_obj_set_style_bg_color(u.players[i], lv_color_hex((int) i == s.radio_player ? C_BLUE : C_CARD), LV_PART_MAIN);
  const Player &p = s.players[s.radio_player];
  set_text(u.state, p.state == "playing"       ? "Playing"
                    : p.state == "paused"      ? "Paused"
                    : p.state == "unavailable" ? "Unavailable"
                    : p.state.empty()          ? "--"
                                               : "Stopped");
  if (!lv_obj_has_state(u.vol, LV_STATE_PRESSED) && !std::isnan(p.volume)) {
    set_slider(u.vol, (int) lroundf(p.volume * 100));
    char b[12];
    snprintf(b, sizeof(b), "%d %%", (int) lroundf(p.volume * 100));
    set_text(u.vol_text, b);
  }
}

inline void radio_build(lv_obj_t *parent, int W, int H) {
  State &s = S();
  const bool land = s.landscape;
  RadioUi &u = radio_ui();
  u = RadioUi{};
  lv_obj_clean(parent);
  const int np = (int) s.players.size(), ns = (int) s.stations.size();
  const bool speech = s.has_tts;
  const int lw = land && speech ? 232 : W - 12;  // width of the radio column

  const int top = np > 1 ? 42 : 0;
  const int cols = ns > 1 ? 2 : 1;
  const int rows = ns ? (ns + cols - 1) / cols : 0;
  // 118 px: stop button, state line and volume slider below the stations
  const int room = (land ? H : speech ? 220 : H) - top - 130;
  const int sh = rows ? std::max(38, std::min(72, room / rows - 6)) : 0;
  const int say_rows = ((int) s.phrases.size() + 1) / 2;
  const int speech_h = speech ? 24 + say_rows * 48 + 52 : 0;
  const int left_h = top + rows * (sh + 6) + 44 + 8 + 22 + 40;
  const int total = land ? std::max(left_h, speech_h) : left_h + (speech ? speech_h + 8 : 0);
  lv_obj_t *area = holder(parent, 0, 0, W, H, total > H ? LV_DIR_VER : LV_DIR_NONE);

  if (np > 1) {
    const std::vector<Rect> c = grid(np, np, 6, 0, lw, 34, 4);
    for (int i = 0; i < np; i++) {
      lv_obj_t *b = button(area, c[i].x, 0, c[i].w, 34, C_CARD, 16);
      lv_obj_t *l = label_fit(b, s.f.small, C_TEXT, 0, 0, c[i].w - 8, s.players[i].name);
      lv_obj_set_style_text_align(l, LV_TEXT_ALIGN_CENTER, LV_PART_MAIN);
      lv_obj_center(l);
      on_click(b, [](lv_event_t *e) {
        S().radio_player = arg_of(e);
        radio_update();
      }, i);
      u.players.push_back(b);
    }
  }
  int y = top;
  const std::vector<Rect> st = grid(ns, cols, 6, y, lw, rows ? rows * (sh + 6) - 6 : 0, 6);
  for (int i = 0; i < ns; i++) {
    lv_obj_t *b = button(area, st[i].x, st[i].y, st[i].w, st[i].h, s.stations[i].color, 16);
    lv_obj_t *l = label_fit(b, s.f.med, C_TEXT, 0, 0, st[i].w - 8, s.stations[i].name);
    lv_obj_set_style_text_align(l, LV_TEXT_ALIGN_CENTER, LV_PART_MAIN);
    lv_obj_center(l);
    on_click(b, [](lv_event_t *e) {
      if (S().radio_play) S().radio_play(arg_of(e));
    }, i);
  }
  y += rows * (sh + 6);
  lv_obj_t *stop = button(area, 6, y, lw, 44, C_CARD_HI, 16);
  centred(stop, s.f.med, C_TEXT, "Stop");
  on_click(stop, [](lv_event_t *) {
    if (S().radio_stop) S().radio_stop();
  });
  y += 52;
  u.state = label(area, s.f.small, C_SUB, 8, y, "--");
  u.vol_text = label(area, s.f.small, C_TEXT, 6 + lw - 50, y, "--");
  y += 24;
  u.vol = slider(area, 6, y, lw, 34, 0, 100, C_BLUE, 16);
  lv_obj_add_event_cb(u.vol, [](lv_event_t *e) {
    char b[12];
    snprintf(b, sizeof(b), "%d %%", (int) lv_slider_get_value(target_of(e)));
    set_text(radio_ui().vol_text, b);
  }, LV_EVENT_VALUE_CHANGED, nullptr);
  lv_obj_add_event_cb(u.vol, [](lv_event_t *e) {
    if (S().radio_volume) S().radio_volume(lv_slider_get_value(target_of(e)) / 100.0f);
  }, LV_EVENT_RELEASED, nullptr);
  y += 42;

  if (speech) {
    const int sx = land ? 244 : 6, sw = land ? W - 250 : W - 12;
    int sy = land ? 0 : y;
    label(area, s.f.small, C_SUB, sx + 2, sy + 2, "Say out loud");
    sy += 24;
    const int np2 = (int) s.phrases.size();
    const std::vector<Rect> c = grid(np2, 2, sx, sy, sw, say_rows ? say_rows * 48 - 4 : 0, 4);
    for (int i = 0; i < np2; i++) {
      lv_obj_t *b = button(area, c[i].x, c[i].y, c[i].w, c[i].h, C_CARD, 16);
      lv_obj_t *l = label_fit(b, s.f.small, C_TEXT, 0, 0, c[i].w - 8, s.phrases[i].label);
      lv_obj_set_style_text_align(l, LV_TEXT_ALIGN_CENTER, LV_PART_MAIN);
      lv_obj_center(l);
      on_click(b, [](lv_event_t *e) {
        if (S().radio_say) S().radio_say(S().phrases[arg_of(e)].text);
      }, i);
    }
    sy += say_rows * 48;
    lv_obj_t *w = button(area, sx, sy, sw, 52, C_BLUE, 16);
    centred(w, s.f.med, C_TEXT, "Write a message...");
    on_click(w, [](lv_event_t *) {
      if (S().radio_write) S().radio_write();
    });
  }
  radio_update();
}

// ================================================================== CODES ====

inline void codes_build(lv_obj_t *parent, int W, int H) {
  State &s = S();
  lv_obj_clean(parent);
  const int n = (int) s.codes.size();
  if (n == 0) return;
  const bool land = s.landscape;
  const int cols = land ? (n <= 4 ? 2 : n <= 9 ? 3 : 5) : (n <= 4 ? 1 : n <= 10 ? 2 : 3);
  const int rows = (n + cols - 1) / cols;
  const int min_h = land ? 32 : 40;
  int h = (H - 6 * (rows - 1)) / rows;
  h = std::max(min_h, std::min(96, h));
  const int total = rows * h + 6 * (rows - 1);
  lv_obj_t *area = holder(parent, 0, 0, W, H, total > H ? LV_DIR_VER : LV_DIR_NONE);
  const std::vector<Rect> c = grid(n, cols, 8, 0, W - 16, total, 6);
  for (int i = 0; i < n; i++) {
    lv_obj_t *b = button(area, c[i].x, c[i].y, c[i].w, c[i].h, s.codes[i].color, 12);
    lv_obj_t *l = label_fit(b, s.f.small, C_TEXT, 0, 0, c[i].w - 8, s.codes[i].label);
    lv_obj_set_style_text_align(l, LV_TEXT_ALIGN_CENTER, LV_PART_MAIN);
    lv_obj_center(l);
    on_click(b, [](lv_event_t *e) {
      if (S().code_open) S().code_open(arg_of(e));
    }, i);
  }
}

// Fills the full-screen overlay with the dialog of code i: yes/no, a row of
// values, or a slider. Every path hides the overlay again.
inline void code_dialog(lv_obj_t *overlay, int i) {
  State &s = S();
  if (i < 0 || i >= (int) s.codes.size()) return;
  const Code &c = s.codes[i];
  static int current;
  static lv_obj_t *over, *number_label, *sl;
  current = i;
  over = overlay;
  sl = nullptr;
  lv_obj_clean(overlay);
  const bool choose = !c.values.empty();
  const bool slide = !choose && c.value_entity[0] && c.max > c.min;

  lv_obj_t *p = box(overlay, 0, 0, 300, slide ? 240 : choose ? 190 : 180, 0x1F2430, 16);
  lv_obj_center(p);
  lv_obj_set_style_border_width(p, 2, LV_PART_MAIN);
  lv_obj_set_style_border_color(p, lv_color_hex(0x6B7280), LV_PART_MAIN);
  lv_obj_t *q = label(p, s.f.med, C_TEXT, 16, 14, c.question);
  lv_obj_set_size(q, 264, slide ? 24 : 72);
  lv_label_set_long_mode(q, slide ? LV_LABEL_LONG_MODE_DOTS : LV_LABEL_LONG_MODE_WRAP);
  lv_obj_set_style_text_align(q, LV_TEXT_ALIGN_CENTER, LV_PART_MAIN);

  auto close = [](lv_event_t *) { lv_obj_add_flag(over, LV_OBJ_FLAG_HIDDEN); };
  if (choose) {
    const int m = (int) c.values.size();
    const std::vector<Rect> r = grid(m, m, 12, 88, 272, 44, 4);
    for (int k = 0; k < m; k++) {
      lv_obj_t *b = button(p, r[k].x, r[k].y, r[k].w, r[k].h, C_CARD_HI, 12);
      centred(b, s.f.small, C_TEXT, c.values[k]);
      on_click(b, [](lv_event_t *e) {
        lv_obj_add_flag(over, LV_OBJ_FLAG_HIDDEN);
        if (S().code_send) S().code_send(current, S().codes[current].values[arg_of(e)]);
      }, k);
    }
    lv_obj_t *x = button(p, 58, 142, 180, 36, 0x4B5563, 14);
    centred(x, s.f.small, C_TEXT, "Cancel");
    on_click(x, close);
    return;
  }
  if (slide) {
    number_label = label(p, s.f.xl, 0xFFC233, 0, 0, "0");
    lv_obj_align(number_label, LV_ALIGN_TOP_MID, 0, 42);
    sl = slider(p, 28, 112, 240, 30, c.min, c.max, C_BLUE, 15);
    lv_slider_set_value(sl, (c.min + c.max) / 2, LV_ANIM_OFF);
    lv_obj_set_style_bg_color(sl, lv_color_hex(C_TEXT), LV_PART_KNOB);
    lv_obj_set_style_bg_opa(sl, LV_OPA_COVER, LV_PART_KNOB);
    lv_obj_set_style_pad_all(sl, 7, LV_PART_KNOB);
    char b[12];
    snprintf(b, sizeof(b), "%d", (c.min + c.max) / 2);
    lv_label_set_text(number_label, b);
    lv_obj_add_event_cb(sl, [](lv_event_t *e) {
      char b[12];
      snprintf(b, sizeof(b), "%d", (int) lv_slider_get_value(target_of(e)));
      lv_label_set_text(number_label, b);
    }, LV_EVENT_VALUE_CHANGED, nullptr);
  }
  const int by = slide ? 170 : 110;
  lv_obj_t *no = button(p, slide ? 14 : 154, by, 128, 54, 0x4B5563, 16);
  centred(no, s.f.med, C_TEXT, slide ? "Cancel" : "No");
  on_click(no, close);
  lv_obj_t *yes = button(p, slide ? 154 : 14, by, 128, 54, 0x16A34A, 16);
  centred(yes, s.f.med, C_TEXT, slide ? "Send" : "Yes");
  on_click(yes, [](lv_event_t *) {
    lv_obj_add_flag(over, LV_OBJ_FLAG_HIDDEN);
    if (!S().code_send) return;
    static char v[12];
    if (sl) snprintf(v, sizeof(v), "%d", (int) lv_slider_get_value(sl));
    S().code_send(current, sl ? v : nullptr);
  });
}

// Repaint whatever is built from the current state.
inline void refresh() {
  home_update();
  lights_update();
  smart_update();
  vacuum_update();
  radio_update();
  for (auto &f : S().refreshers) f();
}

}  // namespace jc
