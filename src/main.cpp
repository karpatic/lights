// Include Libraries
#include <Arduino.h>
#include "lighting.h"
#include "communications.h"
#include "scene_runtime.h"
#include "transitions.h"

// Available Methods: sine8(), gamma8(), str2order(), ColorHSV(), Color(),
// rainbow(), getPixelColor, setPixelColor, updateLength(), updateType()
#include <Adafruit_NeoPixel.h>

void handleStrip(); // Forward declarations
void blendAndShow();
void show();

struct_message myData = {
    20,           // brightness (of 100)
    "static",      // lightMode
    0xFF0000,     // colorOne (red)
    0x00FF00,     // colorTwo (green)
    0x0000FF,     // colorThree (blue)
    300,          // ledCount
    min(3000, LIGHTS_CURRENT_CEILING_MA), // user-assumed runtime budget (mA)
    NEO_GRB + NEO_KHZ800,  // colorOrder
    LIGHTS_PIXEL_PIN, // fixed board data pin
    300,          // pixelCount
    50,           // speed (default 50)
    75,           // intensity (default 75)
    0,            // direction (default forward)
    2,            // count (default 2)
    true          // render the initial state once on startup
};
struct_message myOldData;
// Adafruit NeoPixel 1.15.5 exposes numBytes to subclasses. ESP32 show()
// transmits just that many bytes. Keep the full RGB allocation for every
// configuration and shorten the transfer only while show() is running.
class LightsOutput : public Adafruit_NeoPixel {
  uint16_t previous=0;
public:
  using Adafruit_NeoPixel::Adafruit_NeoPixel;
  void send(uint16_t count) {
    if(count>numPixels()) return;
    // Flush the old tail exactly once after a shrink, in the same frame.
    for(uint16_t i=count;i<previous;i++) setPixelColor(i,0);
    const uint16_t capacity=numBytes;
    numBytes=3*max(count,previous);
    show();
    numBytes=capacity;
    previous=count;
  }
};
static LightsOutput output(1000, LIGHTS_PIXEL_PIN, myData.colorOrder);
Adafruit_NeoPixel& strip=output;

void setup() {
  Serial.begin(115200);
  Serial.println(F("=== LED Strip Controller Starting ==="));
  Serial.print(F("Initial free heap: "));
  Serial.println(ESP.getFreeHeap());
  strip.begin();

  strip.setBrightness(255); // brightness and current limiting are applied once, to the final RGB frame
  strip.clear();
  strip.show();

  // Initialize strip data arrays
  stripData->resize(myData.pixelCount);
  stripDataOld->resize(myData.pixelCount);
  cloneData(myData, myOldData);

  initializeBLE(); // Initialize BLE using communication module
  delay(2000);
  Serial.println(F("Skipping WiFi/ESP-NOW for now..."));
  Serial.print(F("Final free heap: "));
  Serial.println(ESP.getFreeHeap());
  Serial.println(F("=== Initialization Complete ==="));
}

// Target 40 Hz on short strips. Allow 50 us/pixel on longer strips,
// including 30 us for each RGB pixel at 800 kHz and time for rendering.
static uint32_t frameInterval(unsigned count) {
  return max(25u, (count + 19u) / 20u);
}
uint32_t oldMillis = 0;
void loop() {
  uint32_t currentMillis = millis();
  if (uint32_t(currentMillis - oldMillis) >= frameInterval(myData.ledCount)) {
    oldMillis = currentMillis;
    handleStrip();
  }
}

// For transition blending
static StripData activeFrame(300);
// Retain logical colors for inherited Shift/Breath, and the actual last
// submitted RGB values for a fade across brightness or current changes.
static PixelBuffer transitionSource(300), displayedFrame(300);
static PixelBuffer emittedSource(300), outputFrame(300);
StripData* stripData = &activeFrame;
PixelBuffer* stripDataOld = &transitionSource;
static SceneRuntime sceneRuntime;
bool sceneOutputReady() { return sceneRuntime.ready() && strip.numPixels()==1000; }
static TransitionRuntime transitionRuntime;
static uint32_t lastCommandAt=0;
static bool retargeting=false;
static bool hasDisplayedFrame=false;
int transitionValue = 0; // Global transition state

// Helper: which effects are passive (no animation over time)
static bool isStaticMode(const char* e) {
  return (!strcmp(e,"static") || !strcmp(e,"statictri") || !strcmp(e,"percent") || !strcmp(e,"percenttri"));
}

// Only edits to an existing scene can retarget a running transition.
static bool sameNodes(const SceneConfig& a,const SceneConfig& b) {
  if(a.count!=b.count) return false;
  for(unsigned i=0;i<a.count;i++) {
    const auto& x=a.layers[i];
    const auto& y=b.layers[i];
    if(x.id!=y.id || x.role!=y.role || x.effect!=y.effect || x.parent!=y.parent || x.seed!=y.seed)
      return false;
  }
  return true;
}

