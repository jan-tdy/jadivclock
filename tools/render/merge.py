"""Merge a JadivClock config the way ESPHome does (packages, substitutions,
Jinja, !extend) and write it as JSON for render.py.

Run with ESPHome's own Python:  <esphome-python> merge.py config.yaml out.json
"""

import json
from pathlib import Path
import sys

from esphome import yaml_util
from esphome.components.packages import do_packages_pass, merge_packages
from esphome.components.substitutions import do_substitution_pass
from esphome.config import resolve_extend_remove
from esphome.core import CORE, Lambda


def plain(v):
    if isinstance(v, Lambda):
        return {"__lambda__": v.value}
    if isinstance(v, dict):
        return {str(k): plain(x) for k, x in v.items()}
    if isinstance(v, (list, tuple)):
        return [plain(x) for x in v]
    if isinstance(v, bool) or v is None:
        return v
    if isinstance(v, int):
        return int(v)
    if isinstance(v, float):
        return float(v)
    return str(v)


def main():
    path = Path(sys.argv[1]).resolve()
    CORE.config_path = path
    config = yaml_util.load_yaml(path)
    config = do_packages_pass(config)
    config = do_substitution_pass(config)
    config = merge_packages(config)
    resolve_extend_remove(config)
    Path(sys.argv[2]).write_text(json.dumps(plain(config), ensure_ascii=False), encoding="utf-8")


main()
