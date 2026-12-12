#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Sweep effect using colorOne - one LED lit at a time moving across strip
void mode_sweep(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
  };
  auto& state=data->state<State>();
  const struct_message* cfg = config ? config : &myData;

  uint32_t now = data->now();
  
  // Speed 100 = 50ms (fast), Speed 1 = 1000ms (slow)
  uint32_t sweepInterval = map(cfg->speed, 0, 100, 1000, 50);
  
  if (state.timer.steps(now,sweepInterval)) {
    // Use intensity to control drag length (1-100 maps to 1-10 pixels)
    unsigned dragLength = map(cfg->intensity, 0, 100, 1, 10);
    
    // Fix: Use the count parameter from config instead of calculating from direction
    unsigned count = cfg->count; // Use the actual count parameter
    
    effect_sweep(data, cfg->direction, cfg->colorOne, dragLength, count);
}
}