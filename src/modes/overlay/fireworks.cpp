#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Fireworks effect - uses effect_swipe to create rocket, then custom explosion
void mode_fireworks(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    uint32_t lastLaunch = 0;
    bool rocketActive = false;
    bool exploding = false;
    int explosionFrame = 0;
    int explosionCenter = 0;
    uint32_t explosionColor = 0;
    int rocketPixel = 0;
  };
  auto& state=data->state<State>();
  auto& lastLaunch=state.lastLaunch;
  auto& rocketActive=state.rocketActive;
  auto& exploding=state.exploding;
  auto& explosionFrame=state.explosionFrame;
  auto& explosionCenter=state.explosionCenter;
  auto& explosionColor=state.explosionColor;
  auto& rocketPixel=state.rocketPixel;
  const struct_message* cfg = config ? config : &myData;

  uint32_t now = data->now();
  
  // Speed controls animation rate
  uint32_t updateInterval = map(cfg->speed, 0, 100, 250, 50);
  
  if (state.timer.steps(now,updateInterval)) {
    if (!rocketActive && !exploding) {
      // Launch interval based on intensity
      uint32_t launchInterval = map(cfg->intensity, 0, 100, 3000, 500);
      if (now - lastLaunch >= launchInterval) {
        rocketActive = true;
        rocketPixel = 0;
        lastLaunch = now;
      }
    }
    
    if (rocketActive) {
      // Use effect_swipe to create rocket trail
      uint32_t rocketColor = cfg->colorOne;
      effect_swipe(data, cfg->direction, rocketColor, &rocketPixel);

      rocketPixel++;
      if (rocketPixel >= data->pixelCount * 0.7f) {
        // Start explosion
        rocketActive = false;
        exploding = true;
        explosionFrame = 0;
        explosionCenter = min(rocketPixel, data->pixelCount - 1);
        explosionColor = data->randomColor();
      }
    }
    
    if (exploding) {
      // Clear strip first
      data->clear();
      
      // Draw explosion manually (too complex for simple effects)
      int radius = explosionFrame / 2;
      for (int i = max(0, explosionCenter - radius); 
           i <= min(data->pixelCount - 1, explosionCenter + radius); i++) {
        // Frame 15 must leave no RGB or coverage during the next launch.
        uint8_t brightness = 255 - explosionFrame * 17;
        if (brightness > 0) {
          uint8_t r = ((explosionColor >> 16) & 0xFF) * brightness / 255;
          uint8_t g = ((explosionColor >> 8) & 0xFF) * brightness / 255;
          uint8_t b = (explosionColor & 0xFF) * brightness / 255;
          data->setPixelColor(i, strip.Color(r, g, b));
          data->coverage[i]=brightness; // explosion envelope reveals lower layers
        }
      }
      
      explosionFrame++;
      if (explosionFrame > 15) {
        exploding = false;
        lastLaunch = now; // intensity controls the pause after each completed burst
      }
    }
  }
}
