#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Periodic 1D gradient noise, then rotational/bouncing motion of that immutable pattern.
static float perlinValue(int pixel,int count) {
  // Sample pixel centers and leave at least two samples per noise cell.
  // Sampling the eight lattice boundaries made 2-, 4- and 8-LED strips flat.
  const unsigned period=min(8,max(1,count/2));
  float x=period*(pixel+0.5f)/count;
  int cell=(int)x;float t=x-cell;
  auto gradient=[period](unsigned n) {
    n%=period; n=(n^61U)^(n>>16);n*=9U;n^=n>>4;n*=0x27d4eb2dU;n^=n>>15;
    return (n&1) ? 1.0f : -1.0f;
  };
  float a=gradient(cell)*t,b=gradient(cell+1)*(t-1);
  float fade=t*t*t*(t*(t*6-15)+10);
  return constrain(0.5f+a+(b-a)*fade,0.0f,1.0f);
}
void mode_perlin_move(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    bool initialized = false;
    int lastIntensity=-1;
  };
  auto& state=data->state<State>();
  auto& initialized=state.initialized;
  const struct_message* cfg = config ? config : &myData;

  // Initialize with noise pattern if not done or on update
  if (!initialized || data->baseChanged || state.lastIntensity!=cfg->intensity) {
    // Create noise-based pattern
    for (int i = 0; i < data->pixelCount; i++) {
      // Use position-based noise for initial pattern
      int source=(i-data->motion.shiftSteps+data->pixelCount)%data->pixelCount;
      float noiseValue = perlinValue(source,data->pixelCount);
      uint8_t intensity = 50 + (uint8_t)(noiseValue*205);
      
      // Apply user intensity scaling
      intensity = (intensity * cfg->intensity) / 100;
      
      // Use colorOne as base, or default to blue-green
      uint32_t baseColor = cfg->colorOne;
      uint8_t r = ((baseColor >> 16) & 0xFF) * intensity / 255;
      uint8_t g = ((baseColor >> 8) & 0xFF) * intensity / 255;
      uint8_t b = (baseColor & 0xFF) * intensity / 255;
      
      data->setPixelColor(i, strip.Color(r, g, b));
    }
    initialized = true;
    state.lastIntensity=cfg->intensity;
  }
  
  uint32_t now = data->now();
  
  // Speed controls shift frequency
  uint32_t shiftInterval = map(cfg->speed, 0, 100, 500, 50);
  
  if (state.timer.steps(now,shiftInterval)) {
    // Use effect_shift to move the pattern
    effect_shift(data, cfg->direction);

  }
}
