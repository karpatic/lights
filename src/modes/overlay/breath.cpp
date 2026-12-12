#include "lighting.h"

// Inherit once on entry; explicit color edits rebuild an immutable tri-color base.
void mode_breath(StripData* data, const struct_message* config) {
  struct State {
    PixelBuffer base{1};
    bool initialized=false;
    float phase=0;
    uint32_t lastTime=0;
    uint32_t one=0, two=0, three=0;
  };
  auto& state=data->state<State>();
  auto& base=state.base;
  auto& initialized=state.initialized;
  auto& phase=state.phase;
  auto& lastTime=state.lastTime;
  auto& one=state.one;
  auto& two=state.two;
  auto& three=state.three;
  const auto* cfg=config ? config : &myData;

  bool colors=one!=cfg->colorOne || two!=cfg->colorTwo || three!=cfg->colorThree;
  if(!initialized || data->entered || base.pixelCount!=data->pixelCount || colors) {
    base.resize(data->pixelCount);
    bool inherit=data->entered || !initialized;
    bool lit=false;
    for(int i=0;i<data->pixelCount;i++) lit |= data->pixels[i]!=0;
    if(inherit && lit) base.copyFrom(*data);
    else for(int i=0;i<data->pixelCount;i++) {
      int section=i*3/data->pixelCount;
      base.pixels[i]=section==0 ? cfg->colorOne : section==1 ? cfg->colorTwo : cfg->colorThree;
    }
    one=cfg->colorOne;two=cfg->colorTwo;three=cfg->colorThree;
    initialized=true;
  }
  uint32_t now=data->now();
  uint32_t dt=lastTime ? min(uint32_t(now-lastTime),100U) : 0;
  lastTime=now;
  phase=fmodf(phase+(float)dt/map(cfg->speed,0,100,9000,1500),1.0f);
  float wave=(sinf(phase*TWO_PI)+1)*0.5f;
  wave=wave*wave*(3-2*wave);
  float floor=0.05f+cfg->intensity*0.0065f;
  unsigned level=(floor+wave*(1-floor))*1000;
  for(int i=0;i<data->pixelCount;i++) data->pixels[i]=scaleColor(base.pixels[i],level,1000);
}
