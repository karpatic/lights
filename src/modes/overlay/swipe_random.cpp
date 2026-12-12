#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Swipe effect with random colors
void mode_swipe_random(StripData* data, const struct_message* config) { 
  struct State {
    EffectTimer timer;
    uint32_t randColor = 0;
    int randPixelsFilled = 0;
  };
  auto& state=data->state<State>();
  auto& randColor=state.randColor;
  if(!randColor) randColor=data->randomColor();
  auto& randPixelsFilled=state.randPixelsFilled;
  const struct_message* cfg = config ? config : &myData;
  if(!state.timer.steps(data->now(),map(cfg->speed,0,100,500,50))) return;

  int drawnPixel=data->motion.pixel;
  bool turn=cfg->direction==2 && (data->pixelCount==1 ||
    (drawnPixel==data->pixelCount-1 && data->motion.direction>0) ||
    (drawnPixel==0 && data->motion.direction<0));
  effect_swipe(data, cfg->direction, scaleColor(randColor,cfg->intensity));
if ((cfg->direction==2 ? turn : ++randPixelsFilled>=data->pixelCount)) {
    randColor = data->randomColor();
    randPixelsFilled = 0;
    if(turn) data->motion.pixel=drawnPixel;
  }
}