// Author: Codex app agent — 2026-09-22. Independent-review trigger regressions.
#define main diagnostic_main
#include "harness.cpp"
#undef main
#include <cassert>
int main() {
 start();
   StripData d(30);auto cfg=myData;cfg.speed=0;cfg.intensity=75;
   d.entered=true;mode_sunrise(&d,&cfg);d.entered=false;
   auto full=hash(&d);
   cfg.speed=61;mode_sunrise(&d,&cfg);
   assert(hash(&d)==full); // no elapsed time: sunset must start at displayed full sun
   mockMillis+=30000;mode_sunrise(&d,&cfg);auto half=hash(&d);
   mockMillis+=30000;mode_sunrise(&d,&cfg);auto night=hash(&d);
   assert(half!=full && half!=night);
   cfg.speed=0;mode_sunrise(&d,&cfg);assert(hash(&d)==full);
   cfg.speed=61;mode_sunrise(&d,&cfg);assert(hash(&d)==full);

 // Direction mirrors the entire composed sunrise, including its sun/glow.
 // Check entry and live direction edits at full sun, sunrise and sunset midpoint.
 for(int length : {1,2,30,1000}) for(int speed : {0,1,61,120}) for(int intensity : {0,75,100}) {
   StripData forward(length),reverse(length);cfg.speed=speed;cfg.intensity=intensity;
   cfg.direction=0;forward.entered=true;mode_sunrise(&forward,&cfg);
   cfg.direction=1;reverse.entered=true;mode_sunrise(&reverse,&cfg);
   forward.entered=reverse.entered=false;mockMillis+=30000;
   cfg.direction=0;mode_sunrise(&forward,&cfg);
   cfg.direction=1;mode_sunrise(&reverse,&cfg);
   for(int i=0;i<length;i++) assert(forward.pixels[i]==reverse.pixels[length-1-i]);
   cfg.direction=0;mode_sunrise(&reverse,&cfg);
   for(int i=0;i<length;i++) assert(forward.pixels[i]==reverse.pixels[i]);
 }
 std::cout<<"PASS review full-sun to sunset, midpoint, endpoint and 48 exact direction mirrors\n";
}
