#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Percentage display mode -  effect_range + speed + colorOne
void mode_percent(StripData* data, const struct_message* config) {
  const struct_message* cfg = config ? config : &myData;

  // skip if not updated
  if (!cfg->updated) return;
  
  int fill=data->pixelCount*cfg->intensity/100;
  for(int i=0;i<data->pixelCount;i++) {
    uint32_t color=cfg->colorOne;
    data->setPixelColor(i,i<fill ? color : 0);
  }
}
