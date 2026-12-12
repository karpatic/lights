// Author: Codex app agent — 2026-09-22. Independent-review trigger regressions.
#define main diagnostic_main
#include "harness.cpp"
#undef main
#include <cassert>
int main(int argc, char** argv) {
 start();
 std::string test=argc>1 ? argv[1] : "";
 {
   initializeBLE();deviceConnected=true;
   auto* command=mockCharacteristics.at("beb5483e-36e1-4688-b7f5-ea07361b2623");
   auto* read=mockCharacteristics.count("beb5483e-36e1-4688-b7f5-ea07361b2624") ?
     mockCharacteristics.at("beb5483e-36e1-4688-b7f5-ea07361b2624") : command;
   if(read!=command) {
     assert(read->properties==BLECharacteristic::PROPERTY_READ && read->permissions==ESP_GATT_PERM_READ);
     auto* status=mockCharacteristics.at("beb5483e-36e1-4688-b7f5-ea07361b2625");
     assert(status->properties==BLECharacteristic::PROPERTY_NOTIFY && status->permissions==0);
     command->cb->onRead(command);assert(command->getValue()=="{\"protocol\":2}");
     command->setValue("{\"brightness\":43}");command->cb->onWrite(command);
     struct_message legacy;uint32_t id;assert(consumeCommand(legacy,id) && id==0 && legacy.brightness==43);
   }
   if(test=="prepared" || test=="published") {
     std::ifstream payloads(test=="published" ? ".test-output/payloads-published.jsonl" : ".test-output/payloads-wire.jsonl");std::string payload;unsigned total=0;
     while(std::getline(payloads,payload)) {
       // Actual browser bytes through pinned BLEValue accumulation and real callback/render.
       assert(payload.size()<=512); // ATT attribute limit, below parser's 768-byte guard
       for(size_t chunk : {size_t(1),size_t(18),size_t(244)}) {
         read->cb->onRead(read);const auto snapshot=read->getValue();
         read->transport.setReadOffset(22);
         for(size_t offset=0;offset<payload.size();offset+=chunk) {
           command->transport.addPart(payload.substr(offset,chunk));
           reportApplied(99);
           assert(read->getValue()==snapshot && read->transport.getReadOffset()==22);
         }
         command->transport.commit();assert(command->getValue()==payload);
         command->cb->onWrite(command);tick();
         StaticJsonDocument<1536> expected;assert(!deserializeJson(expected,payload));
         uint32_t expectedId=expected["id"] | 0U;
         assert(pStatusCharacteristic->getValue()=="A:"+std::to_string(expectedId));
         assert(!strcmp(myData.lightMode,expected["lightMode"]));
         assert(myData.ledCount==expected["ledCount"]);
         assert(read->getValue()==snapshot && read->transport.getReadOffset()==22);
         command->transport.addPart("{broken");command->transport.cancel();
         command->transport.addPart(payload);command->transport.commit();
         assert(command->getValue()==payload); // cancel cannot poison the next write
         total++;
       }
     }
     assert(total==93);
     command->setValue(std::string(769,' '));command->cb->onWrite(command);
     assert(pStatusCharacteristic->getValue()=="E:0:size");
   } else if(test=="write-race") {
     command->setValue("{\"id\":2,\"brightness\":42}");
     reportApplied(1); // render task runs after BLE stores write, before onWrite
     command->cb->onWrite(command);
     struct_message next;uint32_t id;
     assert(consumeCommand(next,id) && id==2 && next.brightness==42);
   } else {
     read->cb->onRead(read);const auto snapshot=read->getValue();
     assert(snapshot.size()>22);
     std::string fragments=snapshot.substr(0,22);
     for(size_t offset=22;offset<snapshot.size();offset+=22) {
       myData.brightness=(offset%100);reportApplied(1);
       if(test=="fragments-write") {
         command->setValue("{\"id\":2,\"brightness\":42}");command->cb->onWrite(command);
         command->setValue("{broken");command->cb->onWrite(command);
       }
       // Assert the invariant before reproducing the pinned library's unchecked copy.
       assert(read->getValue()==snapshot);
       fragments+=read->getValue().substr(offset,22);
     }
     assert(fragments==snapshot);
     read->cb->onRead(read);assert(read->getValue()!=snapshot);
   }
 }
 std::cout<<"PASS review "<<test<<"\n";
}
