// Actual browser payload, parser and renderer; GPIO/BLE/NeoPixel I/O are mocked.
#define main diagnostic_main
#include "harness.cpp"
#undef main
int main() {
  static_assert(LIGHTS_CURRENT_CEILING_MA==3000,"Classic setup ceiling");
  assert(myData.ledCount==300 && myData.maxCurrent==3000);
  start();tick(60);
  assert(strip.getPixelColor(0)!=0); // startup emits a nonblack final frame
  std::ifstream input(".test-output/payloads.jsonl");std::string payload;
  assert(bool(std::getline(input,payload)));
  assert(!parseAndUpdateData(payload,myData));tick(60);
  assert(myData.ledCount==300 && myData.maxCurrent==3000);
  assert(strip.getPixelColor(0)!=0);
  assert(!parseAndUpdateData("{\"brightness\":100,\"lightMode\":\"static\",\"colorOne\":16777215}",myData));tick(60);
  uint32_t sum=0;
  for(int i=0;i<300;i++) {auto c=strip.getPixelColor(i);sum+=((c>>16)&255)+((c>>8)&255)+(c&255);}
  assert(sum>0 && sum*25<=uint32_t(3000-500-300)*255);
  assert(strip.getPixelColor(0)!=0xffffff); // full white was scaled
  assert(!parseAndUpdateData("{\"maxCurrent\":0}",myData));tick();
  for(int i=0;i<strip.numPixels();i++) assert(strip.getPixelColor(i)==0);
  assert(!parseAndUpdateData("{\"brightness\":50}",myData));tick();
  assert(myData.maxCurrent==0 && strip.getPixelColor(0)==0);
  assert(!parseAndUpdateData("{\"maxCurrent\":3000}",myData));tick(60);
  assert(strip.getPixelColor(0)!=0);
  std::cout<<"PASS: configured 3000mA startup/browser output, scaled white, explicit zero and re-enable\n";
}
