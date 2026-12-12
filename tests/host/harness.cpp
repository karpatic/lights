// Author: Codex app agent | 2026-09-21. Actual firmware sources, host I/O mocks.
#include <fstream>
#include <iostream>
#include <set>
#include <cassert>
#include "main.cpp"
#include "communications.cpp"
#include "lighting_effects.cpp"
#include "lighting_modes.cpp"
int lit(const PixelBuffer*d){int n=0;for(int i=0;i<d->pixelCount;i++)n+=d->pixels[i]!=0;return n;}
uint64_t hash(const PixelBuffer*d){uint64_t h=0;for(int i=0;i<d->pixelCount;i++)h=h*31+d->pixels[i];return h;}
void tick(int n=1){for(int i=0;i<n;i++){mockMillis+=51;handleStrip();}}
void start(){stripData->resize(myData.pixelCount);stripDataOld->resize(myData.pixelCount);cloneData(myData,myOldData);initializeCommandState();tick();}
int main(int argc,char**argv){
 std::string test=argc>1?argv[1]:"";start();
 if(test=="mode"){
  std::ifstream f(".test-output/payloads.jsonl");std::string s;while(std::getline(f,s)){DynamicJsonDocument j(2048);deserializeJson(j,s);if(j["lightMode"]==argv[2]){if(argc>3){j["ledCount"]=atoi(argv[3]);j["pixelCount"]=atoi(argv[3]);}if(argc>4){j["speed"]=atoi(argv[4]);j["intensity"]=atoi(argv[5]);j["count"]=atoi(argv[6]);}s.clear();serializeJson(j,s);assert(!parseAndUpdateData(s,myData));assert(!strcmp(myData.lightMode,argv[2]));break;}}
  std::set<uint64_t> frames;int peak=0;for(int i=0;i<240;i++){tick();frames.insert(hash(stripData));peak=max(peak,lit(stripData));}
  std::cout<<argv[2]<<" count="<<myData.ledCount<<" speed="<<myData.speed<<" intensity="<<myData.intensity<<" peakLit="<<peak<<" uniqueFrames="<<frames.size()<<" finalLit="<<lit(stripData)<<"\n";
 }else if(test=="nullmode"){parseAndUpdateData("{\"lightMode\":null}",myData);
 }else if(test=="ack"){
  BLECharacteristic c,status;pStatusCharacteristic=&status;BLECharacteristicCallbacks*cb=new BleEventCallbacks;deviceConnected=true;myData.updated=false;c.setValue("{broken");cb->onWrite(&c);std::cout<<"malformed reply="<<status.getValue()<<" updated="<<myData.updated<<"\n";
  ESP.heap=100; c.setValue("{\"brightness\":90}");cb->onWrite(&c);std::cout<<"lowheap reply="<<status.getValue()<<" brightness="<<myData.brightness<<"\n";
 }else if(test=="runtime"){
  parseAndUpdateData("{\"pixelPin\":18,\"maxCurrent\":0,\"brightness\":100,\"colorOne\":\"255,255,255\",\"ledCount\":12,\"colorOrder\":\"RGB\"}",myData);tick();std::cout<<"configPin="<<myData.pixelPin<<" actualPin="<<strip.pin<<" maxCurrent="<<myData.maxCurrent<<" brightness="<<int(strip.brightness)<<" pixels="<<strip.numPixels()<<" type="<<strip.type<<" frame="<<std::hex<<strip.getPixelColor(0)<<std::dec<<" preframeShow="<<strip.shows[strip.shows.size()-2]<<"\n";
 }else if(test=="transition"){
  parseAndUpdateData("{\"lightMode\":\"blink\"}",myData);tick(60);std::cout<<"blink before="<<lit(stripData)<<"\n";
  parseAndUpdateData("{\"lightMode\":\"static\",\"colorOne\":\"0,255,0\"}",myData);tick(1);std::cout<<"transition start="<<transitionValue<<" old="<<myOldData.lightMode<<"\n";
  parseAndUpdateData("{\"brightness\":30}",myData);tick();std::cout<<"after update transition="<<transitionValue<<" oldConfig="<<myOldData.lightMode<<" oldFrameLit="<<lit(stripDataOld)<<" showsBlack="<<strip.shows[strip.shows.size()-2]<<"\n";
 }else if(test=="breathupdates"){
  parseAndUpdateData("{\"lightMode\":\"breath\"}",myData);tick(60);std::cout<<"breath start="<<std::hex<<stripData->pixels[0];for(int i=0;i<12;i++){parseAndUpdateData("{\"speed\":60}",myData);tick();}std::cout<<" after12updates="<<stripData->pixels[0]<<std::dec<<"\n";
 }else if(test=="targeted"){
  StripData d(12);struct_message cfg=myData;cfg.speed=100;cfg.intensity=75;cfg.count=2;cfg.updated=false;
  for(int i=0;i<12;i++)d.setPixelColor(i,i+1);
  auto a=effect_shift(&d,0);auto b=effect_shift(&d,2);std::cout<<"shift bounce equals forward="<<(hash(a)==hash(b))<<"\n";
  cfg.intensity=0;mockMillis+=1000;mode_colorloop(&d,&cfg);std::cout<<"colorloop intensity0="<<std::hex<<d.pixels[0];cfg.intensity=1;mockMillis+=1000;mode_colorloop(&d,&cfg);std::cout<<" intensity1="<<d.pixels[0]<<std::dec<<"\n";
  cfg.updated=true;cfg.intensity=75;cfg.count=1;mode_percent(&d,&cfg);auto h=hash(&d);int l=lit(&d);cfg.count=10;mode_percent(&d,&cfg);std::cout<<"percent count1/count10 unchanged="<<(h==hash(&d))<<" lit="<<l<<"/"<<d.pixelCount<<"\n";
  parseAndUpdateData("{\"lightMode\":\"breath\"}",myData);tick(60);std::cout<<"breath existing="<<std::hex<<stripData->pixels[0];parseAndUpdateData("{\"colorOne\":\"0,255,0\"}",myData);tick();std::cout<<" after green="<<stripData->pixels[0]<<std::dec<<"\n";
  parseAndUpdateData("{\"lightMode\":\"notamode\"}",myData);tick(60);std::cout<<"unknown accepted="<<myData.lightMode<<" lit="<<lit(stripData)<<"\n";
 }else if(test=="splitcount"){
  parseAndUpdateData("{\"lightMode\":\"palette\",\"pixelCount\":1,\"speed\":100}",myData);tick(60);std::cout<<"pixelCount="<<myData.pixelCount<<" ledCount="<<myData.ledCount<<" stripLength="<<strip.numPixels()<<" lit="<<lit(stripData)<<"\n";
 }else if(test=="transitionjump"){
  parseAndUpdateData("{\"lightMode\":\"statictri\"}",myData);tick();auto displayed=strip.getPixelColor(0);auto second=strip.getPixelColor(150);
  parseAndUpdateData("{\"brightness\":30}",myData);tick();std::cout<<"transition pixel150 before="<<std::hex<<second<<" after brightness edit="<<strip.getPixelColor(150)<<std::dec<<" transitionValue="<<transitionValue<<"\n";
 }else if(test=="parse"){
  std::ifstream f(".test-output/payloads.jsonl");std::string s;int n=0;while(std::getline(f,s)){myData.updated=false;parseAndUpdateData(s,myData);if(!myData.updated)return 2;n++;}std::cout<<"parsed browser payloads="<<n<<" brightness 0/20/50/100="<<int(convertBrightness(0))<<"/"<<int(convertBrightness(20))<<"/"<<int(convertBrightness(50))<<"/"<<int(convertBrightness(100))<<"\n";
  parseAndUpdateData("{\"brightness\":999,\"speed\":-1,\"intensity\":999,\"ledCount\":0,\"pixelPin\":99,\"count\":999,\"direction\":9}",myData);std::cout<<"clamped="<<myData.brightness<<","<<myData.speed<<","<<myData.intensity<<","<<myData.ledCount<<","<<myData.pixelPin<<","<<myData.count<<","<<myData.direction<<"\n";
  std::cout<<"colors="<<std::hex<<parseColorString("#abcdef")<<","<<parseColorString("300,-2,128")<<","<<parseColorString("0x123456")<<std::dec<<"\n";
 }
 return 0;
}
