// Motion and coverage regressions that a simple "any lit pixel" test misses.
#define main diagnostic_main
#include "harness.cpp"
#undef main

struct EffectRun {
  struct_message cfg=myData;
  StripData strip;
  explicit EffectRun(int length):strip(length) {
    strip.explicitClock=strip.seeded=strip.entered=strip.baseChanged=true;
    strip.clock=UINT32_MAX-900; // exercise rollover while the effect runs
    cfg.updated=true;
  }
  void step(const char* name) {
    callModeFunction(name,&strip,&cfg);
    strip.clock+=50;
    strip.entered=strip.baseChanged=cfg.updated=false;
  }
};

static void checkBounces() {
  for(int length : {30,300,1000}) {
    EffectRun run(length);
    run.cfg.speed=45;
    run.cfg.count=3;
    // Look past the initial random positions. A fixed velocity used to leave
    // every ball permanently confined to the first 14 pixels.
    for(int window=0;window<3;window++) {
      bool reachedTopThird=false;
      for(int tick=0;tick<4800;tick++) {
        run.step("bouncingballs");
        if(!reachedTopThird) for(int p=2*length/3;p<length;p++) {
          if(run.strip.pixels[p]) { reachedTopThird=true;break; }
        }
      }
      assert(reachedTopThird);
    }
  }
}

static void checkFireworks() {
  // Exercise the actual compositing path. The next rocket must not leave the
  // previous burst floating over the lower layer.
  SceneConfig scene;
  scene.count=2;
  auto& base=scene.layers[0];base.id=1;base.color=0x102030;
  auto& burst=scene.layers[1];burst.id=2;burst.role=1;
  for(unsigned i=0;i<EFFECT_COUNT;i++) if(!strcmp(EFFECTS[i].name,"fireworks")) burst.effect=i;
  burst.speed=100;burst.intensity=80;burst.color=0xffff00;
  SceneRuntime runtime;
  assert(runtime.ready());
  for(int length : {1,2,3,300}) {
    StripData output(length);
    runtime.sync(scene,length,true,10000);
    const int rocketSteps=(int)ceilf(length*0.7f);
    const int center=min(length-1,rocketSteps);
    auto& source=runtime.state(2).source;
    for(int t=0;t<rocketSteps+16;t++) {
      renderScene(runtime,scene,output,10000+50*t);
      if(t==rocketSteps-1) assert(source.coverage[center]==255);
    }
    for(int p=0;p<length;p++) {
      assert(!source.coverage[p] && !source.pixels[p]);
      assert(output.pixels[p]==base.color);
    }
    if(length==300) {
      for(int t=rocketSteps+16;t<rocketSteps+40;t++) renderScene(runtime,scene,output,10000+50*t);
      assert(output.pixels[0]==burst.color && output.pixels[center]==base.color);
    }
  }
}

static void checkHeartbeat() {
  for(int speed : {0,45,100}) for(int intensity : {0,40,50,70,100}) {
    EffectRun run(1);
    run.cfg.speed=speed;
    run.cfg.intensity=intensity;
    run.cfg.colorOne=0xff0000;
    int peak=0;
    for(int i=0;i<100;i++) {
      run.step("heartbeat");
      peak=max(peak,int(run.strip.pixels[0]>>16));
    }
    assert(peak==255*intensity/100);
  }
  EffectRun run(1);
  run.cfg.speed=50; // 800 ms cycle
  run.cfg.intensity=100;
  run.cfg.colorOne=0xffffff;
  for(int i=0;i<16;i++) {
    run.step("heartbeat");
    if(i==0) assert(run.strip.pixels[0]==0xffffff);
    if(i==4) assert(run.strip.pixels[0]==0xcccccc);
    if(i>=10) assert(run.strip.pixels[0]==0);
  }
}

static void checkShortPerlin() {
  for(int length=2;length<=16;length++) {
    EffectRun run(length);
    run.cfg.direction=2;
    run.cfg.speed=100;
    run.step("perlinmove");
    auto first=hash(&run.strip);
    bool moved=false;
    for(int i=0;i<2*(length-1);i++) {
      run.step("perlinmove");
      moved|=first!=hash(&run.strip);
    }
    assert(moved && first==hash(&run.strip));
  }
}

int main() {
  checkBounces();
  checkFireworks();
  checkHeartbeat();
  checkShortPerlin();
  std::cout<<"PASS sustained bounce height, Fireworks layer clearing, Heartbeat intensity, short-strip Perlin motion\n";
}
