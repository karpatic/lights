// Author: Codex app agent — 2026-09-22. Deterministic control influence checks.
#define main diagnostic_main
#include "harness.cpp"
#undef main
#include <cassert>
uint64_t sequence(const char* mode, struct_message cfg, const struct_message* edit=nullptr) {
  srand(1);mockMillis=10000;
  StripData data(30);
  // Shift and Breath intentionally inherit a source frame.
  if(!strcmp(mode,"shift")) for(int i=0;i<30;i++) data.pixels[i]=(i+1)*0x050301;
  data.entered=true;data.baseChanged=true;cfg.updated=true;
  uint64_t result=0;
  for(int i=0;i<240;i++) {
    if(i==120 && edit) {
      data.baseChanged=cfg.colorOne!=edit->colorOne || cfg.colorTwo!=edit->colorTwo || cfg.colorThree!=edit->colorThree;
      cfg=*edit;cfg.updated=true;
    }
    mockMillis+=!strcmp(mode,"sunrise") ? 1000 : 51;callModeFunction(mode,&data,&cfg);
    result=result*31+hash(&data);
    data.entered=false;data.baseChanged=false;cfg.updated=false;
  }
  return result;
}
int main(int argc,char** argv) {
  if(argc!=3)return 2;
  std::ifstream f(".test-output/payloads.jsonl");std::string line;
  struct_message cfg=myData;
  while(std::getline(f,line)) {
    StaticJsonDocument<1536> doc;deserializeJson(doc,line);
    if(doc["lightMode"]==argv[1]) {assert(!parseAndUpdateData(line,cfg));break;}
  }
  cfg.ledCount=cfg.pixelCount=30;
  std::string field=argv[2];
  auto other=cfg;
  if(field=="colorOne") {cfg.colorOne=0xff0000;other.colorOne=0x00ff00;}
  else if(field=="colorTwo") {cfg.colorTwo=0xff0000;other.colorTwo=0x00ff00;}
  else if(field=="colorThree") {cfg.colorThree=0xff0000;other.colorThree=0x00ff00;}
  else if(field=="speed") {cfg.speed=0;other.speed=100;}
  else if(field=="intensity") {cfg.intensity=0;other.intensity=100;}
  else if(field=="count") {cfg.count=0;other.count=8;}
  else if(field=="direction") {cfg.direction=0;other.direction=1;}
  else return 2;
  uint64_t a=sequence(argv[1],cfg),b=sequence(argv[1],other);
  if(a==b || sequence(argv[1],cfg,&cfg)==sequence(argv[1],cfg,&other)) { std::cerr<<argv[1]<<" ignores "<<field<<"\n";return 1; }
}
