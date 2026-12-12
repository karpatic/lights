#include "communications.h"
#include <Adafruit_NeoPixel.h>
#include <mutex>
#include <cerrno>
#include <cctype>

// BLE globals
BLEServer *pServer = NULL;
BLECharacteristic *pCharacteristic = NULL;
static BLECharacteristic *pStatusCharacteristic = nullptr;
std::atomic<bool> deviceConnected{false};

#define SERVICE_UUID "4fafc201-1fb5-459e-8fcc-c5c9c3319123"
#define CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b2623"
#define CAPABILITIES_UUID "beb5483e-36e1-4688-b7f5-ea07361b2624"
#define STATUS_UUID "beb5483e-36e1-4688-b7f5-ea07361b2625"
#define ESPNAME "Music Strip"

constexpr int MIN_LED_COUNT = 1;
constexpr int MAX_LED_COUNT = 1000;
constexpr uint16_t DEFAULT_COLOR_ORDER = NEO_GRB + NEO_KHZ800;

// Convert 0-100 scale to 0-255 PWM scale
uint8_t convertBrightness(int valu) {
  if (valu <= 0) return 0;  // Off
  if (valu >= 100) return 255;  // Max
  return (uint8_t)(valu * 2.55);  // Linear scale: 1=2.55, 50=127.5, 100=255
}

// Clone struct data
void cloneData(const struct_message& source, struct_message& destination) {
  memcpy(&destination, &source, sizeof(struct_message));
}

bool checkMemory() {
  size_t freeHeap = ESP.getFreeHeap();
  if (freeHeap < 15000) {
    Serial.print(F("WARNING: Low memory: "));
    Serial.println(freeHeap);
    return false;
  }
  return true;
}

void formatMacAddress(const uint8_t *macAddr, char *buffer, int maxLength) {
  snprintf(buffer, maxLength, "%02x:%02x:%02x:%02x:%02x:%02x", macAddr[0],
           macAddr[1], macAddr[2], macAddr[3], macAddr[4], macAddr[5]);
}

void gotBroadcast(const uint8_t *mac, const uint8_t *incomingData, int len) {
  // Binary ESP-NOW commands are disabled until they share JSON validation.
  (void)mac; (void)incomingData; (void)len;
}

void sentBroadcast(const uint8_t *macAddr, esp_now_send_status_t status) {
  Serial.print(F("gotBroadcast: "));
  char macStr[18];
  Serial.print(F("Packet Sent to: "));
  formatMacAddress(macAddr, macStr, 18);
}

void broadcast(struct struct_message message) {
  Serial.print(F("Broadcast: "));
  uint8_t broadcastAddress[] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};
  esp_now_peer_info_t peerInfo = {};
  memcpy(&peerInfo.peer_addr, broadcastAddress, 6);
  if (!esp_now_is_peer_exist(broadcastAddress)) {
    esp_now_add_peer(&peerInfo);
  }

  esp_err_t result = esp_now_send(broadcastAddress, (uint8_t *)&myData, sizeof(myData));

  if (result == ESP_OK) {
    Serial.println(F("Broadcast message success"));
  } else {
    Serial.println(F("Unknown error"));
  }
}

class BleConnectionCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer *pServer) {
    deviceConnected = true;
    BLE2902 *desc = (BLE2902 *)pStatusCharacteristic->getDescriptorByUUID(
        BLEUUID((uint16_t)0x2902));
    if (desc) {
      desc->setNotifications(true);
    }
    Serial.println("Device connected");
  };

  void onDisconnect(BLEServer *pServer) {
    deviceConnected = false;
    pServer->startAdvertising();
    Serial.println("Device disconnected");
  }
};

void debugParsedData(const struct_message &data) {
  Serial.println(F("=== Parsed JSON Data ==="));
  Serial.printf("brightness: %d | lightMode: %s\n", data.brightness, data.lightMode);
  Serial.printf("colors: one=0x%06X, two=0x%06X, three=0x%06X\n", data.colorOne, data.colorTwo, data.colorThree);
  Serial.printf("speed: %d | intensity: %d | direction: %d | count: %d\n", data.speed, data.intensity, data.direction, data.count);
  Serial.printf("hardware: maxCurrent=%d | colorOrder: 0x%04X\n", data.maxCurrent, data.colorOrder);
  Serial.printf("pins: pixelPin=%d | ledCount=%d | pixelCount=%d\n", data.pixelPin, data.ledCount, data.pixelCount);
  checkMemory();
  Serial.println(F("========================"));
}

