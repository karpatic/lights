#include "lighting.h"
#include "communications.h"
#include <Arduino.h>

// Tetrix effect - uses effect_static for blocks and custom stacking logic
void mode_tetrix(StripData* data, const struct_message* config) {
  struct State {
    EffectTimer timer;
    int blockPosition = 0;
    uint32_t blockColor = 0;
    bool blockActive = false;
    bool stackPixels[1000] = {};
    int stackHeight = 0;
  };
  auto& state=data->state<State>();
  auto& blockPosition=state.blockPosition;
  auto& blockColor=state.blockColor;
  auto& blockActive=state.blockActive;
  auto& stackPixels=state.stackPixels;
  auto& stackHeight=state.stackHeight;
  const struct_message* cfg = config ? config : &myData;

  // Initialize stack if needed
  if (data->entered) {
    for (int i = 0; i < data->pixelCount; i++) {
      stackPixels[i] = false;
    }
    stackHeight = 0;
  }
  
  uint32_t now = data->now();
  
  // Speed controls fall rate
  uint32_t fallInterval = map(cfg->speed, 0, 100, 300, 30);
  
  for(unsigned step=state.timer.steps(now,fallInterval,2);step>0;--step) {
    if (!blockActive) {
      // Spawn new block
      blockPosition = data->pixelCount - 1;
      blockColor = cfg->colorOne;
      blockActive = true;
    } else {
      // Move block down
      blockPosition--;
      
      // Check if block hits stack or bottom
      if (blockPosition <= stackHeight || blockPosition < 0) {
        // Block lands
        int landPos = stackHeight;
        if (landPos < data->pixelCount && !stackPixels[landPos]) {
          stackPixels[landPos] = true;
          stackHeight = max(stackHeight, landPos + 1);
        }
        blockActive = false;
        
        // Check for game over (stack reaches top)
        if (stackHeight >= data->pixelCount) {
          // Reset stack
          for (int i = 0; i < data->pixelCount; i++) {
            stackPixels[i] = false;
          }
          stackHeight = 0;
        }
      }
    }
    
    // Clear strip first
    data->clear();
    
    // Draw stack using effect_static for each stack pixel
    uint32_t stackColor = cfg->colorTwo;
    for (int i = 0; i < stackHeight; i++) {
      if (stackPixels[i]) {
        data->setPixelColor(i, stackColor);
      }
    }
    
    // Draw falling block
    if (blockActive && blockPosition >= 0 && blockPosition < data->pixelCount) {
      data->setPixelColor(blockPosition, blockColor);
    }
  }
}