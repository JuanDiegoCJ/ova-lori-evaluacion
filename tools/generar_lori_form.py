"""Regenera assets/lori-form.js a partir del formulario público de Google.

Uso (solo si cambian las preguntas del formulario):
    curl -sL https://forms.gle/HpuaSFP4mXBiNE1ZA -o /tmp/viewform.html
    python3 tools/generar_lori_form.py /tmp/viewform.html assets/lori-form.js
"""
import json, re, sys, tempfile, os
html = open(sys.argv[1], encoding='utf-8').read()
m = re.search(r'FB_PUBLIC_LOAD_DATA_ = (.*?);</script>', html, re.S)
tmp = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8')
json.dump(json.loads(m.group(1)), tmp, ensure_ascii=False); tmp.close()
sys.argv = [sys.argv[0], tmp.name, sys.argv[2]]
d=json.load(open(sys.argv[1])); out=sys.argv[2]
items=d[1][1]; byid={it[0]:it for it in items}
def eid(iid): return byid[iid][4][0][0]
lori=[]; comments={}
for it in items:
    if it[3]==1 and it[1].startswith('Comentarios'): comments[it[1].split('–',1)[1].strip()]=it[4][0][0]
for i,it in enumerate(items):
    if it[3]==2 and re.match(r'^\d\. ',it[1]):
        nxt=items[i+1]; assert nxt[3]==1 and nxt[1].startswith('Comentarios')
        m=re.match(r'^(\d)\. (.*?) \((.*)\)$',it[1])
        desc=it[2]; parts=desc.split('\n\n')
        lori.append({'n':int(m.group(1)),'titulo':m.group(2),'en':m.group(3),'formTitle':it[1],
          'resumen':parts[0],'nivel5':parts[1].replace('Nivel 5: ',''),'nivel1':parts[2].replace('Nivel 1: ',''),
          'entry':it[4][0][0],'comentario':nxt[4][0][0],'opciones':[o[0] for o in it[4][0][1]]})
grado=[o[0] for o in byid[767775769][4][0][1]]
ovas=[o[0] for o in byid[1171381540][4][0][1]]
cfg={'action':'https://docs.google.com/forms/d/'+d[14]+'/formResponse',
 'viewform':'https://docs.google.com/forms/d/'+d[14]+'/viewform',
 'entries':{'nombre':eid(1562029276),'grado':eid(767775769),'experiencia':eid(1500276582),
   'fecha':eid(888181850),'ova':eid(1171381540),'observaciones':eid(1478701755)},
 'grados':grado,'ovas':ovas,'lori':lori}
assert len(lori)==9
with open(out,'w',encoding='utf-8') as f:
    f.write('// Generado a partir del formulario de Google «I-5. LORI 1.5». No editar a mano:\n// los IDs de entry.* deben coincidir con el formulario o las respuestas se pierden.\n')
    f.write('window.LORI_FORM = '+json.dumps(cfg,ensure_ascii=False,indent=1)+';\n')
print(json.dumps(cfg['entries']), cfg['action'], len(lori), grado)
os.unlink(tmp.name)
