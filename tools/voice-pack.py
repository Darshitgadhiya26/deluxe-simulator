# Packs the generated voices for the game: python3 tools/voice-pack.py <tts-dir>
import json,sys,os,base64,hashlib,subprocess
D=sys.argv[1]+'/'; out={}; miss=0; ln={}
def key(t):
    h=5381
    for ch in t: h=(h*33^ord(ch))&0xffffffff
    return format(h,'x')
for x in json.load(open(D+'list.json')):
    f=D+'mp3/'+hashlib.md5((x['s']+'|'+x['t']).encode()).hexdigest()[:12]+'.mp3'
    if not os.path.exists(f): miss+=1; continue
    b=open(f,'rb').read(); ln.setdefault(x['s'],{})[key(x['t'])]=(round(len(b)*8/24000*10),x['adult'])  # 24 kbit/s
    out.setdefault(x['s']+('.adult' if x['adult'] else ''),{})[key(x['t'])]=base64.b64encode(b).decode()
P='public/voice/'; os.makedirs(P,exist_ok=True)
for f in os.listdir(P): os.remove(P+f)
for k,v in out.items(): json.dump(v,open(P+k+'.json','w')); print(k,len(v),os.path.getsize(P+k+'.json')//1024,'KB')
json.dump({'files':sorted(out),'len':{s+k:v[0] for s,d in ln.items() for k,v in d.items()}},open(P+'voices.json','w')); print('missing',miss)
