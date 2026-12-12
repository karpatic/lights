#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Juggle effect - uses effect_fade for trails and effect_swipe for dots
void mode_juggle(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    int dotPositions[8] = {};
    uint32_t dotColors[8] = {};
    bool initialized = false;
  };
  auto& state=data->state<State>();
  auto& dotPositions=state.dotPositions;
  auto& dotColors=state.dotColors;
  auto& initialized=state.initialized;
  const struct_message* cfg = config ? config : &myData;

  if (!initialized || data->entered) {
    // Initialize dot positions and colors
    for (int i = 0; i < 8; i++) {
      dotPositions[i] = i * data->pixelCount / 8;
      dotColors[i] = (i%3==0) ? cfg->colorOne : (i%3==1) ? cfg->colorTwo : cfg->colorThree;
    }
    initialized = true;
  }
  
  uint32_t now = data->now();
  
  // Speed controls animation rate
  uint32_t updateInterval = map(cfg->speed, 0, 100, 250, 50);
  
  if (state.timer.steps(now,updateInterval)) {
    // Apply fade effect first for trails
    effect_fade(data, map(cfg->intensity,0,100,50,95)); // 92% fade for smooth trails

    // Update and draw dots using effect_swipe
    int dotCount = constrain(cfg->count,0,8);
    for (int i = 0; i < dotCount; i++) {
      // Move dot
      dotPositions[i] += 1 + (i * 1); // Different speeds for each dot
      if (dotPositions[i] >= data->pixelCount) {
        dotPositions[i] = 0;
        dotColors[i] = (i%3==0) ? cfg->colorOne : (i%3==1) ? cfg->colorTwo : cfg->colorThree;
      }
      
      dotColors[i] = (i%3==0) ? cfg->colorOne : (i%3==1) ? cfg->colorTwo : cfg->colorThree;
      // Draw dot using swipe effect
      effect_swipe(data, 0, dotColors[i], &dotPositions[i]);

    }
  }
}