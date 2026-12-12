#include "lighting.h"

void mode_blink_random(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    bool on=false;
    uint32_t color=0;
  };
  auto& state=data->state<State>();
  auto& on=state.on;
  auto& color=state.color;
  const auto* cfg=config ? config : &myData;

  uint32_t interval=map(cfg->speed,0,100,1000,100);
  if(state.timer.steps(data->now(),interval)) {
    on=!on;
    if(on) color=data->randomColor();
  }
  if(!color) color=data->randomColor();
  uint32_t out=on ? scaleColor(color,cfg->intensity) : 0;
  for(int i=0;i<data->pixelCount;i++) data->pixels[i]=out;
}
