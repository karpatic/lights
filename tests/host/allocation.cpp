// Author: Codex app agent — 2026-09-22. Host allocation counter, not ESP32 heap proof.
#include <cstdlib>
#include <new>
static size_t allocations=0;
void* operator new(size_t size) { ++allocations; if(void* p=std::malloc(size)) return p; throw std::bad_alloc(); }
void* operator new(size_t n,const std::nothrow_t&) noexcept { try { return ::operator new(n); } catch(...) { return nullptr; } }
void* operator new[](size_t size) { return ::operator new(size); }
void operator delete(void* p) noexcept { std::free(p); }
void operator delete[](void* p) noexcept { std::free(p); }
void operator delete(void* p,size_t) noexcept { std::free(p); }
void operator delete[](void* p,size_t) noexcept { std::free(p); }
#define main diagnostic_main
#include "harness.cpp"
#undef main
#include <cassert>
int main() {
 start();strip.shows.reserve(100000); // mock logging is not part of the firmware
 std::ifstream file(".test-output/payloads.jsonl");std::string line;int modes=0;std::vector<std::string> names;
 while(std::getline(file,line)) {
   assert(!parseAndUpdateData(line,myData));names.emplace_back(myData.lightMode);
   for(int count:{1,1000,2,30}) {
     myData.ledCount=myData.pixelCount=count;myData.updated=true;
     size_t before=allocations;
     tick(60);
     assert(allocations==before);
     auto* frame=stripData;
     for(int edit=0;edit<10;edit++) {
       myData.speed=edit*10;myData.intensity=edit*10;myData.updated=true;
       tick(); assert(stripData==frame && allocations==before);
     }
   }
   modes++;
 }
 assert(modes==31);
 for(const auto& from:names) for(const auto& to:names) {
   strlcpy(myData.lightMode,from.c_str(),sizeof(myData.lightMode));myData.updated=true;tick(2);
   auto previous=hash(&displayedFrame);size_t before=allocations,shows=strip.shows.size();
   strlcpy(myData.lightMode,to.c_str(),sizeof(myData.lightMode));myData.updated=true;tick();
   assert(hash(stripDataOld)==previous);
   assert(allocations==before && strip.shows.size()==shows+1);
   // Old scenes remain frozen through the complete blend; only the new mode runs.
   for(int frame=0;frame<50;frame++) {
     tick();assert(hash(stripDataOld)==previous && allocations==before);
   }
   assert(transitionValue==0);
 }
 std::cout<<"PASS all 961 ordered mode transitions: preserved displayed source through full blend, one show per update, zero host render allocations\n";
 std::cout<<"PASS 31 modes x 4 sequential resizes/re-entry, 8680 frames with parameter edits: zero host render allocations\n";
}
