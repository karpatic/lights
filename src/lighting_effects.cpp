#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Utility functions
uint32_t Wheel(byte WheelPos) {
  WheelPos = 255 - WheelPos;
  if (WheelPos < 85) {
    return strip.Color(255 - WheelPos * 3, 0, WheelPos * 3);
  }
  if (WheelPos < 170) {
    WheelPos -= 85;
    return strip.Color(0, WheelPos * 3, 255 - WheelPos * 3);
  }
  WheelPos -= 170;
  return strip.Color(WheelPos * 3, 255 - WheelPos * 3, 0);
}

uint32_t randomColor() { return strip.Color(random(256),random(256),random(256)); }

uint32_t scaleColor(uint32_t color, unsigned scale, unsigned denominator) {
  return strip.Color(((color>>16)&255)*scale/denominator,
    ((color>>8)&255)*scale/denominator,(color&255)*scale/denominator);
}

// Helpers mutate caller-owned buffers. No allocation or hidden shared motion state.
StripData* effect_fade(StripData* data, unsigned intensity) {
  for (int i=0;i<data->pixelCount;i++) { data->pixels[i]=scaleColor(data->pixels[i],min(intensity,100U)); data->coverage[i]=data->coverage[i]*min(intensity,100U)/100; }
  return data;
}
StripData* effect_range(StripData* data, int start, int end, unsigned outside) {
  // An empty/inverted range stays empty; never exchange its endpoints.
  for(int i=0;i<data->pixelCount;i++) if(i<start || i>end) data->pixels[i]=scaleColor(data->pixels[i],min(outside,100U));
  return data;
}
static void advanceMotion(StripData::Motion& motion, int count, unsigned direction) {
  if (count<=1) { motion.pixel=0; return; }
  motion.pixel=constrain(motion.pixel,0,count-1);
  if(direction==2) {
    if(motion.pixel>=count-1) motion.direction=-1;
    if(motion.pixel<=0) motion.direction=1;
    motion.pixel+=motion.direction;
  } else motion.pixel=(motion.pixel+(direction==1 ? -1:1)+count)%count;
}
StripData* effect_shift(StripData* data, unsigned direction) {
  if(data->pixelCount<=1) return data;
  int sign=direction==1 ? -1:1;
  if(direction==2) {
    if(data->motion.shiftSteps>=data->pixelCount-1) data->motion.direction=-1;
    if(data->motion.shiftSteps<=0) data->motion.direction=1;
    sign=data->motion.direction;
    data->motion.shiftSteps+=sign;
  }
  if(direction!=2) data->motion.shiftSteps=(data->motion.shiftSteps+sign+data->pixelCount)%data->pixelCount;
  if(sign<0) {
    uint32_t first=data->pixels[0];
    uint8_t alpha=data->coverage[0];
    for(int i=0;i<data->pixelCount-1;i++) data->coverage[i]=data->coverage[i+1];
    data->coverage[data->pixelCount-1]=alpha;
    for(int i=0;i<data->pixelCount-1;i++) data->pixels[i]=data->pixels[i+1];
    data->pixels[data->pixelCount-1]=first;
  } else {
    uint32_t last=data->pixels[data->pixelCount-1];
    uint8_t alpha=data->coverage[data->pixelCount-1];
    for(int i=data->pixelCount-1;i>0;i--) data->coverage[i]=data->coverage[i-1];
    data->coverage[0]=alpha;
    for(int i=data->pixelCount-1;i>0;i--) data->pixels[i]=data->pixels[i-1];
    data->pixels[0]=last;
  }
  return data;
}
StripData* effect_swipe(StripData* data, unsigned direction, uint32_t color, int* position) {
  int pixel=position ? *position : data->motion.pixel;
  pixel=constrain(pixel,0,data->pixelCount-1);
  data->setPixelColor(pixel,color);
  if(!position) advanceMotion(data->motion,data->pixelCount,direction);
  return data;
}
StripData* effect_sweep(StripData* data, unsigned direction, uint32_t color, unsigned length,
                       unsigned count, StripData::Motion* state, bool clear) {
  auto& motion=state ? *state : data->motion;
  motion.pixel=constrain(motion.pixel,0,data->pixelCount-1);
  if(clear) data->clear();
  count=min(count,(unsigned)data->pixelCount);
  int travel=direction==1 ? -1 : (direction==2 ? motion.direction : 1);
  for(unsigned j=0;j<count;j++) {
    int head=(motion.pixel+j*data->pixelCount/count)%data->pixelCount;
    for(unsigned k=0;k<min(length,(unsigned)data->pixelCount);k++) {
      int index=(head-travel*(int)k+data->pixelCount)%data->pixelCount;
      uint32_t c=scaleColor(color,length-k,length), old=data->pixels[index];
      data->coverage[index]=min(255U,unsigned(data->coverage[index])+255*(length-k)/length);
      data->pixels[index]=strip.Color(min(255U,((old>>16)&255)+((c>>16)&255)),
        min(255U,((old>>8)&255)+((c>>8)&255)),min(255U,(old&255)+(c&255)));
    }
  }
  advanceMotion(motion,data->pixelCount,direction);
  return data;
}
