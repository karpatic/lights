#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Swipe effect that alternates between colorOne and colorTwo
void mode_swipe(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    int pixelsFilled = 0;
    bool usecolorOne = true;
  };
  auto& state=data->state<State>();
  auto& pixelsFilled=state.pixelsFilled;
  auto& usecolorOne=state.usecolorOne;
  const struct_message* cfg = config ? config : &myData;
  if(!state.timer.steps(data->now(),map(cfg->speed,0,100,500,50))) return;

  // Default behavior: alternate between colorOne and colorTwo
  uint32_t color = usecolorOne ? cfg->colorOne : cfg->colorTwo;
  int drawnPixel=data->motion.pixel;
  bool turn=cfg->direction==2 && (data->pixelCount==1 ||
    (drawnPixel==data->pixelCount-1 && data->motion.direction>0) ||
    (drawnPixel==0 && data->motion.direction<0));
  effect_swipe(data, cfg->direction, color);
// Track when we've filled all pixels
  if ((cfg->direction==2 ? turn : ++pixelsFilled>=data->pixelCount)) {
    usecolorOne = !usecolorOne;
    pixelsFilled = 0;
    if(turn) data->motion.pixel=drawnPixel; // redraw the boundary in the next wipe color
  }
}