void handleStrip() {
  uint32_t appliedId=0;
  struct_message next;
  bool consumed=consumeCommand(next,appliedId);
  if (consumed) myData=next;
  const uint32_t now=millis();
  bool changed=myData.updated;
  if (changed) {
    bool entry=strcmp(myOldData.lightMode,myData.lightMode)!=0 || bool(myOldData.scene.count)!=bool(myData.scene.count);
    bool resized=stripData->pixelCount!=myData.ledCount;
    TransitionConfig transition=myData.transition;
    // End an active fade on blackout, even if power is restored next tick.
    const bool off=!myData.brightness || myData.maxCurrent<=500+myData.ledCount;
    if(!hasDisplayedFrame || myData.live || off) transition.type=0;
    // Legacy clients resend the entire preset on each input event. One
    // free 25 ms frame of a 2500 ms fade advances only 1% and may round
    // to zero on dim strips. Keep the clock for that burst. Later switches
    // still capture the displayed blend, including same-mode selections.
    const bool retarget=!entry && !resized && transition.type==1 &&
      transitionRuntime.active() && transition.durationMs==transitionRuntime.duration &&
      sameNodes(myData.scene,myOldData.scene) && uint32_t(now-lastCommandAt)<150 &&
      (transitionRuntime.progress()<2 || retargeting);
    retargeting=retarget;
    lastCommandAt=now;
    if(!retarget) {
      stripDataOld->resize(myData.ledCount);
      stripDataOld->copyFrom(displayedFrame);
      emittedSource.resize(myData.ledCount);
      for(int i=0;i<myData.ledCount;i++)
        emittedSource.pixels[i]=i<displayedFrame.pixelCount ? strip.getPixelColor(i) : 0;
      transitionRuntime.begin(transition,now);
    }
    stripData->resize(myData.ledCount);
    stripData->entered=entry || resized;
    stripData->baseChanged=entry || resized || myData.colorOne!=myOldData.colorOne ||
      myData.colorTwo!=myOldData.colorTwo || myData.colorThree!=myOldData.colorThree;
    if (entry || resized) {
      stripData->motion=StripData::Motion{};
      stripData->stateReady=false;
      if (!strcmp(myData.lightMode,"shift") || !strcmp(myData.lightMode,"breath")) stripData->copyFrom(*stripDataOld);
      else stripData->clear();
    }
    // All supported color orders are RGB (3 bytes), so updateType reuses storage.
    if (myOldData.colorOrder!=myData.colorOrder) strip.updateType(myData.colorOrder);

    sceneRuntime.sync(myData.scene,myData.ledCount,entry,now);
  }
  const char* mode=myData.lightMode;
  if(myData.scene.count) renderScene(sceneRuntime,myData.scene,*stripData,now);
  else if (!isStaticMode(mode) || changed) callModeFunction(mode,stripData,&myData);
  stripData->entered=false;
  stripData->baseChanged=false;
  transitionRuntime.advance(now);
  transitionValue=100-transitionRuntime.progress();
  if (transitionValue>0) { blendAndShow(); }
  else show();
  hasDisplayedFrame=true;
  myData.updated=false;
  myOldData=myData; // last rendered configuration, never last received command
  if (consumed) {
    if (strip.numPixels()!=1000 || (myData.scene.count && !sceneRuntime.ready())) reportRenderError(appliedId,"output_memory");
    else reportApplied(appliedId);
  }
}

// Model allowance, not a measured rating: 25mA/channel, 1mA/declared pixel idle,
// 500mA controller reserve. Floor every channel after brightness and blending.
// Black cannot disconnect power; actual idle/controller load can exceed this model.
static void submitFrame() {
  uint32_t channelSum=0;
  for(int i=0;i<myData.ledCount;i++) {
    uint32_t c=outputFrame.pixels[i];
    channelSum+=((c>>16)&255)+((c>>8)&255)+(c&255);
  }
  const uint32_t budget=min(myData.maxCurrent,LIGHTS_CURRENT_CEILING_MA);
  const uint32_t reserve=500+myData.ledCount;
  const uint32_t demand=channelSum*25;
  const uint32_t available=budget>reserve ? (budget-reserve)*255 : 0;
  for(int i=0;i<myData.ledCount;i++) {
    uint32_t c=outputFrame.pixels[i];
    if(!available || !myData.brightness) c=0;
    else if(demand>available) {
      // Products fit uint32_t: available is used only when < 19,125,000.
      c=strip.Color(uint64_t((c>>16)&255)*available/demand,
        uint64_t((c>>8)&255)*available/demand,uint64_t(c&255)*available/demand);
    }
    strip.setPixelColor(i,c);
  }
  output.send(myData.ledCount);
}
void show() {
  displayedFrame.resize(myData.ledCount);
  displayedFrame.copyFrom(*stripData);
  outputFrame.resize(myData.ledCount);
  for(int i=0;i<myData.ledCount;i++)
    outputFrame.pixels[i]=scaleColor(displayedFrame.pixels[i],myData.brightness);
  submitFrame();
}
void blendAndShow() {
  displayedFrame.resize(myData.ledCount);
  outputFrame.resize(myData.ledCount);
  for(int i=0;i<myData.ledCount;i++) {
    const uint32_t next=stripData->pixels[i];
    displayedFrame.pixels[i]=transitionRuntime.mix(transitionSource.pixels[i],next);
    outputFrame.pixels[i]=transitionRuntime.mix(emittedSource.pixels[i],scaleColor(next,myData.brightness));
  }
  submitFrame();
}
