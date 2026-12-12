#include "lighting.h"

// Independent heads. At overlaps add channels with saturation.
void mode_sweep_dual(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    StripData::Motion forward, reverse {};
  };
  auto& state=data->state<State>();
  auto& forward=state.forward;
  auto& reverse=state.reverse;
  const auto* cfg=config ? config : &myData;

  if(!state.timer.steps(data->now(),map(cfg->speed,0,100,1000,50))) return;
  unsigned length=map(cfg->intensity,0,100,1,10);
  unsigned first=cfg->direction==1 ? 1:0;
  if(cfg->direction==2) {
    if(data->entered) { reverse.pixel=data->pixelCount-1; reverse.direction=-1; }
    first=2;
  }
  effect_sweep(data,first,cfg->colorOne,length,cfg->count,&forward);
  effect_sweep(data,first==2 ? 2 : 1-first,cfg->colorTwo,length,cfg->count,&reverse,false);
}
