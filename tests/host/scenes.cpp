// Actual browser wire -> pinned BLE value -> parser -> FIFO -> renderer.
#include <cstdlib>
#include <new>
static size_t allocations=0;
void* operator new(size_t n){++allocations;if(void* p=std::malloc(n))return p;throw std::bad_alloc();}
void* operator new(size_t n,const std::nothrow_t&) noexcept { try { return ::operator new(n); } catch(...) { return nullptr; } }
void* operator new[](size_t n){return ::operator new(n);}
void operator delete(void*p)noexcept{std::free(p);} void operator delete[](void*p)noexcept{std::free(p);}
void operator delete(void*p,size_t)noexcept{std::free(p);} void operator delete[](void*p,size_t)noexcept{std::free(p);}
#define LIGHTS_HOST_TEST
#define main diagnostic_main
#include "harness.cpp"
#undef main
#include "BLEValue.h"
#include <vector>
static std::string wire;
static BLECharacteristic command,status;
static BleEventCallbacks callback;
void send(const std::string& text) {command.setValue(text);static_cast<BLECharacteristicCallbacks*>(&callback)->onWrite(&command);}
void edit(const char* text) {assert(!parseAndUpdateData(text,myData));handleStrip();}
unsigned effectId(const char* name) {for(unsigned i=0;i<EFFECT_COUNT;i++)if(!strcmp(EFFECTS[i].name,name))return i;assert(false);return 0;}
LayerConfig layer(const char* name,unsigned id,unsigned role,unsigned parent=0) {
 LayerConfig c;c.id=id;c.effect=effectId(name);c.role=role;c.parent=parent;
 c.color=0xffffff;c.colorTwo=0x8080ff;c.colorThree=0xff8080;c.speed=75;c.intensity=75;c.count=3;c.seed=123;return c;
}
static SceneRuntime a,b;
static StripData fa(30),fb(30);
int main(){
 start();strip.shows.reserve(200000);pStatusCharacteristic=&status;deviceConnected=true;
 std::ifstream f(".test-output/scenes-wire.jsonl");std::vector<std::string> wires;std::string line;
 while(std::getline(f,line))wires.push_back(line);assert(wires.size()==37);wire=wires[33];
 std::ifstream maximum(".test-output/scene-maximum.json");assert(std::getline(maximum,line));wires.push_back(line);
 std::ifstream dom(".test-output/dom-wire.jsonl");while(std::getline(dom,line)) { if(line.find("\"scene\"")!=std::string::npos)wires.push_back(line); }
 size_t arenaPeak=0;
 bool roles[EFFECT_COUNT][3]={};
 for(const auto& bytes:wires)for(unsigned fragment:{1,18,244}) {
   BLEValue value;value.addPart("cancelled");value.cancel();
   BleCapabilitiesCallbacks caps;BLECharacteristic cap;static_cast<BLECharacteristicCallbacks*>(&caps)->onRead(&cap);auto stable=cap.getValue();
   for(size_t i=0;i<bytes.size();i+=fragment){value.addPart(bytes.substr(i,fragment));reportApplied(123);assert(cap.getValue()==stable);}
   value.commit();auto old=myData;send(value.getValue());assert(!memcmp(&old,&myData,sizeof(old)));
   arenaPeak=max(arenaPeak,commandArenaUsed);
   tick();if(status.getValue().rfind("A:",0)!=0)std::cerr<<status.getValue()<<" "<<bytes<<"\n";assert(status.getValue().rfind("A:",0)==0);
   for(unsigned n=0;n<myData.scene.count;n++)roles[myData.scene.layers[n].effect][myData.scene.layers[n].role]=true;
   auto allocated=allocations;for(int k=0;k<240;k++)tick();assert(allocations==allocated);
 }
 for(unsigned e=0;e<EFFECT_COUNT;e++)for(unsigned r=0;r<3;r++)if(EFFECTS[e].roles&(1u<<r))assert(roles[e][r]);
 // Every family has instance-owned state: compare alone versus interleaved with
 // another differently configured instance of the SAME family and random seed.
 for(unsigned e=0;e<EFFECT_COUNT;e++)for(int length:{1,30,1000}) {
   SceneConfig one;one.count=1;one.layers[0]=layer("statictri",1,0);
   unsigned role=(EFFECTS[e].roles&1)?0:(EFFECTS[e].roles&2)?1:2;
   if(role==0)one.layers[0]=layer(EFFECTS[e].name,1,0);
   else {one.count=2;one.layers[1]=layer(EFFECTS[e].name,2,role,role==2?1:0);}
   auto two=one;unsigned index=role?1:0;two.layers[two.count]=two.layers[index];
   two.layers[two.count].id=3;two.layers[two.count].speed=12;two.layers[two.count].color=0x7132ff;two.count++;
   a.sync(one,length,true,0);b.sync(two,length,true,0);fa.resize(length);fb.resize(length);
   bool sourceLit=false;
   for(unsigned t=0;t<12000;t+=51) {
     renderScene(a,one,fa,t);renderScene(b,two,fb,t);
     auto& x=a.state(one.layers[index].id).source;auto& y=b.state(one.layers[index].id).source;
     assert(hash(&x)==hash(&y));assert(x.seed==y.seed);sourceLit|=lit(&x)>0;
   }
   if(strcmp(EFFECTS[e].name,"shift") && !(length==1 && (!strcmp(EFFECTS[e].name,"percent") || !strcmp(EFFECTS[e].name,"percenttri")))) assert(sourceLit);
   // Lifecycle: parameter edits preserve state; removal/reentry resets; resize resets.
   auto saved=b.state(two.layers[index].id).source.motion.pixel;
   std::swap(two.layers[0],two.layers[two.count-1]);b.sync(two,length,false,12000);
   assert(b.state(one.layers[index].id).source.motion.pixel==saved);
   two.layers[0].intensity=20;b.sync(two,length,false,12000);
   two.count=0;b.sync(two,length,false,12000);
   b.sync(one,length,false,12000);assert(b.state(one.layers[index].id).source.entered);
   b.sync(one,length==1?30:1,false,12000);assert(b.state(one.layers[index].id).source.entered);
 }
 // Live parent: Blink qualifies Pacifica only, never the independent meteor.
 SceneConfig cfg;cfg.count=3;cfg.layers[0]=layer("pacifica",1,0);cfg.layers[1]=layer("meteor",2,1);cfg.layers[2]=layer("blink",3,2,1);
 auto unmodified=cfg;unmodified.count=2;a.sync(cfg,30,true,0);b.sync(unmodified,30,true,0);fa.resize(30);fb.resize(30);
 bool off=false,recovered=false,changed=false;uint64_t previous=0;
 for(unsigned t=0;t<4000;t+=51){renderScene(a,cfg,fa,t);renderScene(b,unmodified,fb,t);
   assert(hash(&a.state(1).source)==hash(&b.state(1).source));assert(hash(&a.state(2).source)==hash(&b.state(2).source));
   if(a.state(3).source.pixels[0]==0)off=true;
   else if(off){recovered=true;assert(hash(&fa)==hash(&fb));}
   changed|=previous && previous!=hash(&a.state(1).source);previous=hash(&a.state(1).source);
 }assert(off && recovered && changed);
 // Every modifier qualifies a continuously advancing parent without feedback.
 for(unsigned e=0;e<EFFECT_COUNT;e++) if(EFFECTS[e].roles&4) {
   SceneConfig modified;modified.count=2;modified.layers[0]=layer("plasma",1,0);
   modified.layers[1]=layer(EFFECTS[e].name,2,2,1);
   auto raw=modified;raw.count=1;a.sync(modified,30,true,0);b.sync(raw,30,true,0);
   bool live=false,outputLit=false;uint64_t last=0;
   for(unsigned t=0;t<8000;t+=51){renderScene(a,modified,fa,t);renderScene(b,raw,fb,t);
     auto& parent=a.state(1).source;assert(hash(&parent)==hash(&b.state(1).source));
     live|=last && last!=hash(&parent);last=hash(&parent);outputLit|=lit(&fa)>0;
   }assert(live && outputLit);
 }
 // Modifier ordering is observable and reordering retains each modifier's state.
 SceneConfig ordered;ordered.count=3;ordered.layers[0]=layer("statictri",1,0);
 ordered.layers[1]=layer("percent",2,2,1);ordered.layers[2]=layer("shift",3,2,1);
 auto swapped=ordered;std::swap(swapped.layers[1],swapped.layers[2]);
 a.sync(ordered,30,true,0);b.sync(swapped,30,true,0);bool orderingMatters=false;
 for(unsigned t=0;t<3000;t+=51){renderScene(a,ordered,fa,t);renderScene(b,swapped,fb,t);orderingMatters|=hash(&fa)!=hash(&fb);}assert(orderingMatters);
 // Explicit black coverage versus transparent gaps and independently fading trails.
 cfg.count=2;cfg.layers[0]=layer("static",1,0);cfg.layers[0].color=0x123456;cfg.layers[1]=layer("meteor",2,1);cfg.layers[1].color=0;
 a.sync(cfg,30,true,0);renderScene(a,cfg,fa,200);assert(fa.pixels[0]==0);assert(fa.pixels[15]==0x123456);
 assert(composePixel(0x123456,0,0,0)==0x123456);assert(composePixel(0x123456,0,10000,0)==0);
 assert(composePixel(0x123456,0xabcdef,10000,0)==0xabcdef);assert(composePixel(0x123456,0xffffff,10000,1)==0xffffff);
 assert(composePixel(0x123456,0,10000,1)==0x123456);
 cfg.layers[1].color=0xff0000;a.sync(cfg,30,true,0);renderScene(a,cfg,fa,200);renderScene(a,cfg,fa,400);
 assert((fa.pixels[0]&0xff)>0 && (fa.pixels[0]&0xff)<0x56); // blue background visible through trail
 // Three-color/count kernels retain their actual controls in layered use.
 for(const char* mode:{"statictri","palette","juggle","bouncingballs"}) {
   cfg.count=2;cfg.layers[1]=layer(mode,2,EFFECTS[effectId(mode)].roles&1?0:1);
   auto other=cfg;other.layers[1].colorThree=0x00ff00;
   a.sync(cfg,30,true,0);b.sync(other,30,true,0);bool differs=false;
   for(unsigned t=0;t<4000;t+=51){renderScene(a,cfg,fa,t);renderScene(b,other,fb,t);differs|=hash(&fa)!=hash(&fb);}assert(differs);
 }
 for(const char* mode:{"sweep","sweepdual","theater","juggle","bouncingballs","candle"}) {
   cfg.layers[1]=layer(mode,2,1);auto other=cfg;other.layers[1].count=1;
   a.sync(cfg,30,true,0);b.sync(other,30,true,0);bool differs=false;
   for(unsigned t=0;t<4000;t+=51){renderScene(a,cfg,fa,t);renderScene(b,other,fb,t);differs|=hash(&fa)!=hash(&fb);}assert(differs);
 }
 // Elapsed transition clock: exact start, midpoint, end; no frame-count dependence.
 edit("{\"lightMode\":\"static\",\"colorOne\":16711680,\"transition\":[0,0]}");
 edit("{\"colorOne\":255,\"transition\":[1,1000]}");
 assert(displayedFrame.pixels[0]==0xff0000 && transitionValue==100);
 for(int i=0;i<100;i++)handleStrip();assert(transitionValue==100);
 mockMillis+=500;handleStrip();assert(transitionValue==50 && displayedFrame.pixels[0]==0x80007f);
 auto captured=hash(&displayedFrame);edit("{\"colorOne\":65280,\"transition\":[1,2000]}");
 assert(hash(stripDataOld)==captured && hash(&displayedFrame)==captured);
 mockMillis+=1000;handleStrip();assert(transitionValue==50);
 mockMillis+=1000;handleStrip();assert(transitionValue==0 && displayedFrame.pixels[0]==0x00ff00);
 // Crossfade of a whole animated composition; old is frozen, new continues moving.
 send(wire);tick();captured=hash(&displayedFrame);myData.transition={1,1000};myData.updated=true;handleStrip();
 auto source=hash(stripDataOld);assert(source==captured);mockMillis+=500;handleStrip();assert(hash(stripDataOld)==source && transitionValue==50);
 // Limiter only at final submission, including transition and explicit zero.
 for(int budget:{0,3000})for(int brightness:{0,20,100}) {
   myData.maxCurrent=budget;myData.brightness=brightness;handleStrip();uint32_t sum=0;
   for(int i=0;i<1000;i++){auto c=strip.getPixelColor(i);sum+=((c>>16)&255)+((c>>8)&255)+(c&255);if(i>=myData.ledCount)assert(!c);}
   if(!budget || !brightness)assert(!sum);else assert(sum*25<=unsigned(budget-500-myData.ledCount)*255);
   assert(lit(stripData)>0);
 }

 initializeCommandState();const auto original=myData;
 auto invalid=[&](const std::string& text){send(text);assert(status.getValue().rfind("E:",0)==0);assert(!memcmp(&original,&myData,sizeof(original)));struct_message next;uint32_t id;assert(!consumeCommand(next,id));};
 for(auto text:{"{\"id\":99,\"scene\":[2,[]]}","{\"id\":99,\"transition\":[2,2]}","{\"id\":99,\"transition\":[1,-1]}","{\"id\":99,\"transition\":[true,1]}"})invalid(text);
 for(int kind=0;kind<17;kind++) {
   DynamicJsonDocument doc(4096);assert(!deserializeJson(doc,wire));doc["id"]=99;
   std::string node=doc["scene"][1][1].as<std::string>();
   if(kind==0)node[2]='3'; // unsupported role
   if(kind==1){node[0]='0';node[1]='1';} // duplicate id
   if(kind==2){node[25]='f';node[26]='f';} // opacity
   if(kind==3){node[3]='f';node[4]='f';} // effect
   if(kind==4)node[32]='3'; // direction
   if(kind==5)node[0]='G';
   if(kind==6)node.pop_back();
   if(kind==7)node+='0';
   if(kind==8){node[2]='2';node[3]='0';node[4]='d';node[5]='f';node[6]='f';} // dangling target
   if(kind<9)doc["scene"][1][1]=node;
   if(kind==9)doc["lightMode"]="static";
   if(kind==10)doc.remove("ledCount");
   if(kind==11)doc["unknown"]=1;
   if(kind==12)doc["scene"][0]=3;
   if(kind==13){auto nodes=doc["scene"][1].as<JsonArray>();while(nodes.size()<7)nodes.add(node);}
   if(kind==14)doc["scene"][1][1]=true;
   if(kind==15){node[5]='0';node[6]='1';doc["scene"][1][1]=node;} // generator cannot target
   if(kind==16){node[28]='f';node[29]='f';doc["scene"][1][1]=node;} // speed
   invalid([&](){std::string bad;serializeJson(doc,bad);return bad;}());
 }
 invalid(wire+std::string(513-wire.size(),' '));invalid(wire+std::string(800,' '));invalid(wire+"junk");
 invalid("{\"id\":99,\"transition\":[1,10],\"transition\":[0,0]}");
 // Migration accepted by actual parser, with unchanged v1 fields.
 std::string legacy="{\"id\":88,\"scene\":[1,[[1,0,1193046,80,0,0,0,0],[2,1,11259375,60,1,13,71,2]]],\"ledCount\":30,\"brightness\":100,\"maxCurrent\":3000,\"colorOrder\":\"GRB\",\"transition\":[0,0]}";
 send(legacy);tick();assert(status.getValue()=="A:88");assert(myData.scene.layers[1].effect==effectId("meteor"));assert(myData.scene.layers[1].color==11259375 && myData.scene.layers[1].intensity==71);
 // Bounded FIFO rejects ninth command atomically.
 initializeCommandState();for(int i=0;i<8;i++)send(wire);send(wire);assert(status.getValue().find(":busy")!=std::string::npos);for(int i=0;i<8;i++)tick();
 BleCapabilitiesCallbacks cap;BLECharacteristic c;static_cast<BLECharacteristicCallbacks*>(&cap)->onRead(&c);auto stable=c.getValue();assert(stable.size()<=512);
 send(wire);tick();assert(c.getValue()==stable);static_cast<BLECharacteristicCallbacks*>(&cap)->onRead(&c);
 StaticJsonDocument<1536> doc;assert(!deserializeJson(doc,c.getValue()));assert(doc["scene"][0]==2 && doc["scene"][1]==6 && doc["scene"][2]==512 && doc["registry"]==1);
 myData.brightness=100;myData.ledCount=1000;myData.maxCurrent=50000;myData.colorOne=myData.colorTwo=myData.colorThree=0xffffff;
 myData.speed=120;myData.intensity=100;myData.count=100;myData.direction=2;myData.scene.count=0;strlcpy(myData.lightMode,"washingmachine",sizeof(myData.lightMode));reportApplied(1);
 static_cast<BLECharacteristicCallbacks*>(&cap)->onRead(&c);assert(c.getValue().size()<=512);
 std::cout<<"PASS all families/roles, duplicate seeded independence, live parent targeting, colors/count, coverage, lifecycle, transitions, limiter, prepared wire, rejection, FIFO and no frame allocations. SceneRuntime="<<sizeof(SceneRuntime)<<" instance pool="<<sizeof(LayerRuntime)*SCENE_MAX_LAYERS<<" parser arena used="<<arenaPeak<<"/2048 StripData="<<sizeof(StripData)<<" capability bytes="<<c.getValue().size()<<"\n";
}
