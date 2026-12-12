#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Percent mode tri - effect_range + speed + colorOne, colorTwo, colorThree
void mode_percent_tri(StripData* data, const struct_message* config) {
  const struct_message* cfg = config ? config : &myData;
  // skip if not updated
  if (!cfg->updated) return;
  int fill=data->pixelCount*cfg->intensity/100;
  for(int i=0;i<data->pixelCount;i++) {
    uint32_t color=cfg->colorOne;
    int section=fill ? i*3/fill : 0;
    if(section==1) color=cfg->colorTwo;
    if(section>=2) color=cfg->colorThree;
    data->setPixelColor(i,i<fill ? color : 0);
  }
}