uint16_t parseColorOrder(const char* orderStr) {
  if (!orderStr) {
    return DEFAULT_COLOR_ORDER;
  }

  String normalized = String(orderStr);
  normalized.trim();
  normalized.toUpperCase();
  if (normalized.startsWith("NEO_")) {
    normalized.remove(0, 4);
  }

  if (normalized.length() != 3) {
    return DEFAULT_COLOR_ORDER;
  }

  uint16_t order = strip.str2order(normalized.c_str());
  return order + NEO_KHZ800;
}

uint32_t parseColorString(const char* colorStr) {
  if (!colorStr) {
    return 0;
  }

  if (colorStr[0] == '#') {
    return strtoul(colorStr + 1, nullptr, 16) & 0xFFFFFF;
  }

  int r, g, b;
  if (sscanf(colorStr, "%d,%d,%d", &r, &g, &b) == 3) {
    r = constrain(r, 0, 255);
    g = constrain(g, 0, 255);
    b = constrain(b, 0, 255);
    return (uint32_t)r << 16 | (uint32_t)g << 8 | (uint32_t)b;
  }

  char *endPtr = nullptr;
  uint32_t parsed = strtoul(colorStr, &endPtr, 0);
  if (endPtr && endPtr != colorStr) {
    return parsed & 0xFFFFFF;
  }

  return 0;
}

uint32_t parseColorValue(JsonVariantConst value, uint32_t fallback) {
  if (value.is<const char*>()) {
    return parseColorString(value.as<const char*>());
  }

  if (value.is<uint32_t>() || value.is<int>()) {
    return value.as<uint32_t>() & 0xFFFFFF;
  }

  return fallback;
}

