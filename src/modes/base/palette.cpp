#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Palette mode - uses effect_static to create solid colors, cycling through palette
void mode_palette(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    uint8_t paletteIndex = 0;
  };
  auto& state=data->state<State>();
  auto& paletteIndex=state.paletteIndex;
  const struct_message* cfg = config ? config : &myData;

  // Define a color palette (can be expanded)
  const uint32_t palette[] = {cfg->colorOne,cfg->colorTwo,cfg->colorThree};
  const int paletteSize = sizeof(palette) / sizeof(palette[0]);
  
  uint32_t now = data->now();
  
  // Speed controls palette cycling speed
  uint32_t cycleInterval = map(cfg->speed, 0, 100, 1000, 50);
  
  const bool advance=state.timer.steps(now,cycleInterval);
  if (advance || cfg->updated) {
    if(advance) paletteIndex=(paletteIndex+1)%paletteSize;
    
    // Use intensity to blend between palette colors
    uint32_t currentColor = palette[paletteIndex];
    uint32_t nextColor = palette[(paletteIndex + 1) % paletteSize];
    
    // Simple blend based on intensity
    uint8_t blendAmount = map(cfg->intensity, 0, 100, 0, 255);
    
    uint8_t r1 = (currentColor >> 16) & 0xFF;
    uint8_t g1 = (currentColor >> 8) & 0xFF;
    uint8_t b1 = currentColor & 0xFF;
    
    uint8_t r2 = (nextColor >> 16) & 0xFF;
    uint8_t g2 = (nextColor >> 8) & 0xFF;
    uint8_t b2 = nextColor & 0xFF;
    
    uint8_t r = r1 + ((r2 - r1) * blendAmount / 255);
    uint8_t g = g1 + ((g2 - g1) * blendAmount / 255);
    uint8_t b = b1 + ((b2 - b1) * blendAmount / 255);
    
    uint32_t blendedColor = strip.Color(r, g, b);
    
    for(int i=0;i<data->pixelCount;i++) data->pixels[i]=blendedColor;
  }
}
