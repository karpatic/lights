#ifndef COMMUNICATIONS_H
#define COMMUNICATIONS_H

#include <atomic>
#include <mutex>
#include "scene.h"
#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <ArduinoJson.h>
#include <BLE2902.h>
#include <BLEDevice.h>
#include <BLEServer.h>
#include <string>

#ifndef LIGHTS_PIXEL_PIN
#define LIGHTS_PIXEL_PIN 15
#endif

#ifndef LIGHTS_CURRENT_CEILING_MA
#define LIGHTS_CURRENT_CEILING_MA 0
#endif

// Define the message structure
typedef struct struct_message {
  int brightness;
  char lightMode[32];
  uint32_t colorOne;
  uint32_t colorTwo;
  uint32_t colorThree;
  int ledCount;
  int maxCurrent;
  uint16_t colorOrder;
  int pixelPin;
  int pixelCount;
  int speed;        // Animation speed (0-100)
  int intensity;    // Effect intensity (0-100)
  int direction;    // Direction: 0=forward, 1=reverse, 2=bounce
  int count;        // Count parameter for effects
  bool updated;
  SceneConfig scene; // count zero selects the legacy single-effect dispatcher
  TransitionConfig transition;
  bool live; // This command is a live edit. Never inherited by the next command.
} struct_message;

// Forward declarations
class Adafruit_NeoPixel;

// External data reference
extern struct_message myData;
extern struct_message myOldData;
extern std::atomic<bool> deviceConnected;

// External references to strip
extern Adafruit_NeoPixel& strip;
bool sceneOutputReady();

// External function references 
extern uint8_t convertBrightness(int valu);

// Data management functions
void cloneData(const struct_message& source, struct_message& destination);

// BLE functions
void initializeBLE();
const char* parseAndUpdateData(const std::string &jsonString, struct_message &data, uint32_t* commandId = nullptr);
void initializeCommandState();
bool consumeCommand(struct_message& data, uint32_t& id);
void reportApplied(uint32_t id);
void reportRenderError(uint32_t id, const char* error);
static_assert(LIGHTS_CURRENT_CEILING_MA>=0 && LIGHTS_CURRENT_CEILING_MA<=50000,"Invalid installation ceiling");
bool isKnownMode(const char* mode);

// ESP-NOW functions
void initializeESPNow();
void gotBroadcast(const uint8_t *mac, const uint8_t *incomingData, int len);
void sentBroadcast(const uint8_t *macAddr, esp_now_send_status_t status);
void broadcast(struct struct_message message);
void formatMacAddress(const uint8_t *macAddr, char *buffer, int maxLength);

// Utility functions
bool checkMemory();

#endif
