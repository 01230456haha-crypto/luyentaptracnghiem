def S(sel,t=8000): p.wait_for_selector(sel,timeout=t)
tag='dt' if mobile else 'mt'
p.goto('http://localhost:8123/'); S('#f'); p.wait_for_timeout(600); p.screenshot(path=f'/tmp/logo_login_{tag}.png')
ok(p.locator('.auth-logo img').evaluate("i=>i.complete&&i.naturalWidth>0"),'logo hiện ở trang đăng nhập')
p.fill('input[name=login]','hs001'); p.fill('input[name=password]','123456'); (p.tap if mobile else p.click)('#submit'); S('#rail'); p.wait_for_timeout(700); p.screenshot(path=f'/tmp/logo_home_{tag}.png')
sel='.tb-logo' if mobile else '.rail-logo img'; ok(p.locator(sel).evaluate("i=>i.complete&&i.naturalWidth>0")and p.locator(sel).is_visible(),'logo hiện trên '+('thanh trên điện thoại' if mobile else 'thanh bên máy tính'))
p.evaluate("document.documentElement.dataset.theme='dark'"); p.wait_for_timeout(300); p.screenshot(path=f'/tmp/logo_dark_{tag}.png')