namespace {
// BLE callbacks run on the S3's small BTC task. Keep the shared JSON arena and
// tentative configuration off its stack. All users hold commandMutex, and no
// JsonVariant or string pointer from this workspace survives the lock.
#if defined(LIGHTS_SINGLE_THREAD_PREVIEW)
struct ProtocolMutex { void lock() {} void unlock() {} };
#else
using ProtocolMutex = std::mutex;
#endif
ProtocolMutex commandMutex;
StaticJsonDocument<2048> protocolDocument;
struct_message candidate;

struct CommandReader {
  const std::string& source; size_t position=0;
  explicit CommandReader(const std::string& text):source(text) {}
  int read() { return position<source.size() ? (unsigned char)source[position++] : -1; }
  size_t readBytes(char* buffer,size_t length) {
    size_t count=0;while(count<length && position<source.size()) buffer[count++]=source[position++];return count;
  }
};

// Absolute controls for an existing scene. Only the scratch candidate changes
// until every tuple and the rest of the command have passed validation.
const char* editLayers(JsonArrayConst edits, SceneConfig& scene) {
  if(!scene.definitionId || edits.size()<2 || edits.size()>1u+scene.count ||
     !edits[0].is<uint32_t>() || edits[0].as<uint32_t>()!=scene.definitionId) return "scene";
  unsigned touched=0;
  for(unsigned i=1;i<edits.size();i++) {
    auto row=edits[i].as<JsonArrayConst>();
    if(row.size()!=5 && row.size()!=8) return "layer";
    for(JsonVariantConst n:row) if(!n.is<uint32_t>()) return "type";
    const auto id=row[0].as<uint32_t>();
    unsigned slot=0;
    while(slot<scene.count && scene.layers[slot].id!=id) ++slot;
    if(slot==scene.count || (touched & (1u<<slot))) return "layer";
    touched|=1u<<slot;
    auto& c=scene.layers[slot];
    const uint32_t bounds[]={255,100,100,EFFECTS[c.effect].maxSpeed,100,0xffffff,0xffffff,0xffffff};
    for(unsigned k=1;k<row.size();k++) if(row[k].as<uint32_t>()>bounds[k]) return "range";
    c.opacity=row[1]; c.gain=row[2]; c.speed=row[3]; c.intensity=row[4];
    if(row.size()==8) { c.color=row[5]; c.colorTwo=row[6]; c.colorThree=row[7]; }
  }
  return nullptr;
}
}
#ifdef LIGHTS_HOST_TEST
static size_t commandArenaUsed=0;
#endif
// A failed validation can only change the scratch candidate, never the FIFO,
// the accepted snapshot or the caller's current configuration.
static const char* parseCommandLocked(const std::string &jsonString, const struct_message &data, uint32_t* commandId) {
  if (commandId) *commandId = 0;
  if (jsonString.empty() || jsonString.size() > 768 || jsonString.find('\0') != std::string::npos) return "size";
  auto& doc=protocolDocument;
  CommandReader reader(jsonString);
  // The deepest supported input is a schema-1 scene's array of layer tuples.
  if (deserializeJson(doc, reader, DeserializationOption::NestingLimit(4)) || !doc.is<JsonObject>()) return "json";
#ifdef LIGHTS_HOST_TEST
  commandArenaUsed=doc.memoryUsage();
#endif
  while(reader.position<jsonString.size()) if(!isspace(static_cast<unsigned char>(jsonString[reader.position++]))) return "json";
  // Duplicate fields are ambiguous commands. Colons outside strings count members;
  // nested objects are not part of the command schema and are rejected as well.
  bool quoted=false,escaped=false;size_t members=0;
  for(size_t pos=0;pos<jsonString.size();pos++) {
    char c=jsonString[pos];
    if(escaped) {escaped=false;continue;}
    if(quoted && c=='\\') {
      if(jsonString.compare(pos,6,"\\u0000")==0) return "type";
      escaped=true;continue;
    }
    if(c=='"') quoted=!quoted;
    else if(!quoted && c==':') members++;
  }
  if(members!=doc.as<JsonObjectConst>().size()) return "fields";
  JsonObjectConst obj = doc.as<JsonObjectConst>();
  if (obj.size() == 0) return "empty";
  if (obj.containsKey("id")) {
    if (!obj["id"].is<uint32_t>() || obj["id"].as<uint32_t>() == 0) return "id";
    if (commandId) *commandId = obj["id"];
  }
  if(jsonString.size()>COMMAND_MAX_BYTES) return "size";
  if (!checkMemory()) return "low_memory";
  if(obj.containsKey("edits")) {
    if(!obj.containsKey("id") || obj["id"].as<uint32_t>()==data.scene.definitionId) return "id";
    if(!obj.containsKey("live") || obj["live"]!=1) return "live";
    // Only id, live, edits and optional master brightness can travel together.
    if(obj.size()!=3u+obj.containsKey("brightness")) return "field";
  }
  auto& next=candidate;
  next=data;
  next.live=false;
  unsigned fields = 0;
  for (JsonPairConst field : obj) {
    const char* key = field.key().c_str();
    JsonVariantConst value = field.value();
    if(field.key().size()!=strlen(key)) return "field";
    if(value.is<const char*>() && value.as<JsonString>().size()!=strlen(value.as<const char*>())) return "type";
    if (!strcmp(key, "id")) continue;
    if (!strcmp(key, "live")) {
      if (!value.is<unsigned>()) return "type";
      if (value.as<unsigned>()>1) return "range";
      next.live=value.as<unsigned>()==1;
      continue;
    }
    fields++;
    if (!strcmp(key, "transition")) {
      if (!value.is<JsonArrayConst>()) return "type";
      JsonArrayConst a=value.as<JsonArrayConst>();
      if(a.size()!=2 || !a[0].is<unsigned>() || !a[1].is<unsigned>()) return "type";
      if(a[0].as<unsigned>()>1 || a[1].as<unsigned>()>60000) return "range";
      next.transition.type=a[0]; next.transition.durationMs=a[1];
    } else if (!strcmp(key, "edits")) {
      if(const char* error=editLayers(value.as<JsonArrayConst>(),next.scene)) return error;
    } else if (!strcmp(key, "scene")) {
      if (!value.is<JsonArrayConst>()) return "type";
      JsonArrayConst a=value.as<JsonArrayConst>();
      if(a.size()!=2 || !a[0].is<unsigned>() || (a[0]!=1 && a[0]!=2) || !a[1].is<JsonArrayConst>()) return "scene";
      JsonArrayConst layers=a[1].as<JsonArrayConst>();
      if(layers.size()<1 || layers.size()>SCENE_MAX_LAYERS || (a[0]==1 && layers.size()>3)) return "layer";
      auto& scene=next.scene;
      scene.count=0;
      scene.definitionId=a[0]==2 ? obj["id"].as<uint32_t>() : 0;
      for(JsonVariantConst v:layers) {
        LayerConfig c;
        if(a[0]==1) {
          if(!v.is<JsonArrayConst>() || v.as<JsonArrayConst>().size()!=8) return "layer";
          JsonArrayConst l=v.as<JsonArrayConst>();
          for(JsonVariantConst n:l) if(!n.is<uint32_t>()) return "type";
          const unsigned bounds[]={255,1,0xffffff,100,1,100,100,2};
          for(unsigned i=0;i<8;i++) if(l[i].as<uint32_t>()>bounds[i]) return "range";
          if(l[1].as<unsigned>()!=(scene.count==0 ? 0u:1u)) return "mode";
          if(scene.count==0 && (l[4]!=0 || l[5]!=0 || l[6]!=0 || l[7]!=0)) return "layer";
          c.id=l[0];c.role=scene.count ? 1:0;
          for(unsigned e=0;e<EFFECT_COUNT;e++) if(!strcmp(EFFECTS[e].name,scene.count ? "meteor":"static")) c.effect=e;
          c.color=l[2];c.opacity=l[3];c.blend=l[4];c.speed=l[5];c.intensity=l[6];c.direction=l[7];c.seed=c.id;
        } else {
          // Fixed-width hexadecimal node, all fields mandatory. No implicit truncation.
          if(!v.is<const char*>() || v.as<JsonString>().size()!=45) return "layer";
          const char* text=v.as<const char*>();
          for(unsigned k=0;k<45;k++) if(!((text[k]>='0' && text[k]<='9') || (text[k]>='a' && text[k]<='f'))) return "type";
          unsigned offset=0;
          auto read=[&](unsigned width) { uint32_t n=0;while(width--) {char ch=text[offset++];n=n*16+(ch<='9' ? ch-'0':ch-'a'+10);}return n; };
          c.id=read(2);c.role=read(1);c.effect=read(2);c.parent=read(2);
          c.color=read(6);c.colorTwo=read(6);c.colorThree=read(6);
          c.opacity=read(2);c.blend=read(1);c.speed=read(2);c.intensity=read(2);c.direction=read(1);c.count=read(2);c.gain=read(2);c.seed=read(8);
          if(c.effect>=EFFECT_COUNT || c.role>2 || !(EFFECTS[c.effect].roles & (1u<<c.role))) return "mode";
          if(c.opacity>100 || c.blend>1 || c.intensity>100 || c.direction>2 || c.count>100 || c.gain>100 || c.speed>EFFECTS[c.effect].maxSpeed) return "range";
          if(c.role==2 && (c.blend || !c.parent)) return "layer";
          if(c.role!=2 && c.parent) return "layer";
        }
        if(!c.id) return "layer";
        for(unsigned i=0;i<scene.count;i++) if(scene.layers[i].id==c.id) return "layer";
        scene.layers[scene.count++]=c;
      }
      if(scene.layers[0].role!=0) return "layer";
      for(unsigned i=0;i<scene.count;i++) if(scene.layers[i].role==2) {
        bool found=false;
        for(unsigned j=0;j<scene.count;j++) if(scene.layers[j].id==scene.layers[i].parent && scene.layers[j].role!=2) found=true;
        if(!found) return "layer";
      }
    } else if (!strcmp(key, "lightMode")) {
      if (!value.is<const char*>() || !isKnownMode(value.as<const char*>())) return "mode";
      next.scene.count=0;
      next.scene.definitionId=0;
      strlcpy(next.lightMode, value.as<const char*>(), sizeof(next.lightMode));
    } else if (!strcmp(key, "colorOrder")) {
      if (!value.is<const char*>()) return "color_order";
      String order(value.as<const char*>()); order.trim(); order.toUpperCase();
      if (order.startsWith("NEO_")) order.remove(0, 4);
      if (order != "RGB" && order != "RBG" && order != "GRB" && order != "GBR" && order != "BRG" && order != "BGR") return "color_order";
      next.colorOrder = parseColorOrder(order.c_str());
    } else if (!strcmp(key,"colorOne") || !strcmp(key,"colorTwo") || !strcmp(key,"colorThree")) {
      uint32_t color;
      if (value.is<uint32_t>() && value.as<uint32_t>() <= 0xffffff) color = value.as<uint32_t>();
      else if (value.is<const char*>()) {
        const char* text = value.as<const char*>();
        if (strchr(text, ',')) {
          // Decimal triplets only; reject overflow, trailing input and partial numbers.
          const char* cursor = text;
          color = 0;
          for (int i=0;i<3;i++) {
            while (isspace(static_cast<unsigned char>(*cursor))) cursor++;
            if (!isdigit(static_cast<unsigned char>(*cursor))) return "color";
            char* end; errno=0; unsigned long n=strtoul(cursor,&end,10);
            if (errno || n>255) return "color";
            cursor=end; while (isspace(static_cast<unsigned char>(*cursor))) cursor++;
            if (i<2) { if (*cursor++ != ',') return "color"; }
            else if (*cursor) return "color";
            color=(color<<8)|n;
          }
        } else {
          const char* digits=text;
          if (*digits=='#') digits++;
          else if (digits[0]=='0' && (digits[1]=='x'||digits[1]=='X')) digits+=2;
          else return "color";
          if (strlen(digits)!=6) return "color";
          for (const char* c=digits;*c;c++) if (!isxdigit(static_cast<unsigned char>(*c))) return "color";
          color=strtoul(digits,nullptr,16);
        }
      } else return "color";
      if (!strcmp(key,"colorOne")) next.colorOne=color;
      else if (!strcmp(key,"colorTwo")) next.colorTwo=color;
      else next.colorThree=color;
    } else {
      if (!value.is<int>()) return "type";
      int n=value.as<int>(); int* dest=nullptr; int lo=0, hi=100;
      if (!strcmp(key,"brightness")) dest=&next.brightness;
      else if (!strcmp(key,"speed")) { dest=&next.speed; hi=120; }
      else if (!strcmp(key,"intensity")) dest=&next.intensity;
      else if (!strcmp(key,"count")) dest=&next.count;
      else if (!strcmp(key,"direction")) { dest=&next.direction; hi=2; }
      else if (!strcmp(key,"maxCurrent")) { dest=&next.maxCurrent; hi=50000; }
      else if (!strcmp(key,"pixelPin")) { dest=&next.pixelPin; lo=hi=LIGHTS_PIXEL_PIN; }
      else if (!strcmp(key,"ledCount")) { dest=&next.ledCount; lo=1; hi=1000; }
      else if (!strcmp(key,"pixelCount")) { dest=&next.pixelCount; lo=1; hi=1000; }
      else return "field";
      if (n<lo || n>hi) return "range";
      *dest=n;
    }
  }
  if (!fields) return "empty";
  if(obj.containsKey("lightMode") && !obj.containsKey("transition")) next.transition=TransitionConfig{};
  if(obj.containsKey("scene")) {
    // Full definitions only: no ambiguous inherited hardware or mixed flat effect fields.
    const char* required[]={"ledCount","brightness","maxCurrent","colorOrder","transition"};
    for(const char* k:required) if(!obj.containsKey(k)) return "scene";
    for(JsonPairConst f:obj) {
      const char* k=f.key().c_str();
      if(strcmp(k,"scene") && strcmp(k,"id") && strcmp(k,"live") && strcmp(k,"pixelPin") && strcmp(k,"ledCount") && strcmp(k,"brightness") && strcmp(k,"maxCurrent") && strcmp(k,"colorOrder") && strcmp(k,"transition")) return "field";
    }
  }

  if (next.speed>100 && strcmp(next.lightMode,"sunrise")) return "speed";
  if (obj.containsKey("ledCount") && obj.containsKey("pixelCount") && next.ledCount!=next.pixelCount) return "length_conflict";
  if (obj.containsKey("pixelCount")) next.ledCount=next.pixelCount;
  next.pixelCount=next.ledCount;
  if (next.scene.count && !sceneOutputReady()) return "output_memory";
  next.updated=true;
  return nullptr;
}

