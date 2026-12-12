#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Bouncing balls effect - uses effect_fade for trails and manual ball physics
void mode_bouncing_balls(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    float ballPositions[8] = {};
    float ballVelocities[8] = {};
    float launchSpeed = 0;
  };
  auto& state=data->state<State>();
  auto& ballPositions=state.ballPositions;
  auto& ballVelocities=state.ballVelocities;
  const struct_message* cfg = config ? config : &myData;
  constexpr float gravity = 0.05f;

  if (!state.launchSpeed) {
    // v^2 = 2gh. Compensate for subtracting gravity before each position
    // update. A relaunch should cover most of the strip even after many bounces.
    state.launchSpeed = sqrtf(2 * gravity * max(1, data->pixelCount - 1)) + gravity / 2;
    for (int i = 0; i < 8; i++) {
      ballPositions[i] = data->random(0, data->pixelCount);
      ballVelocities[i] = state.launchSpeed * data->random(30, 81) / 100.0f;
    }
  }
  
  uint32_t now = data->now();
  
  // Speed controls animation rate
  uint32_t updateInterval = map(cfg->speed, 0, 100, 250, 50);
  
  if (state.timer.steps(now,updateInterval)) {
    // Apply fade effect for trails
    effect_fade(data, map(cfg->intensity,0,100,50,95)); // 85% fade for ball trails

    // Update and draw balls
    int ballCount = constrain(cfg->count,0,8);
    const uint32_t colors[] = {cfg->colorOne, cfg->colorTwo, cfg->colorThree};
    
    for (int i = 0; i < ballCount; i++) {
      // Apply gravity
      ballVelocities[i] -= gravity;
      ballPositions[i] += ballVelocities[i];
      
      // Bounce off ground
      if (ballPositions[i] <= 0) {
        ballPositions[i] = 0;
        ballVelocities[i] *= -0.8f; // Energy loss on bounce
        if (ballVelocities[i] < state.launchSpeed * 0.55f) {
          ballVelocities[i] = state.launchSpeed * data->random(86, 101) / 100.0f;
        }
      }
      
      // Bounce off ceiling
      if (ballPositions[i] >= data->pixelCount - 1) {
        ballPositions[i] = data->pixelCount - 1;
        ballVelocities[i] *= -0.8f;
      }
      
      data->setPixelColor(int(ballPositions[i]+0.5f), colors[i%3]);
    }
  }
}
