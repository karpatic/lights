#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// - SPECIAL - Shift mode - Inherits colors. continuously shifts existing pixel colors and directions
void mode_washing_machine(StripData* data, const struct_message* config) {
  struct State {
    bool      patternInitialized = false;
    int lastIntensity=-1;
    int       cachedSegments     = 0;
    int       cachedPixels       = 0;
    uint32_t  lastColorOne       = 0;
    uint32_t  lastColorTwo       = 0;
    EffectTimer timer;
    uint32_t dwellStart     = 0;
    bool      dwelling           = false;
    int       stepsThisDir       = 0;
    int       targetSteps        = 0;
    uint32_t  dwellDuration      = 0;
    bool      reversedPhase      = false;
  };
  auto& state=data->state<State>();
  auto& patternInitialized=state.patternInitialized;
  auto& cachedSegments=state.cachedSegments;
  auto& cachedPixels=state.cachedPixels;
  auto& lastColorOne=state.lastColorOne;
  auto& lastColorTwo=state.lastColorTwo;
  auto& dwellStart=state.dwellStart;
  auto& dwelling=state.dwelling;
  auto& stepsThisDir=state.stepsThisDir;
  auto& targetSteps=state.targetSteps;
  auto& dwellDuration=state.dwellDuration;
  auto& reversedPhase=state.reversedPhase;
  const struct_message* cfg = config ? config : &myData;

  // --- Pattern state ---

  // --- Motion / agitation state ---

  // Trigger a pattern rebuild when config reports update or relevant inputs changed
  int desiredSegments = (cfg->count > 0) ? cfg->count :
                        map(constrain(cfg->intensity, 0, 100), 1, 100, 4, 14);
  if (desiredSegments < 2) desiredSegments = 2;

  bool needRebuild =
      !patternInitialized ||
      data->baseChanged ||
      desiredSegments != cachedSegments ||
      data->pixelCount != cachedPixels ||
      cfg->colorOne != lastColorOne ||
      cfg->colorTwo != lastColorTwo;

  if (needRebuild) {
    cachedSegments  = desiredSegments;
    cachedPixels    = data->pixelCount;
    lastColorOne    = cfg->colorOne;
    lastColorTwo    = cfg->colorTwo;

    // Build alternating band pattern directly into live strip
    for (int i = 0; i < data->pixelCount; i++) {
      int seg = (long)i * cachedSegments / max(1, data->pixelCount);
      data->setPixelColor(i, (seg & 1) ? cfg->colorTwo : cfg->colorOne);
    }

    // The new band pattern starts unshifted, as does its parent transform.
    data->motion.shiftSteps=0;
    stepsThisDir  = 0;
    targetSteps   = 0;
    dwelling      = false;
    reversedPhase = false;
    state.timer.reset(data->now());
    patternInitialized = true;
  }

  if (!patternInitialized) return;
  if(state.lastIntensity!=cfg->intensity) {
    state.lastIntensity=cfg->intensity;
    targetSteps=stepsThisDir=0;dwelling=false;
  }

  uint32_t now = data->now();

  // Shift interval: speed 1 -> 1000ms, speed 100 -> 50ms
  uint32_t shiftInterval = map(constrain(cfg->speed, 1, 100), 1, 100, 1000, 50);

  // If we are dwelling, wait it out (keeps pattern static)
  if (dwelling) {
    if (now - dwellStart >= dwellDuration) {
      dwelling = false;
      // Flip direction phase for next run
      reversedPhase = !reversedPhase;
      stepsThisDir = 0;
      targetSteps = 0; // force new run spec
    } else {
      return; // stay paused
    }
  }

  // If starting a new run direction, decide how long to run and dwell timing
  if (targetSteps == 0) {
    int intensity = constrain(cfg->intensity, 0, 100);

    // Longer runs at low intensity, shorter at high intensity (more agitation)
    // (Rewritten to avoid std::max template type mismatch)
    int calmRun = data->pixelCount * 2;      // very calm
    int agitatedBase = data->pixelCount / 4; // very agitated target
    if (agitatedBase < 8) agitatedBase = 8;

    int mapped = map(intensity, 1, 100, calmRun, agitatedBase);
    int maxRun = (mapped < 4) ? 4 : mapped;

    int minRun = max(2, maxRun / 4);
    if (minRun > maxRun) minRun = maxRun;

    targetSteps = data->random(minRun, maxRun + 1);

    // Occasional extended "spin cycle" when intensity high
    if (intensity > 85 && data->random(0, 1000) < 25) {
      targetSteps = data->pixelCount * 3;
    }

    // Dwell duration (pause after the run) inversely related to intensity
    dwellDuration = map(intensity, 1, 100, 900, 120);
  }

  // Time to execute a shift step?
  if (state.timer.steps(now,shiftInterval)) {

    // Determine actual direction parameter for effect_shift:
    // Base config->direction (0/1). If reversedPhase, invert.
    uint8_t effectiveDirection = reversedPhase ? (cfg->direction == 1 ? 0 : 1) : (cfg->direction == 1 ? 1 : 0);

    // Perform one rotational step (kept per requirement to call effect_shift)
    effect_shift(data, effectiveDirection);

    stepsThisDir++;
    if (stepsThisDir >= targetSteps) {
      dwelling = true;
      dwellStart = now;
    }
  }
}