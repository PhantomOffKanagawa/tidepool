"""The pool as a part of ESPHome. scripts/native/esphome.mjs puts the engine from native/src beside this file."""
import json
from pathlib import Path

import esphome.codegen as cg
import esphome.config_validation as cv
from esphome.const import CONF_ID
from esphome.core import CORE
from esphome.core.entity_helpers import setup_entity
from esphome.helpers import copy_file_if_changed

AUTO_LOAD = ["camera"]

DEPENDENCIES = ["wifi", "api", "logger", "captive_portal"]
ns = cg.esphome_ns.namespace("tidepool")
Tidepool = ns.class_("Tidepool", cg.Component)
PoolCamera = ns.class_("PoolCamera", cg.Component, cg.EntityBase)
CONF_HOTSPOT = "hotspot"
CONF_HOTSPOT_PASSWORD = "hotspot_password"
CONF_BOARD = "board"
CONF_SETTINGS_PAGE = "settings_page"
CONF_UPDATE = "update"
CONF_INSTALL = "install"


def hotspot_password(value):
    """Empty: every panel makes its own and shows it on its LEDs. Otherwise what Wi-Fi takes for a password."""
    value = cv.string_strict(value)
    if value and not 8 <= len(value) <= 63:
        raise cv.Invalid("The password of the panel's own network has 8 to 63 letters, or is empty")
    return value


CONFIG_SCHEMA = cv.Schema(
    {
        cv.GenerateID(): cv.declare_id(Tidepool),
        cv.Required("camera"): cv.ENTITY_BASE_SCHEMA.extend({
            cv.GenerateID(): cv.declare_id(PoolCamera)
        }).extend(cv.COMPONENT_SCHEMA),
        cv.Optional(CONF_HOTSPOT, default="Tidepool"): cv.ssid,
        cv.Optional(CONF_HOTSPOT_PASSWORD, default=""): hotspot_password,
        cv.Optional(CONF_SETTINGS_PAGE): cv.use_id(cg.esphome_ns.namespace("web_server").class_("WebServer")),  # ESPHome's web_server, to have it at /settings too
        cv.Optional(CONF_UPDATE): cv.use_id(cg.esphome_ns.namespace("http_request").class_("HttpRequestUpdate")),  # ESPHome's Update, and with install what fetches a version for it: newer.cpp
        cv.Optional(CONF_INSTALL): cv.use_id(cg.esphome_ns.namespace("http_request").class_("OtaHttpRequestComponent")),
        cv.Optional(CONF_BOARD, default="cosmic_unicorn"): cv.string_strict,  # the folder in native/boards, for whoever asks the panel what it is
    }
).extend(cv.COMPONENT_SCHEMA)


async def to_code(config):
    cg.add_define("USE_CAMERA")
    camera = config["camera"]
    preview = cg.new_Pvariable(camera[CONF_ID])
    await setup_entity(preview, camera, "camera")
    await cg.register_component(preview, camera)
    var = cg.new_Pvariable(config[CONF_ID])
    await cg.register_component(var, config)
    cg.add(var.hotspot(config[CONF_HOTSPOT], config[CONF_HOTSPOT_PASSWORD]))
    cg.add_define("TIDEPOOL_BOARD", config[CONF_BOARD])
    if CONF_SETTINGS_PAGE in config:
        cg.add(var.settings_page(await cg.get_variable(config[CONF_SETTINGS_PAGE])))
    if CONF_UPDATE in config and CONF_INSTALL in config:
        cg.add(var.updates(await cg.get_variable(config[CONF_UPDATE]), await cg.get_variable(config[CONF_INSTALL])))
    places = json.loads((Path(__file__).parent / "places.json").read_text())
    if CORE.is_esp32:
        cg.add_build_flag("-DPOOL_PANEL_SIDE=64")
        cg.add_build_flag("-Wno-misleading-indentation")
        return
    for folder in places["include"]:
        cg.add_build_flag("-I" + folder)
    for folder in places["hide"]:  # or messages of the compiler would name this computer's user and folders
        cg.add_build_flag(f"-ffile-prefix-map={folder}=.")
    copy_file_if_changed(Path(__file__).parent / "pool_ram.py", CORE.relative_build_path("pool_ram.py"))
    cg.add_platformio_option("extra_scripts", ["post:pool_ram.py"])
    cg.add_build_flag("-Wno-misleading-indentation")
    cg.add_build_flag("-Wl,-Map=firmware.map")  # what takes how much of the program: beside firmware.elf, never in native/build
    cg.add(cg.RawExpression("tidepool::guard_updates()"))  # verify.cpp: from here on a new program has to be signed, when this one holds a key