const char* parseAndUpdateData(const std::string &jsonString, struct_message &data, uint32_t* commandId) {
  std::lock_guard<ProtocolMutex> lock(commandMutex);
  const char* error=parseCommandLocked(jsonString,data,commandId);
  if (!error) data=candidate;
  return error;
}

namespace {
struct Command { struct_message data; uint32_t id; };
Command commands[8];
unsigned head=0, queued=0;
struct_message accepted, appliedSnapshot;
ProtocolMutex statusMutex;
}
void initializeCommandState() {
  std::lock_guard<ProtocolMutex> lock(commandMutex);
  accepted=appliedSnapshot=myData; head=queued=0;
}
bool consumeCommand(struct_message& data, uint32_t& id) {
  std::lock_guard<ProtocolMutex> lock(commandMutex);
  if (!queued) return false;
  data=commands[head].data; id=commands[head].id;
  head=(head+1)%8; queued--;
  return true;
}
static void reportStatus(uint32_t id, const char* error) {
  // Arduino ESP32 2.0.17 notify() reads its shared value. Keep it off the
  // command/read paths and serialize render-task and BLE-task status senders.
  std::lock_guard<ProtocolMutex> lock(statusMutex);
  auto* characteristic = pStatusCharacteristic;
  if (!characteristic) return;
  // Fits the default ATT notification payload (20 bytes), even with a uint32 ID.
  char status[21];
  const char* code=error;
  if(error && (!strcmp(error,"low_memory") || !strcmp(error,"output_memory"))) code="mem";
  if(error && !strcmp(error,"length_conflict")) code="len";
  if(error && !strcmp(error,"color_order")) code="order";
  if(error) snprintf(status,sizeof(status),"E:%lu:%.5s",(unsigned long)id,code);
  else snprintf(status,sizeof(status),"A:%lu",(unsigned long)id);
  characteristic->setValue(status);
  if (deviceConnected) characteristic->notify();
}
void reportApplied(uint32_t id) {
  { std::lock_guard<ProtocolMutex> lock(commandMutex); appliedSnapshot=myData; }
  reportStatus(id,nullptr);
}
void reportRenderError(uint32_t id,const char* error) { reportStatus(id,error); }

class BleEventCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic *characteristic) {
    uint32_t id=0;
    const char* error;
    {
      std::lock_guard<ProtocolMutex> lock(commandMutex);
      error=parseCommandLocked(characteristic->getValue(),accepted,&id);
      if (!error && queued==8) error="busy";
      if (!error) {
        auto& slot=commands[(head+queued)%8];
        slot.data=candidate; slot.id=id; queued++;
        accepted=candidate;
      }
    }
    if (error) reportStatus(id,error);
    // Success is reported only after the rendering task submits the frame.
  }
  void onRead(BLECharacteristic *characteristic) {
    // A short modern marker never starts a fragmented read on the writable
    // value. Prepared writes reset this characteristic's library read offset.
    characteristic->setValue("{\"protocol\":2}");
  }
};

class BleCapabilitiesCallbacks : public BLECharacteristicCallbacks {
  static std::string capabilities() {
    std::lock_guard<ProtocolMutex> lock(commandMutex);
    const auto& snapshot=appliedSnapshot;
    auto& doc=protocolDocument;
    doc.clear();
    doc["protocol"]=2;doc["statusUuid"]=STATUS_UUID;doc["pixelPin"]=LIGHTS_PIXEL_PIN;doc["maxPixels"]=1000;
    doc["currentCeiling"]=LIGHTS_CURRENT_CEILING_MA;
    doc["live"]=1;
    // Versioned compact capability tuple: schema, total node bound, wire bytes.
    // Registry revision identifies generated IDs, roles and parameter contracts.
    if (sceneOutputReady()) {
      JsonArray scene=doc.createNestedArray("scene");scene.add(2);scene.add(SCENE_MAX_LAYERS);scene.add(COMMAND_MAX_BYTES);
      doc["registry"]=1; // stable generated effect IDs / roles, documented schema 2
      doc["edits"]=1;
    }
    JsonArray transitions=doc.createNestedArray("transitions");transitions.add("instant");transitions.add("crossfade");

    JsonObject state=doc.createNestedObject("state");
    state["lightMode"]=snapshot.scene.count ? "scene" : snapshot.lightMode;state["brightness"]=snapshot.brightness;
    state["ledCount"]=snapshot.ledCount;state["pixelCount"]=snapshot.ledCount;
    const char* orders[]={"RGB","RBG","GRB","GBR","BRG","BGR"};
    for(const char* order:orders) if(parseColorOrder(order)==snapshot.colorOrder) state["colorOrder"]=order;
    state["maxCurrent"]=snapshot.maxCurrent;
    state["colorOne"]=snapshot.colorOne;state["colorTwo"]=snapshot.colorTwo;state["colorThree"]=snapshot.colorThree;
    state["speed"]=snapshot.speed;state["intensity"]=snapshot.intensity;
    state["count"]=snapshot.count;state["direction"]=snapshot.direction;
    std::string response;
    response.reserve(COMMAND_MAX_BYTES);
    serializeJson(doc,response);
    return response;
  }
  void onRead(BLECharacteristic *characteristic) {
    // Only the first read fragment takes a snapshot. Continuations use the
    // characteristic's own bytes, independently of the shared JSON arena.
    characteristic->setValue(capabilities());
  }
};

