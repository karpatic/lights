# Author: Codex app agent | 2026-09-21
import json,subprocess,os,pathlib,re
p=pathlib.Path('.test-output');env={**os.environ,'ASAN_OPTIONS':'detect_leaks=0','UBSAN_OPTIONS':'print_stacktrace=1'}
modes=[json.loads(x)['lightMode'] for x in (p/'payloads.jsonl').read_text().splitlines()]
cases=[[x] for x in ['parse','ack','runtime','transition','breathupdates','nullmode']]+[['mode',m] for m in modes]+[['mode',m,'1'] for m in modes]+[['mode',m,'1000','100','100','100'] for m in modes]+[['mode',m,'2','0','0','0'] for m in modes]
results=[]
for args in cases:
 r=subprocess.run([str(p/'harness'),*args],capture_output=True,text=True,env=env,timeout=15)
 results.append({'args':args,'exit':r.returncode,'stdout':r.stdout,'stderr':r.stderr})
# Assert semantic defaults; rotating a uniform inherited Shift is intentionally static.
static_modes={'static','statictri','percent','percenttri','shift'}
for result in results:
 args=result['args']
 if args[0]!='mode' or len(args)>3 or result['exit']:continue
 match=re.search(r'peakLit=(\d+) uniqueFrames=(\d+)',result['stdout'])
 assert match, result
 peak,frames=map(int,match.groups())
 if not (len(args)==3 and args[1] in {'percent','percenttri'}):
  assert peak>0, f'Unexpected black logical frames: {args}'
 if len(args)==2:
  assert (frames==1 if args[1] in static_modes else frames>1), f'Unexpected motion: {args}'
print('PASS default logical nonblack/motion and minimum-length nonblack expectations')
(p/'host-results.json').write_text(json.dumps(results,indent=2))
for r in results:
 if r['exit']:print(' '.join(r['args']), 'exit='+str(r['exit']),r['stdout'].strip(),r['stderr'].splitlines()[0] if r['stderr'] else '')
print('TOTAL',len(results),'sanitizer/process failures',sum(bool(r['exit']) for r in results))

controls=json.loads((p/'controls.json').read_text())
failed=0; total=0
for mode,config in controls.items():
 for field in config['settings']:
  if field=='brightness':continue # final output path, checked by regressions
  total+=1
  r=subprocess.run([str(p/'controls'),mode,field],capture_output=True,text=True,env=env,timeout=15)
  if r.returncode:print(r.stderr.strip());failed+=1
print('CONTROL INFLUENCE',total,'failures',failed)
for case in ['fragments','fragments-write','write-race','prepared','published']:
 r=subprocess.run([str(p/'review'),case],capture_output=True,text=True,env=env,timeout=15)
 print(r.stdout.strip())
 if r.returncode: print(r.stderr[:2000]);failed+=1
for test in ['regressions','allocation','sunrise-review','current-budget','scenes','protocol-live','live-render','effect-behavior']:
 r=subprocess.run([str(p/test)],capture_output=True,text=True,env=env,timeout=30)
 (p/(test+".log")).write_text(r.stdout+r.stderr)
 print(r.stdout.strip())
 if r.returncode: print(r.stderr[:2000]);failed+=1
raise SystemExit(any(r['exit'] for r in results) or failed)
