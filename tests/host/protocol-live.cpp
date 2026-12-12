// Real BLE callbacks, parser and FIFO. Host-only mock characteristic transport.
#define LIGHTS_HOST_TEST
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
  assert(caps["scene"][0]==2 && caps["registry"]==1 && caps["edits"]==1);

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
  assert(!caps.containsKey("scene") && !caps.containsKey("registry") && !caps.containsKey("edits"));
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
    // IDs 250–255. Sunrise alone permits speeds up to 120.
    wire+=std::string("\"f")+char('a'+i-1)+(i==1?"007":"000")+"00ff000000ff000000ff640324b0026400000001\"";
  }
  wire+=R"(]],"ledCount":1000,"brightness":100,"maxCurrent":50000,"colorOrder":"GRB","transition":[1,60000],"live":1,"id":4294967295,"pixelPin":)";
  wire+=std::to_string(LIGHTS_PIXEL_PIN)+"}";
  assert(wire.size()<=512);
  auto size=wire.size();
  const auto definition=wire;
  wire.resize(512,' ');
  send(wire);
  assert(consumeCommand(next,id) && id==UINT32_MAX && next.live && next.scene.count==6);
  send(wire+" ");
  assert(status.getValue()=="E:4294967295:size" && !consumeCommand(next,id));

  // Include all six color triples and the largest definition ID in one edit.
  std::string edits=R"({"id":4294967294,"live":1,"brightness":100,"edits":[4294967295)";
  for(int i=255;i>=250;i--) edits+=",["+std::to_string(i)+",100,100,"+(i==250?"120":"100")+",100,16777215,16777215,16777215]";
  edits+="]}";
  send(edits);
  const auto arena=commandArenaUsed;
  assert(edits.size()<=512 && arena<=2048);
  tick();
  assert(status.getValue()=="A:4294967294" && myData.scene.definitionId==UINT32_MAX);
  for(auto& c:myData.scene.layers) assert(c.color==0xffffff && c.colorTwo==0xffffff && c.colorThree==0xffffff &&
    c.speed==(c.id==250 ? 120:100) && c.opacity==100 && c.gain==100 && c.intensity==100);

  // Edits inherit the last full definition, even across intervening writes.
  send(R"({"id":8,"brightness":10})");
  send(R"({"edits":[4294967295,[255,4,5,6,7,1,2,3],[251,8,9,10,11]],"live":1,"id":9,"brightness":17})");
  tick();
  assert(myData.brightness==10 && !myData.live && myData.scene.layers[5].color==0xffffff);
  tick();
  const auto& c=myData.scene.layers[5];
  assert(status.getValue()=="A:9" && myData.brightness==17 && myData.live && myData.scene.definitionId==UINT32_MAX);
  assert(c.id==255 && c.opacity==4 && c.gain==5 && c.speed==6 && c.intensity==7);
  assert(c.color==1 && c.colorTwo==2 && c.colorThree==3 && c.seed==1);
  assert(myData.scene.layers[1].opacity==8 && myData.scene.layers[1].color==0xffffff);
  assert(myData.ledCount==1000 && myData.maxCurrent==50000 && myData.transition.durationMs==60000);

  auto reject=[&](const std::string& text) {
    auto old=accepted;
    status.setValue("");
    send(text);
    assert(status.getValue().rfind("E:",0)==0 && !consumeCommand(next,id));
    assert(!memcmp(&old,&accepted,sizeof(old)));
  };
  const std::string body=R"("edits":[4294967295,[255,1,2,3,4]])";
  for(const char* prefix:{"",R"("id":10,)",R"("live":1,)",R"("id":0,"live":1,)",R"("id":4294967295,"live":1,)",
      R"("id":10,"live":0,)",R"("id":10,"live":1,"ledCount":2,)",R"("id":10,"live":1,"maxCurrent":0,)",
      R"("id":10,"live":1,"lightMode":"static",)",R"("id":10,"live":1,"brightness":101,)"})
    reject(std::string("{")+prefix+body+"}");
  for(const char* bad:{"null","[]","[9,[255,1,2,3,4]]","[4294967295]","[4294967295,[255,1,2,3,4],[255,1,2,3,4]]",
      "[4294967295,[255,1,2,3,4],[1,1,2,3,4]]","[4294967295,[511,1,2,3,4]]","[4294967295,[255,1,2,3]]",
      "[4294967295,[255,1,2,3,4,5]]","[4294967295,[255,1,2,3,4,5,6]]","[4294967295,[255,1,2,3,4,5,6,16777216]]",
      "[4294967295,[255,101,2,3,4]]","[4294967295,[255,1,101,3,4]]","[4294967295,[255,1,2,101,4]]",
      "[4294967295,[255,1,2,3,101]]","[4294967295,[255,-1,2,3,4]]","[4294967295,[255,1,true,3,4]]"})
    reject(std::string(R"({"id":10,"live":1,"brightness":0,"edits":)")+bad+"}");

  // A newer full definition supersedes even identical layer IDs. Anonymous
  // definitions, schema 1 and switches to a flat mode leave no edit target.
  const auto stale=R"({"id":11,"live":1,)" + body + "}";
  auto at=definition.find(R"("id":4294967295,)");
  auto length=std::string(R"("id":4294967295,)").size();
  send(std::string(definition).replace(at,length,R"("id":10,)")); tick();
  assert(myData.scene.definitionId==10);
  reject(stale);
  for(const auto& replacement:{std::string(definition).erase(at,length),legacy,std::string(R"({"lightMode":"static"})")}) {
    send(definition); tick();
    assert(myData.scene.definitionId==UINT32_MAX);
    send(replacement); tick();
    assert(!myData.scene.definitionId);
    reject(stale);
  }
  std::cout<<"PASS live edit scope, legacy scene, shared workspace, unavailable scene pool, six-node wire "<<size
           <<"/512 bytes, edits "<<edits.size()<<"/512 bytes, arena "<<arena<<"/2048 bytes\n";
}