void initializeBLE() {
  initializeCommandState();
  Serial.println(F("Initializing BLE..."));
  delay(1000);
  
  BLEDevice::init(ESPNAME);
  delay(500);
  
  pServer = BLEDevice::createServer();
  if (pServer) {
    pServer->setCallbacks(new BleConnectionCallbacks());
    delay(200);

    BLEService *pService = pServer->createService(SERVICE_UUID);
    if (pService) {
      delay(200);
      pCharacteristic = pService->createCharacteristic(
          CHARACTERISTIC_UUID, BLECharacteristic::PROPERTY_READ |
                                    BLECharacteristic::PROPERTY_WRITE |
                                    BLECharacteristic::PROPERTY_NOTIFY);
      auto* capabilities = pService->createCharacteristic(
          CAPABILITIES_UUID, BLECharacteristic::PROPERTY_READ);
      pStatusCharacteristic = pService->createCharacteristic(
          STATUS_UUID, BLECharacteristic::PROPERTY_NOTIFY);
      if (pCharacteristic && capabilities && pStatusCharacteristic) {
        // Properties advertise usage; permissions also reject direct ATT writes/reads.
        capabilities->setAccessPermissions(ESP_GATT_PERM_READ);
        pStatusCharacteristic->setAccessPermissions(static_cast<esp_gatt_perm_t>(0));
        capabilities->setCallbacks(new BleCapabilitiesCallbacks());
        pStatusCharacteristic->addDescriptor(new BLE2902());
        pCharacteristic->addDescriptor(new BLE2902());
        pCharacteristic->setCallbacks(new BleEventCallbacks());
        pCharacteristic->setValue("{\"protocol\":2}");
        delay(200);
        
        pService->start();
        delay(200);
        pServer->getAdvertising()->start();
        Serial.println(F("BLE initialized successfully"));
      }
    }
  }
}

void initializeESPNow() {
  // ESP-NOW initialization code would go here
  Serial.println(F("ESP-NOW initialization skipped for stability"));
}
