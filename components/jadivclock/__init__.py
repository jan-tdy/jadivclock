"""JadivClock UI engine: a header-only helper used by the packages in packages/v3.

It carries the data model (lights, thermometers, ...) and the LVGL code that lays
pages out at runtime, so that a configuration with two lights and one with six
both fill the screen without gaps.
"""

import esphome.codegen as cg
import esphome.config_validation as cv

CODEOWNERS = ["@jan-tdy"]
DEPENDENCIES = ["lvgl"]

CONFIG_SCHEMA = cv.Schema({})


async def to_code(config):
    cg.add_global(
        cg.RawStatement('#include "esphome/components/jadivclock/jadivclock.h"')
    )
