#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Twinkles effect - uses effect_fade and randomly sets new pixels
void mode_twinkles(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
  };
  auto& state=data->state<State>();
  const struct_message* cfg = config ? config : &myData;

  uint32_t now = data->now();
  
  // Speed controls update rate
  uint32_t updateInterval = map(cfg->speed, 0, 100, 250, 50);
  
  if (state.timer.steps(now,updateInterval)) {
    // Apply fade effect first to existing pixels
    int fadeAmount = map(cfg->intensity, 0, 100, 95, 85); // Higher intensity = slower fade
    effect_fade(data, fadeAmount);

    // Randomly spawn new twinkles based on intensity
    int spawnChance = map(cfg->intensity, 0, 100, 2, 20);
    for (int i = 0; i < data->pixelCount; i++) {
      if (data->getPixelColor(i) == 0 && data->random(0, 1000) < spawnChance) {
        // Start new twinkle
        uint32_t twinkleColor=cfg->colorOne;
        data->setPixelColor(i, twinkleColor);
      }
    }
  }
}