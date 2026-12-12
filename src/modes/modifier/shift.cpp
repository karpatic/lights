#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// - SPECIAL - Shift mode - Inherits colors. continuously shifts existing pixel colors
void mode_shift(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
  };
  auto& state=data->state<State>();
  const struct_message* cfg = config ? config : &myData;

  uint32_t now = data->now();
  
  // Speed 100 = 50ms (fast), Speed 1 = 1000ms (slow)
  uint32_t shiftInterval = map(cfg->speed, 0, 100, 1000, 50);
  
  if (state.timer.steps(now,shiftInterval)) {
    effect_shift(data, cfg->direction);
}
}