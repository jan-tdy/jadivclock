# JadivClock

A touch-screen smart-home panel firmware for [ESPHome](https://esphome.io),
built for the Elecrow CrowPanel Advance 3.5" (ESP32-S3, ILI9488 SPI display,
GT911 touch). A reduced clock-only build for the CrowPanel 2.4" (ESP32,
ILI9341, resistive touch) is also included. You compose it from small packages and configure it with
substitutions - there is no code to edit.

## v3: new UI and web designer

**[JadivClock Studio](https://jan-tdy.github.io/jadivclock/)** is a web designer for the v3 firmware: choose
the features, enter your Home Assistant entities, compose the home screen,
preview landscape (480×320) and phone (320×480) layouts and download a finished
YAML. Nothing is uploaded anywhere.

To run it locally instead:

```
python3 -m http.server --directory studio 8000   # then http://localhost:8000
```

Reference for hand-written configurations: [docs/v3.md](docs/v3.md). v3 needs
ESPHome 2026.12 or newer and supports the CrowPanel Advance 3.5".

> **Status: v3 is new.** It passes `esphome config`, code generation and a C++
> syntax check, and its screens were rendered on a PC; it has **not yet been
> flashed to a panel**. Please open an issue if something misbehaves.

The sections below describe the **v2** packages, which are unchanged and also
cover the CrowPanel 2.4" (clock only).

## Features (each one an optional package)

- Home screen with clock, date, greeting and Wi-Fi signal; landscape or portrait
  ("phone" mode), with auto-return to the home screen
- **Weather** - Open-Meteo, no API key: current, next 12 hours, 6 days
- **Todoist agenda** - complete and reschedule tasks, optionally with the next Home
  Assistant calendar event
- **Lights** - Home Assistant lights with brightness and colour temperature
- **Thermometers** - temperature, humidity and trend arrows
- **Vacuum** - robot vacuum status, pause/resume, dock
- **Broadcast** - receive popups from Home Assistant, with a message history
  and an unread counter; send messages and questions (with an answer) to
  another panel
- Buzzer, backlight control, on-device settings

## Quick start

```yaml
substitutions:
  name: my-clock
  friendly_name: My JadivClock
  timezone: Europe/Berlin
  weather_lat: "52.52"
  weather_lon: "13.405"

packages:
  core: github://jan-tdy/jadivclock/packages/core.yaml@main
  hw: github://jan-tdy/jadivclock/packages/hw/crowpanel_35.yaml@main
  ui: github://jan-tdy/jadivclock/packages/ui/base.yaml@main
  weather: github://jan-tdy/jadivclock/packages/features/weather.yaml@main
```

Add the other features the same way. Full walk-through:
[docs/getting-started.md](docs/getting-started.md). Examples:
[examples/minimal.yaml](examples/minimal.yaml),
[examples/full.yaml](examples/full.yaml).

## Documentation

- [v3 reference](docs/v3.md)
- [Getting started](docs/getting-started.md)
- [Architecture and design](docs/ARCHITECTURE.md)
- [Hardware: CrowPanel Advance 3.5"](docs/hardware-crowpanel-35.md)
- [Hardware: CrowPanel 2.4" (clock only)](docs/hardware-crowpanel-24.md)
- Features: [weather](docs/features/weather.md),
  [todoist](docs/features/todoist.md), [lights](docs/features/lights.md),
  [thermometers](docs/features/thermometers.md),
  [vacuum](docs/features/vacuum.md),
  [broadcast](docs/features/broadcast.md)
- [Home Assistant side of broadcast and questions](docs/home-assistant.md)

## License

MIT, see [LICENSE](LICENSE).
