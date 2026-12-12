#ifndef LIGHTS_SCENE_RUNTIME_H
#define LIGHTS_SCENE_RUNTIME_H
#include "lighting.h"
#include <cstring>
#include <array>
#include <memory>

struct LayerRuntime {
  uint8_t id=0,effect=255,role=0,parent=0;
  LayerConfig previous;
  StripData source{1};
  bool changed=true;
};
struct SceneRuntime {
  // One bounded startup allocation: classic ESP32 has a smaller static DRAM
  // linker region than its available heap. Never allocate when applying a scene.
  std::unique_ptr<std::array<LayerRuntime,SCENE_MAX_LAYERS>> slots{
    new (std::nothrow) std::array<LayerRuntime,SCENE_MAX_LAYERS>};
  bool ready() const { return bool(slots); }
  PixelBuffer working{1}, scratch{1};
  uint8_t coverage[1000]={}, scratchCoverage[1000]={};
  int length=0;
  void reset() { if(!ready()) return; for(auto& s:*slots) { s.id=0;s.source.stateReady=false; } length=0; }
  void sync(const SceneConfig& scene,int n,bool entry,uint32_t now) {
    if(!ready()) return;
    if(entry || n!=length) reset();
    length=n;working.resize(n);scratch.resize(n);
    for(auto& s:*slots) {
      bool present=false;
      for(unsigned i=0;i<scene.count;i++) present|=scene.layers[i].id==s.id;
      if(!present) s.id=0;
    }
    for(unsigned i=0;i<scene.count;i++) {
      const auto& c=scene.layers[i];LayerRuntime* slot=nullptr;
      for(auto& s:*slots) if(s.id==c.id) slot=&s;
      if(!slot) for(auto& s:*slots) if(!s.id) { slot=&s;break; }
      auto& s=*slot;
      bool fresh=s.id!=c.id || s.effect!=c.effect || s.role!=c.role || s.parent!=c.parent || s.previous.seed!=c.seed;
      const auto& p=s.previous;
      s.changed=fresh || p.color!=c.color || p.colorTwo!=c.colorTwo || p.colorThree!=c.colorThree ||
        p.speed!=c.speed || p.intensity!=c.intensity || p.direction!=c.direction || p.count!=c.count ||
        p.gain!=c.gain || p.opacity!=c.opacity || p.blend!=c.blend;
      s.source.baseChanged=fresh || c.color!=s.previous.color || c.colorTwo!=s.previous.colorTwo || c.colorThree!=s.previous.colorThree;
      s.source.resize(n);
      if(fresh) {
        s.source.clear();s.source.stateReady=false;s.source.motion=StripData::Motion{};
        s.source.seed=c.seed ? c.seed:1;s.source.seeded=true;s.source.entered=true;
      }
      s.source.explicitClock=true;s.source.clock=now;
      s.id=c.id;s.effect=c.effect;s.role=c.role;s.parent=c.parent;s.previous=c;
    }
  }
  LayerRuntime& state(uint8_t id) { for(auto& s:*slots) if(s.id==id) return s; return (*slots)[0]; }
};
inline uint32_t composePixel(uint32_t back,uint32_t color,unsigned alpha,unsigned blend) {
  uint32_t out=0;
  for(unsigned shift=0;shift<=16;shift+=8) {
    unsigned b=(back>>shift)&255,c=(color>>shift)&255;
    unsigned v=blend ? min(255u,b+c*alpha/10000) : (b*(10000-alpha)+c*alpha)/10000;
    out|=v<<shift;
  }
  return out;
}
inline void runLayer(LayerRuntime& s,const LayerConfig& c,uint32_t now) {
  struct_message cfg{};
  cfg.colorOne=c.color;cfg.colorTwo=c.colorTwo;cfg.colorThree=c.colorThree;
  cfg.speed=c.speed;cfg.intensity=c.intensity;cfg.direction=c.direction;cfg.count=c.count;
  cfg.updated=s.changed;s.source.clock=now;
  callModeFunction(EFFECTS[c.effect].name,&s.source,&cfg);
  if(!EFFECTS[c.effect].sparse) for(int p=0;p<s.source.pixelCount;p++) s.source.coverage[p]=255;
  s.source.entered=s.source.baseChanged=false;s.changed=false;
}
inline uint32_t filterPixel(uint32_t parent,uint32_t mask) {
  uint32_t out=0;
  for(unsigned b=0;b<=16;b+=8) out|=(((parent>>b)&255)*((mask>>b)&255)/255)<<b;
  return out;
}
inline void renderScene(SceneRuntime& runtime,const SceneConfig& scene,StripData& frame,uint32_t now) {
  frame.clear();
  if(!runtime.ready()) return;
  for(unsigned i=0;i<scene.count;i++) {
    const auto& c=scene.layers[i];if(c.role==2) continue;
    auto& s=runtime.state(c.id);runLayer(s,c,now);
    runtime.working.copyFrom(s.source);
    for(int p=0;p<frame.pixelCount;p++) runtime.coverage[p]=s.source.coverage[p];
    // Modifier order is the scene's node order; a modifier targets exactly one generator.
    for(unsigned j=0;j<scene.count;j++) {
      const auto& m=scene.layers[j];if(m.role!=2 || m.parent!=c.id) continue;
      auto& modifier=runtime.state(m.id);runLayer(modifier,m,now);
      const bool spatial=!strcmp(EFFECTS[m.effect].name,"shift") || !strcmp(EFFECTS[m.effect].name,"washingmachine");
      runtime.scratch.copyFrom(runtime.working);
      memcpy(runtime.scratchCoverage,runtime.coverage,frame.pixelCount);
      for(int p=0;p<frame.pixelCount;p++) {
        int from=spatial ? (p-modifier.source.motion.shiftSteps+frame.pixelCount)%frame.pixelCount:p;
        uint32_t transformed=runtime.scratch.pixels[from];
        if(strcmp(EFFECTS[m.effect].name,"shift")) transformed=filterPixel(transformed,modifier.source.pixels[p]);
        transformed=scaleColor(transformed,m.gain);
        runtime.working.pixels[p]=composePixel(runtime.scratch.pixels[p],transformed,m.opacity*100,0);
        if(spatial) runtime.coverage[p]=(runtime.scratchCoverage[p]*(100-m.opacity)+runtime.scratchCoverage[from]*m.opacity)/100;
      }
    }
    for(int p=0;p<frame.pixelCount;p++) {
      unsigned coverage=runtime.coverage[p];
      uint32_t rgb=runtime.working.pixels[p];
      // Sparse kernels store premultiplied RGB trails. Recover straight color for
      // alpha-over; fading a trail then reveals the background instead of erasing it.
      if(EFFECTS[c.effect].sparse && coverage) {
        uint32_t straight=0;
        for(unsigned b=0;b<=16;b+=8) straight|=min(255u,((rgb>>b)&255)*255/coverage)<<b;
        rgb=straight;
      }
      rgb=scaleColor(rgb,c.gain);
      frame.pixels[p]=composePixel(frame.pixels[p],rgb,coverage*c.opacity*100/255,c.blend);
    }
  }
}
#endif
