#pragma once
#include "Arduino.h"
#define NEO_GRB 0x52
#define NEO_KHZ800 0
class Adafruit_NeoPixel {
protected:
uint16_t numBytes;
public:
uint16_t sentPixels=0;
std::vector<uint32_t> pixels;std::vector<uint64_t> shows;int pin;uint16_t type;uint8_t brightness=255;
Adafruit_NeoPixel(int n,int p,uint16_t t):numBytes(3*n),pixels(n),pin(p),type(t){}
void begin(){}void updateLength(int n){pixels.assign(n,0);numBytes=3*n;}void updateType(uint16_t t){type=t;}void setPin(int p){pin=p;}void setBrightness(uint8_t v){brightness=v;}int numPixels(){return pixels.size();}void clear(){for(auto& p:pixels)p=0;}void show(){sentPixels=numBytes/3;uint64_t sum=0;for(int n=0;n<sentPixels;n++)sum+=pixels.at(n);shows.push_back(sum);}void setPixelColor(int i,uint32_t c){if(i>=0&&i<numPixels())pixels[i]=c;}uint32_t getPixelColor(int i){return i>=0&&i<numPixels()?pixels[i]:0;}
static uint32_t Color(uint8_t r,uint8_t g,uint8_t b){return uint32_t(r)<<16|uint32_t(g)<<8|b;}
// Copied algorithm from installed Adafruit_NeoPixel.cpp str2order.
static uint16_t str2order(const char*v){int8_t r=0,g=0,b=0,w=-1;if(v){char c;for(uint8_t i=0;((c=tolower(v[i])));i++){if(c=='r')r=i;else if(c=='g')g=i;else if(c=='b')b=i;else if(c=='w')w=i;}r&=3;}if(w<0)w=r;return(w<<6)|(r<<4)|((g&3)<<2)|(b&3);}
};
