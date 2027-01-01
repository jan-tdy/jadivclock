// Example configurations offered in the "Start from" menu. Entity ids are
// placeholders.
"use strict";

window.JC.PRESETS = {
  minimal: {
    version: 1,
    device: { name: "jadivclock-minimal", friendly_name: "JadivClock" },
    features: {
      lights: { on: true, items: [{ name: "Lamp", entity: "light.lamp" }] },
    },
  },
  full: {
    version: 1,
    device: { name: "jadivclock-full", friendly_name: "JadivClock", user_name: "Alex" },
    features: {
      lights: { on: true, items: [
        { name: "Living room", entity: "light.living_room", color_temp: true },
        { name: "Office", entity: "light.office", color_temp: true },
        { name: "Hall", entity: "light.hall", color_temp: false },
      ] },
      thermometers: { on: true, items: [
        { name: "Outside", temperature: "sensor.outdoor_temperature", humidity: "sensor.outdoor_humidity", outdoor: true },
        { name: "Living room", temperature: "sensor.living_temperature", humidity: "sensor.living_humidity" },
        { name: "Office", temperature: "sensor.office_temperature" },
        { name: "Bedroom", temperature: "sensor.bedroom_temperature", humidity: "sensor.bedroom_humidity" },
      ] },
      sliders: { on: true, items: [{ name: "Heating", entity: "input_number.heating", min: 16, max: 26, step: 0.5 }] },
      vacuum: { on: true, entity: "vacuum.robot", battery: "sensor.robot_battery", status: "sensor.robot_status",
                room: "sensor.robot_room", progress: "sensor.robot_progress", remote: true },
      calendar: { on: true, entity: "calendar.family" },
      todoist: { on: true },
      weather: { on: true },
      rain: { on: true },
      meteogram: { on: true },
      map: { on: true, tracker: "device_tracker.phone", name: "Phone" },
      radio: { on: true, tts_entity: "tts.google_translate_en_com",
        players: [{ name: "Kitchen", entity: "media_player.kitchen" }, { name: "Office PC", entity: "media_player.office_pc" }],
        stations: [
          { name: "Jazz", url: "https://example.com/jazz.mp3" },
          { name: "News", url: "https://example.com/news.mp3" },
        ],
        phrases: [
          { label: "Dinner", text: "Dinner is ready." },
          { label: "Leaving", text: "We are leaving in a minute." },
          { label: "Come here", text: "Please come here." },
        ] },
      codes: { on: true, reporter_entity: "input_select.who", reporter_name: "Alex", items: [
        { label: "Dinner", question: "Announce that dinner is ready?", entity: "input_button.dinner", color: "#92400e" },
        { label: "Mood", question: "How is the mood?", entity: "input_button.mood", kind: "values",
          value_entity: "input_select.mood", values: "-, 0, +" },
        { label: "Hungry", question: "How hungry?", entity: "script.hungry", kind: "slider",
          value_entity: "input_number.hunger", min: 1, max: 10 },
        { label: "Courier", question: "Has the courier arrived?", entity: "scene.courier" },
      ] },
      messages: { on: true },
      send: { on: true, name: "Kitchen panel", broadcast: "text.kitchen_panel_broadcast",
              question: "input_text.kitchen_panel_question", answer: "input_text.kitchen_panel_answer" },
      tools: { on: true },
      extras: { on: true, find_script: "script.find_phone" },
    },
    layout: {
      home_land: ["light:1", "light:2", "vacuum", "temp:2", "temp:3", "calendar"],
      home_port: ["light:1", "light:2", "temp:2", "weather", "vacuum", "calendar"],
      dock_land: ["codes", "lights", "smart", "radio", "extras"],
      dock_port: ["todo", "weather", "codes", "radio"],
    },
  },
};
