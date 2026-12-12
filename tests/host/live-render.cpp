// Real parser, queue, mode kernels and output path. Only device I/O is mocked.
#define main diagnostic_main
#include "harness.cpp"
#undef main

int main() {
  static_assert(LIGHTS_CURRENT_CEILING_MA==3000, "Use the classic-board ceiling");
  start();
  assert(frameInterval(1)==25 && frameInterval(500)==25);
  assert(frameInterval(501)==26 && frameInterval(1000)==50);
  oldMillis=mockMillis;
  auto frames=strip.shows.size();
  mockMillis+=24;loop();assert(strip.shows.size()==frames);
  ++mockMillis;loop();assert(strip.shows.size()==frames+1);
  BLECharacteristic command,status;
  BleEventCallbacks callbacks;
  pStatusCharacteristic=&status;
  deviceConnected=true;
  unsigned id=0;
  auto edit=[&](const std::string& fields) {
    std::string number=std::to_string(++id);
    command.setValue("{\"id\":"+number+","+fields+"}");
    static_cast<BLECharacteristicCallbacks&>(callbacks).onWrite(&command);
    tick();
    assert(status.getValue()=="A:"+number);
  };
  auto pixel=[](){return strip.getPixelColor(0);};

  // Clearing stale tail pixels must take one transfer, with no resize allocation.
  assert(strip.sentPixels==300 && strip.numPixels()==1000);
  edit(R"("ledCount":1000,"transition":[0,0])");
  assert(strip.sentPixels==1000 && strip.getPixelColor(999));
  edit(R"("ledCount":30,"colorOrder":"RGB")");
  assert(strip.sentPixels==1000);
  for(int i=30;i<1000;i++) assert(!strip.getPixelColor(i));
  tick();
  assert(strip.sentPixels==30 && strip.numPixels()==1000);
  edit(R"("ledCount":300)");
  assert(strip.sentPixels==300 && strip.getPixelColor(299));

  // A continuous edit must appear in the very frame that is acknowledged.
  edit(R"("lightMode":"static","ledCount":30,"brightness":100,"transition":[1,2500],"live":1)");
  for(int i=0;i<100;i++) {
    edit("\"colorOne\":"+std::to_string(100+i)+",\"live\":1");
    assert(pixel()==unsigned(100+i) && transitionValue==0);
  }
  edit(R"("scene":[1,[[1,0,16711680,100,0,0,0,0]]],"ledCount":30,"brightness":100,"maxCurrent":3000,"colorOrder":"GRB","transition":[1,2500],"live":1)");
  assert(pixel()==0xff0000 && transitionValue==0);

  // A selected preset still fades. An edit during the fade takes effect now.
  edit(R"("lightMode":"static","colorOne":255,"transition":[1,1000])");
  assert(pixel()==0xff0000 && transitionValue==100);
  mockMillis+=500;handleStrip();
  assert(pixel()==0x80007f);
  edit(R"("colorOne":65280,"live":1)");
  assert(pixel()==0x00ff00);
  edit(R"("colorOne":255,"transition":[1,1000])");
  assert(pixel()==0x00ff00 && transitionValue==100);
  mockMillis+=500;handleStrip();
  assert(pixel()==0x00807f);

  // Old clients resend their entire preset. No gap between commands, or
  // only one free tick during a long fade, must not starve the destination.
  for(int gap:{1,2}) {
    edit(R"("colorOne":16711680,"transition":[0,0])");
    const std::string duration=gap==1 ? "2500" : "10000";
    for(int n=0;n<100;n++) {
      edit("\"lightMode\":\"static\",\"colorOne\":"+std::to_string(155+n)+
           ",\"transition\":[1,"+duration+"]");
      tick(gap-1);
    }
    assert((pixel()&255)>200 && (pixel()>>16)<55);
  }

  // At 40 Hz, a 20 Hz stream leaves one free frame after each write.
  edit(R"("brightness":20,"colorOne":16711680,"transition":[0,0])");
  for(int n=0;n<100;n++) {
    assert(!parseAndUpdateData("{\"colorOne\":"+std::to_string(155+n)+",\"transition\":[1,2500]}",myData));
    mockMillis+=25;handleStrip();
    mockMillis+=25;handleStrip();
  }
  assert((pixel()&255)>40 && (pixel()>>16)<10);
  // A logically red source dimmed to black must not flash when brightness
  // or the current budget is restored while switching to blue.
  for(auto off:{"\"brightness\":0","\"maxCurrent\":0"}) {
    edit(R"("colorOne":16711680,"transition":[0,0])");
    edit(std::string(off)+",\"transition\":[1,1000]");
    assert(pixel()==0);
    edit(R"("brightness":20,"maxCurrent":3000,"colorOne":255,"transition":[1,1000])");
    assert(pixel()==0);
    for(int n=0;n<20;n++) { tick();assert((pixel()&0xffff00)==0); }
    assert(pixel()==51);
  }

  // An interrupted fade must use the exact limited output, even if the
  // new configuration has more headroom than the previous one.
  edit(R"("brightness":100,"maxCurrent":750,"colorOne":16777215,"transition":[0,0])");
  auto limited=pixel();
  assert(limited && limited!=0xffffff);
  edit(R"("maxCurrent":3000,"colorOne":255,"transition":[1,1000])");
  assert(pixel()==limited);

  // Test both crossing wrap within a transition and a complete timer cycle
  // after the transition has ended. A completed transition stays complete.
  mockMillis=UINT32_MAX-550;
  edit(R"("colorOne":16711680,"transition":[0,0])");
  edit(R"("colorOne":255,"transition":[1,1000])");
  const uint32_t startTime=mockMillis;
  mockMillis+=500;handleStrip();assert(pixel()==0x80007f);
  mockMillis+=500;handleStrip();assert(pixel()==255);
  mockMillis=startTime+7;handleStrip();assert(pixel()==255);

  // Exercise the full Meteor slider at 20 Hz, crossing wrap in every run.
  // Compare distance with each deadline, including intervals below 50 ms.
  for(int speed=0;speed<=100;speed++) {
    StripData meteor(1000);
    meteor.explicitClock=true;
    meteor.clock=UINT32_MAX-1500;
    auto cfg=myData;cfg.speed=speed;cfg.direction=0;
    for(int frame=0;frame<200;frame++) {
      mode_meteor(&meteor,&cfg);
      const int interval=map(speed,0,100,150,15);
      assert(meteor.motion.pixel==1+frame*50/interval);
      meteor.clock+=50;
    }
    const int before=meteor.motion.pixel;
    meteor.clock+=3600000;
    mode_meteor(&meteor,&cfg);
    assert(meteor.motion.pixel-before<=4);
  }

  // Check the actual submitted RGB values after brightness and limiting.
  // Seed Shift with a patterned source so rotation is observable.
  std::ifstream input(".test-output/payloads.jsonl");
  std::string wire;
  std::set<std::string> checked;
  while(std::getline(input,wire)) {
    assert(!parseAndUpdateData(R"({"lightMode":"statictri","ledCount":300,"brightness":20,"transition":[0,0]})",myData));
    tick();
    assert(!parseAndUpdateData(wire,myData));
    myData.live=true;
    bool nonblack=false,moved=false;
    uint64_t first=0;
    for(int frame=0;frame<240;frame++) {
      tick();
      uint64_t rgb=0;
      uint32_t sum=0;
      for(int i=0;i<myData.ledCount;i++) {
        uint32_t c=strip.getPixelColor(i);
        nonblack|=c!=0;
        rgb=rgb*31+c;
        sum+=((c>>16)&255)+((c>>8)&255)+(c&255);
      }
      assert(sum*25<=uint32_t(3000-500-myData.ledCount)*255);
      if(!frame) first=rgb;
      else moved|=rgb!=first;
    }
    if(!nonblack || moved==isStaticMode(myData.lightMode)) {
      std::cerr<<"Unexpected final output for "<<myData.lightMode<<": lit="<<nonblack<<", motion="<<moved<<"\n";
      return 1;
    }
    checked.insert(myData.lightMode);
  }
  assert(checked.size()==EFFECT_COUNT);
  std::cout<<"PASS live and legacy edits, interruption, blackout, timer wrap, tail clear, 101 Meteor speeds and final RGB for "<<checked.size()<<" effects\n";
}
