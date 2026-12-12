#pragma once
#include "Arduino.h"
#include <map>
#ifdef LIGHTS_TEST_BLE_VALUE
#include "BLEValue.h"
#endif
using esp_gatt_perm_t=unsigned;
constexpr unsigned ESP_GATT_PERM_READ=1,ESP_GATT_PERM_WRITE=2;
class BLEUUID {public:BLEUUID(uint16_t){}};
class BLE2902 {public:void setNotifications(bool){}};
class BLEServer;
class BLECharacteristic;
class BLEServerCallbacks {public:virtual void onConnect(BLEServer*){}virtual void onDisconnect(BLEServer*){}};
class BLECharacteristicCallbacks {public:virtual void onWrite(BLECharacteristic*){}virtual void onRead(BLECharacteristic*){}};
class BLECharacteristic {public:enum{PROPERTY_READ=1,PROPERTY_WRITE=2,PROPERTY_NOTIFY=4};int properties=0;esp_gatt_perm_t permissions=ESP_GATT_PERM_READ|ESP_GATT_PERM_WRITE;void setAccessPermissions(esp_gatt_perm_t p){permissions=p;}
#ifdef LIGHTS_TEST_BLE_VALUE
BLEValue transport;
std::string getValue(){return transport.getValue();}
void setValue(std::string s){transport.setValue(s);}
#else
std::string value;
std::string getValue(){return value;}
void setValue(std::string s){value=s;}
#endif
BLECharacteristicCallbacks* cb=nullptr;BLE2902 desc;int notifications=0;void notify(){notifications++;}void* getDescriptorByUUID(BLEUUID){return &desc;}void addDescriptor(BLE2902*){}void setCallbacks(BLECharacteristicCallbacks*c){cb=c;}};
inline std::map<std::string,BLECharacteristic*> mockCharacteristics;
class BLEService{public:BLECharacteristic*createCharacteristic(const char* uuid,int properties){auto* c=new BLECharacteristic;c->properties=properties;mockCharacteristics[uuid]=c;return c;}void start(){}};
class BLEAdvertising{public:void start(){}};
class BLEServer{public:void startAdvertising(){}void setCallbacks(BLEServerCallbacks*){}BLEService*createService(const char*){return new BLEService;}BLEAdvertising*getAdvertising(){static BLEAdvertising a;return &a;}};
class BLEDevice{public:static void init(const char*){}static BLEServer*createServer(){return new BLEServer;}};
