// Real BLE callbacks, parser and FIFO. Host-only mock characteristic transport.
#define main diagnostic_main
#include "harness.cpp"
#undef main

int main() {
  start();
  BLECharacteristic command, capability, status;
  BleEventCallbacks writer;
  BleCapabilitiesCallbacks reader;
  pStatusCharacteristic=&status;
  deviceConnected=true;
  auto send=[&](const std::string& wire) {
    command.setValue(wire);
    static_cast<BLECharacteristicCallbacks&>(writer).onWrite(&command);
  };
  StaticJsonDocument<2048> caps;
  auto read=[&]() {
    static_cast<BLECharacteristicCallbacks&>(reader).onRead(&capability);
    auto bytes=capability.getValue();
    assert(bytes.size()<=512 && !deserializeJson(caps,bytes));
    assert(caps["protocol"]==2 && caps["live"]==1);
    assert(caps["transitions"][1]=="crossfade");
    assert(!caps.containsKey("id"));
    return bytes;
  };
  auto initial=read();
  assert(caps["scene"][0]==2 && caps["registry"]==1);

  // Consecutive queued commands must not inherit the live-edit flag. Read
  // snapshots share scratch storage with parsing, but cannot affect queued data.
  send(R"({"id":1,"live":1,"brightness":33,"transition":[1,1500]})");
  assert(read()==initial);
  send(R"({"id":2,"colorOne":"#123456"})");
  struct_message next;
  uint32_t id;
  assert(consumeCommand(next,id) && id==1 && next.live && next.brightness==33);
  assert(consumeCommand(next,id) && id==2 && !next.live && next.brightness==33);
  assert(next.colorOne==0x123456 && next.transition.durationMs==1500);
  for (const char* bad : {
         R"({"id":3,"live":1})", R"({"id":3,"live":2,"brightness":1})",
         R"({"id":3,"live":true,"brightness":1})", R"({"id":3,"live":"1","brightness":1})",
         R"({"id":3,"live":-1,"brightness":1})", R"({"id":3,"live":1,"live":0,"brightness":1})",
         R"({"id":3,"scene":[2,[[[1]]]]})"}) {
    status.setValue("");
    send(bad);
    assert(status.getValue().rfind("E:",0)==0 && !consumeCommand(next,id));
  }
  send(R"({"id":4,"live":0,"speed":10})");
  assert(consumeCommand(next,id) && id==4 && !next.live && next.brightness==33);

  // A failed startup allocation must not advertise scenes, poison accepted
  // settings, or erase the standalone mode on the next partial edit.
  auto slots=std::move(sceneRuntime.slots);
  assert(!sceneOutputReady());
  read();
  assert(!caps.containsKey("scene") && !caps.containsKey("registry"));
  std::string legacy=R"({"id":5,"scene":[1,[[1,0,1193046,80,0,0,0,0]]],"ledCount":30,"brightness":94,"maxCurrent":0,"colorOrder":"GRB","transition":[0,0]})";
  send(legacy);
  assert(status.getValue()=="E:5:mem" && !consumeCommand(next,id));
  send(R"({"id":6,"colorOne":"#abcdef"})");
  tick();
  assert(status.getValue()=="A:6" && myData.brightness==33 && myData.colorOne==0xabcdef && !myData.scene.count);
  sceneRuntime.slots=std::move(slots);
  send(legacy);
  tick();
  assert(status.getValue()=="A:5" && myData.scene.count==1 && !myData.live);

  // Six nodes plus maximum-width command metadata must still fit one GATT
  // value. Also verify the inclusive 512-byte limit and the 513-byte error ID.
  std::string wire=R"({"scene":[2,[)";
  for(unsigned i=1;i<=6;i++) {
    if(i>1) wire+=',';
    wire+="\"0"+std::to_string(i)+"00000ff000000ff000000ff640324b0026400000001\"";
  }
  wire+=R"(]],"ledCount":1000,"brightness":100,"maxCurrent":50000,"colorOrder":"GRB","transition":[1,60000],"live":1,"id":4294967295,"pixelPin":)";
  wire+=std::to_string(LIGHTS_PIXEL_PIN)+"}";
  assert(wire.size()<=512);
  auto size=wire.size();
  wire.resize(512,' ');
  send(wire);
  assert(consumeCommand(next,id) && id==UINT32_MAX && next.live && next.scene.count==6);
  send(wire+" ");
  assert(status.getValue()=="E:4294967295:size" && !consumeCommand(next,id));
  std::cout<<"PASS live edit scope, legacy scene, shared workspace, unavailable scene pool, six-node wire "<<size<<"/512 bytes\n";
}
