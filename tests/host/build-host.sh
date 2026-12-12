#!/bin/bash
# Author: Codex app agent — 2026-09-22
set -euo pipefail
mkdir -p .test-output
json_dir=${ARDUINOJSON_DIR:-.pio/libdeps/esp32dev/ArduinoJson/src}
if [[ ! -f "$json_dir/ArduinoJson.h" ]]; then
  echo 'Install the pinned ArduinoJson dependency with pio run -e esp32dev, or set ARDUINOJSON_DIR.' >&2
  exit 1
fi
flags=(-std=c++17 -g -O1 -fsanitize=address,undefined,float-cast-overflow,float-divide-by-zero
  -fno-sanitize-recover=all -fno-omit-frame-pointer -no-pie
  -DARDUINOJSON_ENABLE_STD_STRING=1 -DARDUINOJSON_ENABLE_ARDUINO_STRING=0
  -DARDUINOJSON_ENABLE_ARDUINO_STREAM=0 -DARDUINOJSON_ENABLE_ARDUINO_PRINT=0
  -Itests/host/stubs -Isrc -I"$json_dir")
targets=("$@")
if [[ ${#targets[@]} == 0 ]]; then targets=(harness regressions controls allocation review sunrise-review current-budget scenes protocol-live live-render effect-behavior); fi
for test in "${targets[@]}"; do
  extra=()
  # Test model budget only: not a measured or recommended hardware current rating.
  if [[ "$test" == regressions ]]; then extra=(-DLIGHTS_CURRENT_CEILING_MA=5000); fi
  if [[ "$test" == current-budget ]]; then
    ceiling=$(python3 -c 'import configparser,re; c=configparser.ConfigParser(interpolation=None); c.read("platformio.ini"); print(re.search(r"-DLIGHTS_CURRENT_CEILING_MA=(\d+)",c["env"]["build_flags"])[1])')
    extra=(-DLIGHTS_CURRENT_CEILING_MA="$ceiling")
  fi
  if [[ "$test" == scenes || "$test" == live-render || "$test" == effect-behavior ]]; then extra=(-DLIGHTS_CURRENT_CEILING_MA=3000); fi
  if [[ "$test" == review || "$test" == scenes ]]; then
    ble_dir=${ARDUINO_ESP32_DIR:-$HOME/.platformio/packages/framework-arduinoespressif32}/libraries/BLE/src
    [[ -f "$ble_dir/BLEValue.cpp" ]] || { echo 'Set ARDUINO_ESP32_DIR to pinned Arduino ESP32 2.0.17.' >&2; exit 1; }
    extra+=(-DLIGHTS_TEST_BLE_VALUE -I"$ble_dir" "$ble_dir/BLEValue.cpp")
  fi
  g++ "${flags[@]}" "${extra[@]}" "tests/host/$test.cpp" -o ".test-output/$test"
done
