import json
from pathlib import Path
from collections import Counter
s=json.loads(Path('work/.redstar-snapshots/payments.snapshot.json').read_text(encoding='utf-8'))
def f(v): return ' | '.join(str(x) for x in v)
print('REGISTRY')
for d in s['documents']:
 v=(d['values']+['']*14)[:14]
 print(d['tab'],d['row'],f([v[i] for i in [8,2,1,5,6,7,9,11,4]]))
for k,ss in s['sources'].items():
 if k=='registry': continue
 for t in ss['tabs']:
  print('\n',k,t['title'],t['sheetId'],t['gridRows'])
  for i,v in enumerate(t['values']):
   if k.endswith('Efficiency'):
    if i<9: print(i+1,f(v[:12]))
    elif len(v)>2 and v[1] and (k=='seoEfficiency' or isinstance(v[2],(int,float)) and v[2]>0): print(i+1,f([x for x in v[:3]]+(v[7:9] if k=='seoEfficiency' else [])))
   elif i<3 or any(x!='' and x is not False and x is not None for x in v[:12]): print(i+1,f(v[:12]))
print('NO PERIOD recent tails')
for d in s['documentsWithoutPeriod']:
 if d['tab'].lower().startswith(('декабрь','ноябрь')): print(d['tab'],d['row'],f(d['values'][:12]))
