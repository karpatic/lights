#include "lighting.h"

// Two pulses per beat. Compute the envelope independently of intensity so a
// faster tempo cannot cap how bright the selected color can get.
void mode_heartbeat(StripData* data, const struct_message* config) {
  struct State {
    uint32_t lastBeat = 0;
    EffectTimer timer;
  };
  auto& state=data->state<State>();
  const auto* cfg=config ? config : &myData;
  const uint32_t now=data->now();
  const uint32_t beatInterval=map(cfg->speed,0,100,1200,400);
  if(!state.timer.ready) state.lastBeat=now;
  if(!state.timer.steps(now,50)) return;

  const uint32_t elapsed=(now-state.lastBeat)%beatInterval;
  state.lastBeat=now-elapsed;
  // Phase and amplitude in thousandths. The weaker second pulse starts
  // one quarter of a cycle after the first and decays more slowly.
  const unsigned phase=elapsed*1000/beatInterval;
  unsigned amplitude=0;
  if(phase<200) amplitude=(200-phase)*5;
  else if(phase>=250 && phase<570) amplitude=(570-phase)*800/320;
  const uint32_t color=scaleColor(cfg->colorOne,amplitude*cfg->intensity,100000);
  for(int i=0;i<data->pixelCount;i++) data->setPixelColor(i,color);
}
