#ifndef LIGHTING_EFFECTS_H
#define LIGHTING_EFFECTS_H

#include <new>
#include <Arduino.h>
#include <Adafruit_NeoPixel.h>
#include "communications.h"

// Each effect keeps its own deadline. Carry fractional-frame time forward
// instead of rounding every interval up to a render tick. Fast effects may
// simulate a few substeps, but never replay an unbounded backlog after a stall.
struct EffectTimer {
  uint32_t last=0;
  bool ready=false;
  void reset(uint32_t now) { last=now;ready=true; }
  unsigned steps(uint32_t now,uint32_t interval,unsigned limit=1) {
    if(!ready) { reset(now);return 1; }
    uint32_t dt=now-last;
    if(dt<interval || !interval) return 0;
    uint32_t due=dt/interval;
    last+=due*interval;
    return due>limit ? limit : due;
  }
};

// Strip data structure to hold RGB values for each pixel
struct PixelBuffer {
  // Bounded storage: no frame-time heap allocation; one renderer owns each buffer.
  uint32_t pixels[1000] = {};
  int pixelCount;
  bool entered = false;
  bool baseChanged = false;
  struct Motion { int pixel=0; int direction=1; int shiftSteps=0; } motion;
  explicit PixelBuffer(int count) : pixelCount(constrain(count,1,1000)) {}
  void resize(int count) { pixelCount=constrain(count,1,1000); }
  void copyFrom(const PixelBuffer& source) {
    for (int i=0;i<pixelCount;i++) pixels[i]=source.getPixelColor(i);
  }
  void clear() {
    for (int i = 0; i < pixelCount; i++) {
      pixels[i] = 0;
    }
  }
  
  void setPixelColor(int index, uint32_t color) {
    if (index >= 0 && index < pixelCount) {
      pixels[index] = color;
    }
  }
  
  uint32_t getPixelColor(int index) const {
    if (index >= 0 && index < pixelCount) {
      return pixels[index];
    }
    return 0;
  }
};

// State is owned by the invocation buffer, never a function static. PixelBuffer
// stays small enough for cached source frames inside an effect's state.
struct StripData : PixelBuffer {
  alignas(8) unsigned char storage[4352] = {};
  bool stateReady=false;
  uint32_t clock=0, seed=1;
  bool explicitClock=false, seeded=false;
  uint8_t coverage[1000]={};
  explicit StripData(int n):PixelBuffer(n) {}
  uint32_t now() const { return explicitClock ? clock : millis(); }
  long random(long lo,long hi) {
    if(!seeded) return ::random(lo,hi); // legacy global seed contract
    seed ^= seed<<13; seed ^= seed>>17; seed ^= seed<<5;
    return hi<=lo ? lo : lo+seed%uint32_t(hi-lo);
  }
  long random(long hi) { return random(0,hi); }
  uint32_t randomColor() { auto r=random(256),g=random(256),b=random(256);return (r<<16)|(g<<8)|b; }
  template<class T> T& state() {
    static_assert(sizeof(T)<=sizeof(storage),"Effect state exceeds measured arena");
    static_assert(alignof(T)<=8,"Effect alignment exceeds arena");
    if(entered || !stateReady) { new (storage) T{};stateReady=true; }
    return *reinterpret_cast<T*>(storage);
  }
  void clear() { PixelBuffer::clear(); for(int i=0;i<pixelCount;i++) coverage[i]=0; }
  void setPixelColor(int i,uint32_t c) {
    PixelBuffer::setPixelColor(i,c);
    if(i>=0 && i<pixelCount) coverage[i]=255; // black is a covered sample
  }
};

extern struct_message myData;
extern Adafruit_NeoPixel& strip;

// Strip data arrays for transition blending
extern StripData* stripData;
extern PixelBuffer* stripDataOld;

// Transition management
extern int transitionValue; 

// Utility functions
uint32_t Wheel(byte WheelPos);
uint32_t randomColor();
uint32_t scaleColor(uint32_t color, unsigned scale, unsigned denominator = 100);
StripData* effect_fade(StripData* data, unsigned intensity);
StripData* effect_range(StripData* data, int startPixel, int endPixel, unsigned fadeIntensity);
StripData* effect_shift(StripData* data, unsigned direction);
StripData* effect_swipe(StripData* data, unsigned direction, uint32_t color, int* position = nullptr);
StripData* effect_sweep(StripData* data, unsigned direction, uint32_t color, unsigned length,
                       unsigned count = 1, StripData::Motion* state = nullptr, bool clear = true);

// Effect dispatcher function
void callModeFunction(const char* effect, StripData* data, const struct_message* config = nullptr);

#endif