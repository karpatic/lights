#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Theater effect with rainbow colors - uses effect_sweep with rainbow colors
void mode_theater(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    uint8_t colorCounter = 0;
  };
  auto& state=data->state<State>();
  auto& colorCounter=state.colorCounter;
  const struct_message* cfg = config ? config : &myData;

  uint32_t now = data->now();
  
  // Speed controls update interval
  uint32_t theaterInterval = map(cfg->speed, 0, 100, 200, 20);
  
  for(unsigned step=state.timer.steps(now,theaterInterval,3);step>0;--step) {
    // Calculate gap size based on intensity (1-100 maps to 1-10)
    unsigned gapSize = map(cfg->intensity, 0, 100, 1, 10);
    
    // Get rainbow color and cycle it
    uint32_t rainbowColor = Wheel(colorCounter);
    colorCounter += 8; // Change color for next cycle
    
    // Use effect_sweep with the rainbow color and gap size
    effect_sweep(data, cfg->direction, rainbowColor, gapSize, cfg->count ? cfg->count : 1);

  }
}