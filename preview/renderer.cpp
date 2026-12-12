// The single-threaded WebAssembly instance owns a simulated board.
#define LIGHTS_SINGLE_THREAD_PREVIEW
#include "main.cpp"
#include "communications.cpp"
#include "lighting_effects.cpp"
#include "lighting_modes.cpp"

namespace {
char command[COMMAND_MAX_BYTES + 1];
uint32_t pixels[1000];
}

extern "C" uint32_t lights_interval() { return frameInterval(myData.ledCount); }

extern "C" char* lights_input() { return command; }

extern "C" uint32_t* lights_output() { return pixels; }

extern "C" int lights_frame(uint32_t now, unsigned size) {
  mockMillis = now + 10000;
  static bool initialized = false;
  if (!initialized) {
    cloneData(myData, myOldData);
    initializeCommandState();
    handleStrip();
    initialized = true;
  }
  if (size) {
    if (size > COMMAND_MAX_BYTES) return -1;
    struct_message next = myData;
    if (parseAndUpdateData(std::string(command, size), next)) return -2;
    myData = next;
  }
  handleStrip();
  for (int i=0; i<myData.ledCount; ++i) pixels[i]=strip.getPixelColor(i);
  strip.shows.clear();
  return myData.ledCount;
}
