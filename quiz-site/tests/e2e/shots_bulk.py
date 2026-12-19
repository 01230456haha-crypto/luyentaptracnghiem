def S(sel,t=15000): p.wait_for_selector(sel,timeout=t)
tag='dt' if mobile else 'mt'
p.goto('http://localhost:8123/'); S('#f')
p.evaluate("""()=>{for(let i=2;i<=7;i++){__FB.docs['users/uS'+i]={email:'hs00'+i+'@quiz.local',username:'hs00'+i,displayName:['Lê Minh Anh','Trần Thị Bình','Phạm Quốc Cường','Hoàng Thu Hà','Vũ Đức Huy','Đặng Ngọc Lan'][i-2],className:'12A1',classes:['12A1'],role:'user',status:'active',createdAt:i}}}""")
p.fill('input[name=login]','gv@truong.vn'); p.fill('input[name=password]','admin123'); (p.tap if mobile else p.click)('#submit'); S('.page-h')
p.goto('http://localhost:8123/#/admin/users'); S('#pickAll'); p.check('#pickAll'); p.wait_for_timeout(500); p.screenshot(path=f'/tmp/bulk_{tag}.png')
p.evaluate("window.scrollTo(0,0)"); (p.tap if mobile else p.click)('[data-b=del]'); S('#delHist'); p.wait_for_timeout(500); p.screenshot(path=f'/tmp/bulkdel_{tag}.png')
ok(p.evaluate("innerWidth")<=391 or not mobile,'không tràn ngang')
