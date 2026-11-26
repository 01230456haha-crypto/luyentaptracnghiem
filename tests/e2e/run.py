# Chạy: python3 tests/e2e/run.py   (cần playwright + chromium). Dùng Firebase GIẢ trong bộ nhớ, không cần mạng.
import json, subprocess, time, os, sys
from playwright.sync_api import sync_playwright
HERE=os.path.dirname(os.path.abspath(__file__))+'/'; SITE=os.path.abspath(HERE+'../..')
srv=subprocess.Popen(['python3','-m','http.server','8123','--directory',SITE],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
rd=lambda f:open(HERE+f,encoding='utf8').read()
FAKE={'firebase-app.js':rd('fake-app.js'),'firebase-auth.js':rd('fake-auth.js'),'firebase-firestore.js':rd('fake-fs.js')}
CONFIG='export const firebaseConfig={apiKey:"test-key",authDomain:"x",projectId:"x",appId:"x"};export const SITE_NAME="Luyện Thi";'
def route(r):
    u=r.request.url
    for k,v in FAKE.items():
        if 'gstatic.com/firebasejs' in u and u.endswith(k): return r.fulfill(body=v,content_type='application/javascript')
    if u.endswith('/js/config.js') and 'localhost' in u: return r.fulfill(body=CONFIG,content_type='application/javascript')
    if 'localhost:8123' in u: return r.continue_()
    if u.endswith('.js'): return r.fulfill(body='',content_type='application/javascript')
    if u.endswith('.css') or 'fonts.googleapis' in u: return r.fulfill(body='',content_type='text/css')
    return r.abort()
SEED={'docs':{'settings/app':{'registerMode':'open','emailReg':True,'googleReg':True,'googleLogin':True,'guestEnabled':False},
 'users/uAdmin':{'email':'gv@truong.vn','displayName':'Cô Lan','className':'','classes':[],'role':'admin','status':'active','createdAt':1},
 'users/uS1':{'email':'hs001@quiz.local','username':'hs001','displayName':'Nguyễn Văn An','className':'12A1','classes':['12A1'],'role':'user','status':'active','createdAt':1}},
 'users':{'hs001@quiz.local':{'uid':'uS1','pw':'123456'},'gv@truong.vn':{'uid':'uAdmin','pw':'admin123'}}}
fails=[]; errors=[]
def ok(c,msg):
    print(('  ✓ ' if c else '  ✗ ')+msg)
    if not c: fails.append(msg)
def main():
    with sync_playwright() as pw:
        b=pw.chromium.launch(); mobile=os.environ.get('MOBILE')=='1'
        opts=dict(viewport={'width':390,'height':780},device_scale_factor=2,is_mobile=True,has_touch=True,locale='vi-VN') if mobile else dict(viewport={'width':1100,'height':800},locale='vi-VN')
        ctx=b.new_context(**opts); ctx.route('**/*',route); p=ctx.new_page()
        p.on('pageerror',lambda e:errors.append('PAGEERROR '+str(e)))
        p.on('console',lambda m:errors.append('CONSOLE '+m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
        p.add_init_script('window.__SEED='+json.dumps(SEED)+';(()=>{const s=window.__SEED;globalThis.__FB={docs:s.docs,users:s.users,subs:[],uidn:0}})();')
        g=dict(globals()); g.update(p=p,ctx=ctx,b=b,mobile=mobile); exec(open(HERE+(sys.argv[1] if len(sys.argv)>1 else 'import_images.py'),encoding='utf8').read(),g); b.close()
try: main()
finally: srv.terminate()
print('\nLỖI JS TRONG TRÌNH DUYỆT:',len(errors)); [print('  ',e[:300]) for e in errors[:15]]
print('KIỂM TRA THẤT BẠI:',len(fails)); [print('  -',f) for f in fails]
