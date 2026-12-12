#pragma once
#include <mutex>
#include <cstdint>
#include <cstring>
#include <cstdlib>
#include <cstdio>
#include <cmath>
#include <string>
#include <algorithm>
#include <vector>
#include <cctype>
using byte=uint8_t;
inline uint32_t mockMillis=10000;
inline unsigned long millis(){return mockMillis;}
inline void delay(unsigned long x){mockMillis+=x;}
inline long map(long x,long a,long b,long c,long d){return (x-a)*(d-c)/(b-a)+c;}
inline long random(long a,long b){return b<=a?a:a+std::rand()%(b-a);}
inline long random(long b){return random(0,b);}
class String:public std::string{public:using std::string::string;void trim(){auto p=find_first_not_of(" \t\r\n");if(p==npos){clear();return;}erase(0,p);erase(find_last_not_of(" \t\r\n")+1);}void toUpperCase(){for(char& c:*this)c=toupper(c);}bool startsWith(const char*s)const{return rfind(s,0)==0;}void remove(size_t p,size_t n){erase(p,n);}};
struct SerialMock {void begin(int){} template<class... T>void print(T...){} template<class... T>void println(T...){} template<class... T>void printf(T...){} };inline SerialMock Serial;
struct EspMock {size_t heap=100000;size_t getFreeHeap(){return heap;}};inline EspMock ESP;
#define F(x) x
#define TWO_PI 6.2831853071795864769
#define PI 3.14159265358979323846
#define min(a,b) ((a)<(b)?(a):(b))
#define max(a,b) ((a)>(b)?(a):(b))
#define constrain(x,a,b) ((x)<(a)?(a):((x)>(b)?(b):(x)))
