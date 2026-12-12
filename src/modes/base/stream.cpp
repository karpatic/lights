#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Stream mode - creates random color bands and uses effect_shift to move them
void mode_stream(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    EffectTimer injection;
    bool initialized = false;
  };
  auto& state=data->state<State>();
  auto& initialized=state.initialized;
  const struct_message* cfg = config ? config : &myData;

  // Initialize with random colors if not already done
  if (!initialized || data->baseChanged) {
    for (int i = 0; i < data->pixelCount; i++) {
      // Create bands of random hues
      uint32_t randomHue = data->randomColor();
      data->setPixelColor(i, randomHue);
    }
    initialized = true;
  }
  
  uint32_t now = data->now();
  
  // Speed controls shift frequency
  uint32_t shiftInterval = map(cfg->speed, 0, 100, 500, 50);
  
  if (state.timer.steps(now,shiftInterval)) {
    // Use effect_shift to move existing colors
    effect_shift(data, cfg->direction);

  }
  
  // Occasionally inject new random colors at the edge
  uint32_t colorChangeInterval = map(cfg->intensity, 0, 100, 2000, 200);
  if (state.injection.steps(now,colorChangeInterval)) {
    
    // Add new random color at the leading edge
    int newPixel = (cfg->direction == 1 || (cfg->direction == 2 && data->motion.direction < 0)) ? data->pixelCount - 1 : 0;
    data->setPixelColor(newPixel, data->randomColor());
  }
}