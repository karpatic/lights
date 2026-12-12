#include "effect_registry.h"
#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Include all base layer mode files
#include "modes/base/pacifica.cpp"
#include "modes/base/sunrise.cpp"
#include "modes/base/aurora.cpp"
#include "modes/base/static.cpp"
#include "modes/base/static_tri.cpp"
#include "modes/base/perlin_move.cpp"
#include "modes/base/stream.cpp"
#include "modes/base/palette.cpp"
#include "modes/base/plasma.cpp"

// Include all modifier layer mode files
#include "modes/modifier/percent.cpp"
#include "modes/modifier/percent_tri.cpp"
#include "modes/modifier/shift.cpp"
#include "modes/modifier/washing_machine.cpp"
#include "modes/modifier/blink.cpp"
#include "modes/modifier/blink_toggle.cpp"
#include "modes/modifier/blink_random.cpp"
#include "modes/modifier/heartbeat.cpp"
#include "modes/modifier/twinkles.cpp"

// Include overlay layer mode files
#include "modes/overlay/swipe.cpp"
#include "modes/overlay/swipe_random.cpp"
#include "modes/overlay/colorloop.cpp"
#include "modes/overlay/breath.cpp"
#include "modes/overlay/sweep.cpp"
#include "modes/overlay/sweep_dual.cpp"
#include "modes/overlay/theater.cpp"
#include "modes/overlay/fireworks.cpp"
#include "modes/overlay/juggle.cpp"
#include "modes/overlay/bouncing_balls.cpp"
#include "modes/overlay/tetrix.cpp"
#include "modes/overlay/meteor.cpp"
#include "modes/overlay/candle.cpp"
 

// Standalone and compositional instances share these exact kernels. StripData
// owns each instance state/clock; scene transitions use frozen composed frames.
void callModeFunction(const char* effect, StripData* data, const struct_message* config) {
  if (!strcmp(effect,"static")) { mode_static(data, config); }
  else if (!strcmp(effect,"statictri")) { mode_static_tri(data, config); }
  else if (!strcmp(effect,"percent")) { mode_percent(data, config); }
  else if (!strcmp(effect,"percenttri")) { mode_percent_tri(data, config); }
  else if (!strcmp(effect,"shift")) { mode_shift(data, config); }
  else if (!strcmp(effect,"washingmachine")) { mode_washing_machine(data, config); }
  else if (!strcmp(effect,"blink")) { mode_blink(data, config); }
  else if (!strcmp(effect,"blinktoggle")) { mode_blink_toggle(data, config); }
  else if (!strcmp(effect,"blinkrandom")) { mode_blink_random(data, config); }
  else if (!strcmp(effect,"heartbeat")) { mode_heartbeat(data, config); }
  else if (!strcmp(effect,"twinkles")) { mode_twinkles(data, config); }
  else if (!strcmp(effect,"swipe")) { mode_swipe(data, config); }
  else if (!strcmp(effect,"swiperandom")) { mode_swipe_random(data, config); }
  else if (!strcmp(effect,"colorloop")) { mode_colorloop(data, config); }
  else if (!strcmp(effect,"breath")) { mode_breath(data, config); }
  else if (!strcmp(effect,"sweep")) { mode_sweep(data, config); }
  else if (!strcmp(effect,"sweepdual")) { mode_sweep_dual(data, config); }
  else if (!strcmp(effect,"theater")) { mode_theater(data, config); }
  else if (!strcmp(effect,"fireworks")) { mode_fireworks(data, config); }
  else if (!strcmp(effect,"juggle")) { mode_juggle(data, config); }
  else if (!strcmp(effect,"bouncingballs")) { mode_bouncing_balls(data, config); }
  else if (!strcmp(effect,"meteor")) { mode_meteor(data, config); }
  else if (!strcmp(effect,"tetrix")) { mode_tetrix(data, config); }
  else if (!strcmp(effect,"perlinmove")) { mode_perlin_move(data, config); }
  else if (!strcmp(effect,"stream")) { mode_stream(data, config); }
  else if (!strcmp(effect,"palette")) { mode_palette(data, config); }
  else if (!strcmp(effect,"plasma")) { mode_plasma(data, config); }
  else if (!strcmp(effect,"pacifica")) { mode_pacifica(data, config); }
  else if (!strcmp(effect,"sunrise")) { mode_sunrise(data, config); }
  else if (!strcmp(effect,"aurora")) { mode_aurora(data, config); }
  else if (!strcmp(effect,"candle")) { mode_candle(data, config); }
  else {
    Serial.printf("Unknown effect: %s\n", effect);
  }
}

bool isKnownMode(const char* mode) {
  if (!mode) return false;
  for (const auto& definition : EFFECTS) if (!strcmp(mode,definition.name)) return true;
  return false;
}
