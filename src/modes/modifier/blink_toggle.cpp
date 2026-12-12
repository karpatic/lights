#include "lighting.h"

void mode_blink_toggle(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    bool on=false;
  };
  auto& state=data->state<State>();
  auto& on=state.on;
  const auto* cfg=config ? config : &myData;

  uint32_t interval=map(cfg->speed,0,100,1000,100);
  if(state.timer.steps(data->now(),interval)) {
    on=!on;
  }
  uint32_t out=on ? cfg->colorOne : cfg->colorTwo;
  for(int i=0;i<data->pixelCount;i++) data->pixels[i]=out;
}
