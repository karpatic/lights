#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Sunrise Mode
// speed meaning (minutes / behavior):
//   0  -> static full sunrise
//   1-60 -> sunrise over 'speed' minutes (dark -> bright)
//   61-120 -> sunset over (speed-60) minutes (bright -> dark)  (if >60 given)
// intensity -> sun width / glow size (1-100)
// colorOne optional sun core color (default warm)
// colorTwo optional sky high color
// direction: 0 normal, 1 reverse strip direction (sun position mirrored)
void mode_sunrise(StripData* data, const struct_message* config) {
  struct State { uint32_t lastTime=0; float progress=0; bool initialized=false; };
  auto& state=data->state<State>();
  const auto* cfg=config ? config : &myData;
  uint32_t now=data->now();
  bool staticMode=cfg->speed==0;
  bool sunset=cfg->speed>60;
  if(!state.initialized) { state.progress=sunset ? 1.0f:0.0f; state.lastTime=now; state.initialized=true; }
  uint32_t dt=now-state.lastTime;state.lastTime=now;
  if(staticMode) state.progress=1.0f;
  else {
    int minutes=sunset ? cfg->speed-60 : cfg->speed;
    float delta=(float)dt/(minutes*60000.0f);
    state.progress=constrain(state.progress+(sunset ? -delta:delta),0.0f,1.0f);
  }
  float progress=state.progress;
  int pc=data->pixelCount;

  // Colors
  uint32_t sunCore = (cfg->colorOne != 0) ? cfg->colorOne : 0xFF7A20;      // warm orange
  uint32_t sunEdge = 0xFFD090;
  uint32_t skyLow  = 0x000020; // pre-dawn
  uint32_t skyHigh = (cfg->colorTwo != 0) ? cfg->colorTwo : 0x87CEEB;      // light blue

  // Sun width control
  int sunWidth = map((int)cfg->intensity, 1, 100, max(2, pc / 40), max(4, pc / 3));
  float sunCenter; // position in [0, pc-1]
  // Animate sun from just below start edge to ~60% of strip
  float startPos = -sunWidth * 0.6f;
  float endPos   = (float)pc * 0.60f;
  sunCenter = startPos + progress * (endPos - startPos);

  // Optionally reverse direction
  bool reverse = (cfg->direction == 1);

  auto blend = [&](uint32_t a, uint32_t b, float t) {
    if (t < 0) t = 0;
    if (t > 1) t = 1;
    uint8_t ar = (a >> 16) & 0xFF, ag = (a >> 8) & 0xFF, ab = a & 0xFF;
    uint8_t br = (b >> 16) & 0xFF, bg = (b >> 8) & 0xFF, bb = b & 0xFF;
    uint8_t r = ar + (int16_t)((br - ar) * t);
    uint8_t g = ag + (int16_t)((bg - ag) * t);
    uint8_t b2 = ab + (int16_t)((bb - ab) * t);
    return strip.Color(r, g, b2);
  };

  // Sky gradient factor (top vs bottom)
  for (int i = 0; i < pc; i++) {
    int idx = reverse ? (pc - 1 - i) : i;
    float y = (float)i / (float)max(1, pc - 1);

    // Base sky gradient: transition accelerates with sunrise progress
    float skyBlend = powf(y, 1.4f) * (0.3f + 0.7f * progress);
    uint32_t skyColor = blend(skyLow, skyHigh, skyBlend);

    // Sun glow
    // Compose in scene coordinates, then mirror once at the output index.
    float dist = ((float)i - sunCenter) / (float)sunWidth;
    // Gaussian-ish falloff
    float glow = expf(-dist * dist * 3.0f);
    // Modulate glow by progress (sun appears gradually)
    glow *= progress;

    // Compose sun core and edge
    uint32_t sunColor = blend(sunEdge, sunCore, powf(glow, 0.35f));

    // Mix sky and sun (screen-like blend approximation)
    uint8_t sr = (sunColor >> 16) & 0xFF;
    uint8_t sg = (sunColor >> 8) & 0xFF;
    uint8_t sb = sunColor & 0xFF;

    uint8_t kr = (skyColor >> 16) & 0xFF;
    uint8_t kg = (skyColor >> 8) & 0xFF;
    uint8_t kb = skyColor & 0xFF;

    float sunAlpha = constrain(glow, 0.0f, 1.0f);
    // Soft blend
    uint8_t r = (uint8_t)constrain(kr + (sr - kr) * sunAlpha, 0.0f, 255.0f);
    uint8_t g = (uint8_t)constrain(kg + (sg - kg) * sunAlpha, 0.0f, 255.0f);
    uint8_t b = (uint8_t)constrain(kb + (sb - kb) * sunAlpha, 0.0f, 255.0f);

    // Slight horizon brightening near bottom as progress advances
    float horizonBoost = (1.0f - y);
    float boost = 0.15f * progress * expf(-y * 6.0f) * (1.0f + 0.5f * horizonBoost);
    r = (uint8_t)constrain(r + r * boost, 0.0f, 255.0f);
    g = (uint8_t)constrain(g + g * boost * 0.8f, 0.0f, 255.0f);
    b = (uint8_t)constrain(b + b * boost * 0.4f, 0.0f, 255.0f);

    data->setPixelColor(idx, strip.Color(r, g, b));
  }

}
