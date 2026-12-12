// Author: Codex app agent — 2026-09-22. Real firmware; mocked I/O.
#define main diagnostic_main
#include "harness.cpp"
#undef main
#include <cassert>
int main() {
 start();
 auto original = myData;
 const char* invalid[] = {"null", "[]", "{}", "{broken", "{\"lightMode\":null}",
   "{\"lightMode\":\"unknown\"}", "{\"brightness\":true}", "{\"speed\":1.5}",
   "{\"speed\":\"20\"}", "{\"speed\":101}", "{\"colorOne\":\"12,34,56junk\"}",
   "{\"colorOne\":-1}", "{\"colorOrder\":\"RRR\"}", "{\"pixelPin\":18}",
   "{\"ledCount\":12,\"pixelCount\":13}", "{\"updated\":true}", "{\"speed\":20}garbage", "{\"speed\":20,\"speed\":30}", "{\"lightMode\":\"static\\u0000junk\"}", "{\"brightness\\u0000junk\":20}"};
 for (auto s : invalid) {
   parseAndUpdateData(s, myData);
   if(memcmp(&myData,&original,sizeof(myData))) std::cerr<<"Accepted invalid command: "<<s<<"\n";
   assert(memcmp(&myData, &original, sizeof(myData)) == 0);
 }
 parseAndUpdateData("{\"pixelCount\":1}",myData);
 assert(myData.pixelCount==1 && myData.ledCount==1);
 initializeCommandState();
 BLECharacteristic c,status; pCharacteristic=&c; pStatusCharacteristic=&status; deviceConnected=true;
 BLECharacteristicCallbacks* cb=new BleEventCallbacks;
 auto before=myData;
 c.setValue("{\"id\":7,\"brightness\":42}");cb->onWrite(&c);
 assert(myData.brightness==before.brightness);
 tick(); assert(myData.brightness==42);
 assert(status.getValue()=="A:7");
 c.setValue("{\"id\":8,\"lightMode\":null}");cb->onWrite(&c);
 assert(status.getValue()=="E:8:mode");
 assert(myData.brightness==42);
 StripData d(30); auto cfg=myData; cfg.speed=70;cfg.intensity=70;cfg.count=2;cfg.updated=false;
 int peak=0; std::set<uint64_t> frames;
 for(int i=0;i<240;i++){mockMillis+=51;mode_heartbeat(&d,&cfg);peak=max(peak,lit(&d));frames.insert(hash(&d));}
 assert(peak>0 && frames.size()>2);
 d.clear(); d.entered=true; frames.clear();
 for(int i=0;i<240;i++){mockMillis+=51;mode_sweep_dual(&d,&cfg);d.entered=false;frames.insert(hash(&d));}
 assert(frames.size()>2);
 // Interrupted updates restart from the previous blend and advance by at most 2%.
 parseAndUpdateData("{\"ledCount\":30,\"brightness\":100,\"lightMode\":\"static\",\"colorOne\":16711680}",myData); tick(60);
 parseAndUpdateData("{\"lightMode\":\"statictri\"}",myData);tick(5);
 uint64_t displayed=hash(&displayedFrame); auto shows=strip.shows.size();
 parseAndUpdateData("{\"speed\":40}",myData);tick();
 assert(hash(stripDataOld)==displayed);
 for(int i=0;i<30;i++) for(int shift:{0,8,16}) assert(abs(int((displayedFrame.pixels[i]>>shift)&255)-int((stripDataOld->pixels[i]>>shift)&255))<=6);
 assert(strip.shows.size()==shows+1); // no intermediate black show
 assert(stripData==&activeFrame && stripDataOld==&transitionSource);
 d.clear();cfg.colorOne=0xff0000;cfg.colorTwo=0xff0000;cfg.colorThree=0xff0000;
 d.entered=true;mode_breath(&d,&cfg);d.entered=false;
 auto breath=hash(&d);
 for(int i=0;i<20;i++){cfg.updated=true;mode_breath(&d,&cfg);}
 assert(hash(&d)==breath);
 cfg.colorOne=cfg.colorTwo=cfg.colorThree=0x00ff00;mode_breath(&d,&cfg);
 assert((d.pixels[0]&0xff0000)==0 && (d.pixels[0]&0x00ff00)>0);
 // Elapsed-time transitions progress between edits; interruption starts exactly at the captured frame.
 parseAndUpdateData("{\"lightMode\":\"static\",\"colorOne\":255}",myData);
 for(int i=0;i<100;i++) {myData.updated=true;tick();tick();}
 assert((displayedFrame.pixels[0]&255)>200);
 // 5000mA is a TEST ceiling only, never a claimed board rating.
 for(int count : {1,30,300,1000}) for(int bright : {0,1,20,100}) for(int budget : {0,100,1000,5000,50000}) {
   myData.ledCount=myData.pixelCount=count;myData.brightness=bright;myData.maxCurrent=budget;
   stripData->resize(count);for(int i=0;i<count;i++)stripData->pixels[i]=0xffffff;
   show();
   uint32_t sum=0;
   for(int i=0;i<strip.numPixels();i++) {
     auto color=strip.getPixelColor(i);
     if(i>=count) assert(!color); // shrinking clears the physical tail
     sum+=((color>>16)&255)+((color>>8)&255)+(color&255);
   }
   auto ceiling=min(budget,LIGHTS_CURRENT_CEILING_MA);
   if(ceiling<=500+count || !bright)assert(sum==0);
   else assert(sum*25 <= unsigned(ceiling-500-count)*255);
   if(count==30 && bright==100 && budget==5000)assert(strip.getPixelColor(0)==0xffffff);
 }
 // Bounce returns an inherited pattern after one round trip, unlike forward wrap.
 StripData pattern(4);for(int i=0;i<4;i++)pattern.pixels[i]=i+1;
 auto initial=hash(&pattern);
 for(int i=0;i<6;i++)effect_shift(&pattern,2);
 assert(hash(&pattern)==initial);
 cfg.updated=true;cfg.intensity=0;mode_percent(&pattern,&cfg);assert(lit(&pattern)==0);
 cfg.intensity=100;mode_percent(&pattern,&cfg);assert(lit(&pattern)==4);
 // Bounded FIFO rejects overflow without consuming or corrupting active state.
 initializeCommandState();auto active=myData;
 for(int i=1;i<=8;i++) { c.setValue("{\"id\":"+std::to_string(i)+",\"brightness\":"+std::to_string(i)+"}");cb->onWrite(&c); }
 c.setValue("{\"id\":9,\"brightness\":99}");cb->onWrite(&c);
 assert(status.getValue()=="E:9:busy");assert(myData.brightness==active.brightness);
 for(int i=1;i<=8;i++) { tick();assert(myData.brightness==i);assert(status.getValue()=="A:"+std::to_string(i)); }
 ESP.heap=100;c.setValue("{\"id\":10,\"brightness\":99}");cb->onWrite(&c);ESP.heap=100000;
 assert(status.getValue()=="E:10:mem");tick();assert(myData.brightness==8);
 BLECharacteristicCallbacks* readCb=new BleCapabilitiesCallbacks;readCb->onRead(&c);StaticJsonDocument<1536> response;assert(!deserializeJson(response,c.getValue()));
 assert(response["protocol"]==2 && response["state"]["brightness"]==8);
 for(const char* s:{"{\"colorOne\":\"#123456\"}","{\"colorTwo\":\"0xabcdef\"}","{\"colorThree\":\" 12, 34, 56 \"}","{\"lightMode\":\"sunrise\",\"speed\":120}"}) assert(!parseAndUpdateData(s,myData));
 StripData wipe(3);cfg.speed=100;cfg.direction=2;cfg.colorOne=0xff0000;cfg.colorTwo=0x0000ff;
 wipe.entered=true;
 for(int i=0;i<3;i++){mockMillis+=51;mode_swipe(&wipe,&cfg);wipe.entered=false;}
 for(int i=0;i<3;i++)assert(wipe.pixels[i]==cfg.colorOne);
 for(int i=0;i<3;i++){mockMillis+=51;mode_swipe(&wipe,&cfg);}
 for(int i=0;i<3;i++)assert(wipe.pixels[i]==cfg.colorTwo);
 StripData stack(3);cfg.speed=100;cfg.colorOne=0xff0000;cfg.colorTwo=0x00ff00;stack.entered=true;
 for(int i=0;i<3;i++){mockMillis+=100;mode_tetrix(&stack,&cfg);stack.entered=false;}
 assert(stack.pixels[0]==cfg.colorTwo); // first landed block includes pixel zero
 std::cout << "PASS parser, queue, effects, continuity, bases, bounce, percentage and final-frame current budget\n";
}
