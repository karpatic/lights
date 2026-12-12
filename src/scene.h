#ifndef LIGHTS_SCENE_H
#define LIGHTS_SCENE_H
#include <stdint.h>
#include "effect_registry.h"
// Six total nodes (generators plus attached modifiers), not an unbounded graph.
constexpr unsigned SCENE_MAX_LAYERS = 6;
constexpr unsigned COMMAND_MAX_BYTES = 512;
struct LayerConfig {
  uint8_t id=0, effect=0;
  uint32_t color=0;
  uint8_t opacity=100, blend=0;
  uint8_t speed=50, intensity=75, direction=0;
  uint8_t role=0, parent=0, count=2, gain=100; // base=0 overlay=1 modifier=2
  uint32_t colorTwo=0, colorThree=0, seed=1;
};
struct SceneConfig {
  uint8_t count=0;
  LayerConfig layers[SCENE_MAX_LAYERS];
  uint32_t definitionId=0; // Last full schema-2 command. Zero disables live layer edits.
};
struct TransitionConfig { uint8_t type=1; uint32_t durationMs=2500; };
#endif
