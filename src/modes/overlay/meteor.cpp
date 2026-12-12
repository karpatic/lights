#include "lighting.h"

void mode_meteor(StripData* data, const struct_message* config) {
  auto& timer=data->state<EffectTimer>();
  const auto* cfg=config ? config : &myData;
  const uint32_t interval=map(cfg->speed,0,100,150,15);
  const int fade=map(cfg->intensity,0,100,50,90);
  // The fastest 15 ms interval can cross four deadlines in a 50 ms frame.
  // Advance both color and coverage for each step to keep a continuous trail.
  for(unsigned n=timer.steps(data->now(),interval,4);n>0;--n) {
    effect_fade(data,fade);
    effect_swipe(data,cfg->direction,cfg->colorOne);
  }
}
