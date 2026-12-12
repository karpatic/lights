#ifndef LIGHTS_TRANSITIONS_H
#define LIGHTS_TRANSITIONS_H
#include "scene.h"
#include "lighting.h"

// Measure elapsed milliseconds once per frame, including across millis() wrap.
// Latch completion so an old fade cannot replay on the next 32-bit timer cycle.
struct TransitionRuntime {
  uint32_t started=0, elapsed=0, duration=0;
  bool active() const { return elapsed<duration; }
  void begin(const TransitionConfig& next,uint32_t now) {
    started=now;
    elapsed=0;
    duration=next.type==1 ? next.durationMs : 0;
  }
  void advance(uint32_t now) {
    if(active()) elapsed=min(uint32_t(now-started),duration);
  }
  unsigned progress() const { return active() ? elapsed*100/duration : 100; }
  uint32_t mix(uint32_t old,uint32_t fresh) const {
    if(!active()) return fresh;
    uint32_t result=0;
    for(unsigned b=0;b<=16;b+=8) {
      int a=(old>>b)&255,z=(fresh>>b)&255;
      result|=uint32_t(a+(z-a)*int(elapsed)/int(duration))<<b;
    }
    return result;
  }
};
#endif
