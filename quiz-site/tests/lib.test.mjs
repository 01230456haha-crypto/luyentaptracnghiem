import * as L from '../js/lib.js';
import assert from 'node:assert/strict';
const RQ=(r,o)=>L.rowsToQuestions(r,{strict:true,...o}), PQ=(t,o)=>L.parseQuestionText(t,{strict:true,...o}); // test cũ: kiểu nghiêm ngặt (loại câu thiếu đáp án)
let n=0; const t=(name,fn)=>{fn();n++;console.log('ok',name)};

t('toLoginEmail',()=>{
  assert.equal(L.toLoginEmail('Nguyễn Văn A'),'nguyenvana@quiz.local');
  assert.equal(L.toLoginEmail('HS01'),'hs01@quiz.local');
  assert.equal(L.toLoginEmail('a@b.com'),'a@b.com');
  assert.equal(L.toLoginEmail('a@b'),'');
  assert.equal(L.toLoginEmail('   '),'');
});
t('normalizeAnswer',()=>{
  for (const [i,o] of [['b','B'],['(C)','C'],['2','B'],['Đáp án: D','D'],['',''],['E',''],['F',''],['AB','']]) assert.equal(L.normalizeAnswer(i),o,i);
});
t('rowsToQuestions xlsx headers',()=>{
  const r=RQ([
    {STT:1,'Mã câu':'C01','Câu hỏi':'1+1?',A:'1',B:'2',C:'3',D:'4','Đáp án':'B','Giải thích':'đơn giản'},
    {STT:2,'Mã câu':'','Câu hỏi':'Q2',A:'x',B:'y',C:'',D:'','Đáp án':'a','Giải thích':''},
    {STT:3,'Mã câu':'C01','Câu hỏi':'Trùng mã',A:'x',B:'y',C:'',D:'',  'Đáp án':'B'},
    {'Câu hỏi':'thiếu đáp án',A:'x',B:'y','Đáp án':''},
    {'Câu hỏi':'đáp án trỏ ô trống',A:'x',B:'y',C:'',D:'','Đáp án':'C'},
    {'Câu hỏi':'',A:'',B:'',C:'',D:'','Đáp án':''},
    {'Câu hỏi':'chỉ 1 đáp án',A:'x','Đáp án':'A'},
  ]);
  assert.equal(r.questions.length,3);
  assert.deepEqual(r.questions.map(q=>q.id),['C01','q2','C01_2']);
  assert.equal(r.errors.length,3);
  assert.ok(r.errors[0].startsWith('Dòng 5'));
});
t('json keys',()=>{
  const r=RQ([{id:'k1',q:'hi',A:'a',B:'b',ans:'A',exp:'e'}]);
  assert.equal(r.questions[0].id,'k1'); assert.equal(r.questions[0].exp,'e');
});
t('parse text Word',()=>{
  const txt=`Câu 1: Thủ đô VN?
A. Hà Nội
B. Huế
C. Đà Nẵng
D. HCM
Đáp án: A
Giải thích: Hà Nội
là thủ đô.

Câu 2. Tính $1+1$
bằng mấy?
A) 1
*B) 2
C) 3
Đáp án B

3. Câu không tiền tố
A. x
B. y
Đáp án: B`;
  const r=PQ(txt);
  assert.equal(r.errors.length,0,r.errors.join('|'));
  assert.equal(r.questions.length,3);
  assert.equal(r.questions[0].exp,'Hà Nội\nlà thủ đô.');
  assert.equal(r.questions[1].q,'Tính $1+1$\nbằng mấy?');
  assert.equal(r.questions[1].ans,'B');
  assert.equal(r.questions[2].q,'Câu không tiền tố');
});
t('file không có chữ "Câu N": dòng thường sau đáp án = câu mới',()=>{
  const r=PQ('1. Một\nA. x\nB. y\nĐáp án: B\nCâu không đánh số\na. m\nb. n\nĐáp án: a');
  assert.equal(r.errors.length,0,r.errors.join('|')); assert.equal(r.questions.length,2);
  assert.equal(r.questions[1].q,'Câu không đánh số'); assert.equal(r.questions[1].ans,'A');
});
t('export→import round trip (xlsx rows & word text)',()=>{
  const qs=L.sampleQuestions();
  const back=RQ(L.questionsToRows(qs));
  assert.deepEqual(back.questions,qs.map(q=>({...q})));
  const html=L.questionsToWordHtml('T',qs);
  const text=html.replace(/<head>[\s\S]*?<\/head>/,'').replace(/<h2>.*?<\/h2>/,'').replace(/<\/p>/g,'\n').replace(/<br>/g,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,'').replace(/&amp;/g,'&');
  const r2=PQ(text);
  assert.equal(r2.errors.length,0,r2.errors.join('|'));
  assert.equal(r2.questions.length,3);
  assert.deepEqual(r2.questions.map(q=>q.ans),['A','A','B']);
});
t('Word mẫu của giáo viên: PHẦN, 2 đáp án một dòng, gạch chân, lời giải',()=>{
  const html='<p><strong>PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.</strong> Thí sinh trả lời từ câu 1 đến câu 12.</p>'
   +'<p><strong>Câu 1.</strong> Mệnh đề toán học nào sau đây là mệnh đề sai?</p>'
   +'<table><tr><td><strong>A.</strong> Số 2 là số nguyên.</td><td><strong>B.</strong> Số 2 là số hữu tỉ.</td></tr><tr><td><strong>C.</strong> Số 2 là số hữu tỉ dương.</td><td><strong><u>D.</u></strong> Số 2 không là số nguyên tố.</td></tr></table>'
   +'<p>Lời giải:</p><p>Mệnh đề D sai vì 2 là số nguyên tố.</p>'
   +'<p><strong>Câu 2.</strong> Tính 1+1.</p><p><u>A. 2</u>\tB. 3\tC. 4\tD. 5</p><p>Lời giải: đơn giản</p>';
  const text=L.htmlToQuestionText(html);
  assert.ok(text.includes('*D.'),'chữ cái gạch chân thành dấu *');
  const r=PQ(text);
  assert.equal(r.errors.length,0,r.errors.join('|'));
  assert.equal(r.questions.length,2);
  const q1=r.questions[0];
  assert.deepEqual([q1.A,q1.B,q1.C,q1.D,q1.ans],['Số 2 là số nguyên.','Số 2 là số hữu tỉ.','Số 2 là số hữu tỉ dương.','Số 2 không là số nguyên tố.','D']);
  assert.equal(q1.q,'Mệnh đề toán học nào sau đây là mệnh đề sai?'); assert.ok(q1.exp.includes('Mệnh đề D sai'));
  assert.equal(r.questions[1].ans,'A'); assert.equal(r.questions[1].B,'3'); assert.equal(r.questions[1].exp,'đơn giản');
});
t('đáp án nhiều trên một dòng (văn bản thường) + bảng đáp án cuối đề',()=>{
  const txt='Câu 1: Thủ đô?\nA. Hà Nội\tB. Huế\tC. Đà Nẵng\tD. Cần Thơ\nCâu 2: 2+2?\nA. 3   B. 4   C. 5   D. 6\nCâu 3: Màu trời?\nA. Xanh B. Đỏ\nBẢNG ĐÁP ÁN: 1.A 2.B 3-A';
  const r=PQ(txt);
  assert.equal(r.errors.length,0,r.errors.join('|')); assert.equal(r.questions.length,3);
  assert.deepEqual(r.questions.map(q=>q.ans),['A','B','A']);
  assert.equal(r.questions[2].B,'Đỏ'); assert.equal(r.questions[1].D,'6');
});
t('câu hỏi có chữ "B." giữa câu không bị tách nhầm; thiếu đáp án báo lỗi rõ',()=>{
  const r=PQ('Câu 1: Cho tập A. B. là gì?\nA. một\nB. hai\nĐáp án: B\nCâu 2: không đáp án\nA. x\nB. y');
  assert.equal(r.questions.length,1); assert.equal(r.questions[0].q,'Cho tập A. B. là gì?');
  assert.ok(r.errors[0].includes('gạch chân'));
});
t('merge/newId',()=>{
  const m=L.mergeQuestions([{id:'q1'}],[{id:'q1'},{id:'q1'}]);
  assert.deepEqual(m.map(q=>q.id),['q1','q1_2','q1_3']);
  assert.equal(L.newQuestionId([{id:'q1'},{id:'q3'}]),'q4');
  assert.equal(L.newQuestionId([{id:'q1'},{id:'q2'}]),'q3');
});

t('plan+grade',()=>{
  const qs=L.sampleQuestions();
  const p=L.buildPlan(qs,true,true);
  assert.equal(p.qOrder.length,3); assert.deepEqual([...p.qOrder].sort(),['q1','q2','q3']);
  assert.deepEqual([...p.oOrder.q3].sort(),['A','B','C']);
  const p2=L.buildPlan(qs,false,false); assert.deepEqual(p2.qOrder,['q1','q2','q3']); assert.deepEqual(p2.oOrder.q1,['A','B','C','D']);
  const g=L.grade(qs,{q1:'A',q2:'B'}); assert.deepEqual([g.correct,g.wrong,g.blank,g.score,g.wrongIds],[1,1,1,3.33,['q2']]);
  assert.equal(L.grade(qs,{q1:'A',q2:'A',q3:'B'}).score,10);
  assert.equal(L.grade([],{}).score,0);
});
t('access',()=>{
  const now=1e12;
  const u={role:'user',className:'12A1'};
  assert.ok(L.canSee({},u,'x'),'đề cũ không có audience và để trống = tất cả');
  assert.ok(!L.canSee({hidden:true,audience:'all'},u,'x'));
  assert.ok(!L.canSee({audience:'none'},u,'x'),'chưa giao thì học viên không thấy');
  assert.ok(L.canSee({audience:'none'},{role:'admin'},'x'));
  assert.ok(L.canSee({audience:'all'},u,'x'));
  assert.ok(L.canSee({audience:'classes',allowedClasses:['12a1']},u,'x'),'không phân biệt hoa thường');
  assert.ok(!L.canSee({audience:'classes',allowedClasses:['12A2']},u,'x'));
  assert.ok(!L.canSee({audience:'classes',allowedClasses:[]},u,'x'));
  assert.ok(L.canSee({audience:'students',allowedUsers:['x']},u,'x'));
  assert.ok(!L.canSee({audience:'students',allowedUsers:['y'],allowedClasses:['12A1']},u,'x'),'giao theo học viên thì lớp không tính');
  assert.ok(L.canSee({allowedUsers:['x'],allowedClasses:['zz']},u,'x'),'đề cũ: khớp một trong hai');
  assert.ok(!L.canSee({allowedUsers:['y']},u,'x'));
  assert.ok(L.canSee({guest:true,audience:'all'},{role:'guest'},'g'));
  assert.ok(!L.canSee({guest:false,audience:'all'},{role:'guest'},'g'));
  assert.ok(!L.canSee({guest:true,hidden:true},{role:'guest'},'g'));
  assert.equal(L.audienceOf({audience:'none'}),'none'); assert.equal(L.audienceOf({}),'all'); assert.equal(L.audienceOf({allowedClasses:['a']}),'classes');
  assert.ok(L.isOn(true)&&L.isOn('always')&&!L.isOn(false)&&!L.isOn('never')&&!L.isOn('choose')&&!L.isOn(undefined));
  assert.ok(!L.quizAccess({openAt:now+1},now,0).ok);
  assert.ok(!L.quizAccess({closeAt:now-1},now,0).ok);
  assert.ok(!L.quizAccess({maxAttempts:2},now,2).ok);
  assert.ok(L.quizAccess({maxAttempts:0},now,99).ok);
});
t('ngân hàng C++: mã nguồn giữ thụt lề, ký tự đặc biệt, không vỡ đáp án',()=>{
  const txt=[
   'Câu 1. Đoạn chương trình sau in ra gì?',
   '#include <iostream>',
   'using namespace std;',
   'int main() {',
   '    int a = 5, b = 3;',
   '    if (a > b && b < 10) {',
   '        cout << a - b << endl;',
   '    }',
   '    return 0;',
   '}',
   'A. 2',
   'B. 8',
   'C. a - b',
   'D. Lỗi biên dịch',
   'Đáp án: A',
   'Lời giải: a > b nên in 5 - 3 = 2.',
   '',
   'Câu 2. Biểu thức x[i] <= 10 && y >= 3 có kiểu gì?',
   'A. int  B. bool',
   'C. char  D. void',
   'Đáp án: B',
  ].join('\n');
  const r=PQ(txt);
  assert.equal(r.errors.length,0,r.errors.join('|')); assert.equal(r.questions.length,2);
  const q=r.questions[0];
  assert.ok(q.q.includes('```\n#include <iostream>'),'mã được đóng khung');
  assert.ok(q.q.includes('\n    int a = 5, b = 3;\n'),'giữ thụt lề 4 dấu cách');
  assert.ok(q.q.includes('        cout << a - b << endl;'),'giữ thụt lề 8 dấu cách');
  assert.equal(q.A,'2'); assert.equal(q.D,'Lỗi biên dịch'); assert.equal(q.ans,'A');
  assert.equal(r.questions[1].B,'bool'); assert.equal(r.questions[1].q,'Biểu thức x[i] <= 10 && y >= 3 có kiểu gì?','câu thường không bị đóng khung mã');
  const html=L.richText(q.q);
  assert.ok(html.includes('<pre class="code"><code>#include &lt;iostream&gt;'),'HTML thoát < >'); assert.ok(html.includes('cout &lt;&lt; a - b'));
  assert.ok(!html.includes('<pre class="code"><code>\n'),'không thừa dòng trống đầu khối mã');
});
t('khối ``` tự viết: giữ dòng trống và "A." trong mã',()=>{
  const r=PQ('Câu 1. Cho mã:\n```cpp\nint x = 1;\n\nA. đây là chuỗi\n    x++;\n```\nA. 1\nB. 2\nĐáp án: B');
  assert.equal(r.errors.length,0,r.errors.join('|')); const q=r.questions[0];
  assert.ok(q.q.includes('A. đây là chuỗi') && q.q.includes('\n\nA. đây'),'dòng trống + "A." trong khối mã được giữ');
  assert.equal(q.A,'1'); assert.equal(q.B,'2'); assert.ok(L.richText(q.q).startsWith('Cho mã:<pre class="code"><code>int x = 1;'),'bỏ nhãn ngôn ngữ cpp');
});
t('normalizeText: dấu tiếng Việt tổ hợp, chữ nghiêng toán học, khoảng trắng lạ',()=>{
  const decomposed='Tie\u0302\u0301ng Vie\u0323\u0302t'.normalize('NFD'); assert.notEqual(decomposed,decomposed.normalize('NFC'));
  assert.equal(L.normalizeText(decomposed),decomposed.normalize('NFC'));
  assert.equal(L.normalizeText('\ud835\udc65 + \ud835\udc66 = 2\ud835\udc4e'),'x + y = 2a','𝑥 → x');
  assert.equal(L.normalizeText('a\u00a0b\u200bc\ufeff d'),'a bc d');
  assert.equal(L.normalizeText('x² ≤ −5 × 2'),'x² ≤ −5 × 2','ký hiệu toán giữ nguyên');
});
t('Word: chỉ số trên/dưới thành ký tự đẹp',()=>{
  const text=L.htmlToQuestionText('<p>Câu 1. Tính x<sup>2</sup> + H<sub>2</sub>O + a<sup>n+1</sup> + y<sup>abc</sup></p><p>A. 1</p><p>B. 2</p><p>Đáp án: A</p>');
  assert.ok(text.includes('x² + H₂O + aⁿ⁺¹ + y^(abc)'),text);
});
t('PDF: ghép mảnh chữ thành dòng',()=>{
  const it=(str,x,y,w)=>({str,transform:[1,0,0,1,x,y],width:w});
  const lines=L.pdfItemsToLines([it('Câu 1. Thủ đô',50,700,60),it(' VN?',112,700,20),it('A. Hà Nội',50,680,50),it('B. Huế',200,680,30),it('C. Đà Nẵng',50,660,50),it('D. Cần Thơ',200,660,50),it('',50,640,0)]);
  assert.deepEqual(lines,['Câu 1. Thủ đô VN?','A. Hà Nội   B. Huế','C. Đà Nẵng   D. Cần Thơ']);
  const r=PQ(lines.join('\n')+'\nĐáp án: A'); assert.equal(r.questions.length,1); assert.equal(r.questions[0].B,'Huế'); assert.equal(r.questions[0].D,'Cần Thơ');
});
t('đa lớp + giao theo thư mục',()=>{
  const folders=[{id:'f1',name:'Tin học',parentId:null,audience:'classes',allowedClasses:['12A1']},{id:'f2',name:'C++',parentId:'f1'},{id:'f3',name:'Khác',parentId:null}];
  const two={role:'user',classes:['12A2','12A1'],className:'12A2'}, old={role:'user',className:'12a1'}, other={role:'user',classes:['12A3']};
  assert.deepEqual(L.userClasses(two),['12A2','12A1']); assert.deepEqual(L.userClasses(old),['12a1']); assert.deepEqual(L.userClasses({}),[]);
  const q=(o)=>({title:'x',audience:'none',...o});
  assert.ok(L.canSeeQuiz(q({folderId:'f2'}),folders,two,'u'),'thư mục cha giao lớp 12A1: đề trong thư mục con thấy được (đa lớp)');
  assert.ok(L.canSeeQuiz(q({folderId:'f2'}),folders,old,'u'),'lớp lưu kiểu cũ + không phân biệt hoa thường');
  assert.ok(!L.canSeeQuiz(q({folderId:'f2'}),folders,other,'u'),'lớp khác không thấy');
  assert.ok(!L.canSeeQuiz(q({folderId:'f3'}),folders,two,'u'),'thư mục chưa giao: không thấy');
  assert.ok(!L.canSeeQuiz(q({folderId:null}),folders,two,'u'),'đề ngoài thư mục, chưa giao: không thấy');
  assert.ok(L.canSeeQuiz(q({folderId:'f3',audience:'students',allowedUsers:['u']}),folders,other,'u'),'đề giao riêng cho học viên vẫn thấy dù thư mục khác');
  assert.ok(!L.canSeeQuiz(q({folderId:'f2',hidden:true}),folders,two,'u'),'ẩn đề thì không thấy dù thư mục giao');
  assert.equal(L.inheritedFolder(q({folderId:'f2'}),folders).id,'f1'); assert.equal(L.inheritedFolder(q({folderId:'f3'}),folders),null);
  assert.equal(L.folderAudience({}),'none');
  assert.ok(L.canSeeQuiz(q({folderId:'f3'}),[{id:'f3',audience:'all'}],other,'u'),'thư mục giao tất cả');
});
t('stats',()=>{
  const qs=L.sampleQuestions();
  const A=(uid,score,w,d)=>({uid,status:'submitted',score,wrongIds:w,durationSec:d,passScore:5});
  const s=L.quizStats([A('a',10,[],100),A('a',4,['q1'],50),A('b',6,['q1','q2'],90),{uid:'c',status:'in_progress'}],qs);
  assert.equal(s.n,3); assert.equal(s.avg,20/3); assert.equal(s.passRate,2/3);
  assert.equal(s.dist[9],1); assert.equal(s.dist[4],1); assert.equal(s.dist[6],1);
  assert.deepEqual(s.ranking.map(a=>a.uid),['a','b']);
  assert.equal(s.wrongTop[0].id,'q1'); assert.equal(s.wrongTop[0].count,2);
});
t('fmt',()=>{
  assert.equal(L.fmtTime(65),'01:05'); assert.equal(L.fmtTime(3725),'1:02:05');
  const ms=new Date(2026,9,12,8,5).getTime();
  assert.equal(L.toLocalInput(ms),'2026-10-12T08:05'); assert.equal(L.fromLocalInput('2026-10-12T08:05'),ms);
  assert.equal(L.fmtScore(7.7777),'7.78');
});

// ---- Mẫu thật của giáo viên ----
t('đề dán dạng chữ: số câu thật (252, 257) + bảng "ĐÁP ÁN" mỗi đáp án một dòng',()=>{
  const r=PQ('Câu 252. Điều gì sẽ xảy ra khi truy cập một biến toàn cục?\nA) Trình biên dịch sẽ khởi tạo giá trị ngẫu nhiên.\nB) Giá trị mặc định sẽ được sử dụng.\nC) Biến sẽ tự động được khởi tạo với giá trị 0.\nD) Trình biên dịch sẽ báo lỗi.\n\nCâu 257. Đáp án nào đúng khi khai báo hàm?\nA)void print;\nB) void print();\nC) void print(int a;);\nD) print void();\n\nHẾT\n\nĐÁP ÁN\n252. D\n257. B');
  assert.equal(r.errors.length,0,r.errors.join('|')); assert.equal(r.questions.length,2);
  assert.deepEqual(r.questions.map(q=>q.ans),['D','B']); assert.equal(r.questions[1].A,'void print;'); assert.equal(r.questions[1].C,'void print(int a;);');
});
t('bảng đáp án: nhiều dạng',()=>{
  const q=(n)=>`Câu ${n}. Hỏi ${n}?\nA. a\nB. b\nC. c\nD. d\n`;
  let r=PQ(q(10)+q(11)+'\nĐáp án\nCâu 10: C\nCâu 11: A'); assert.deepEqual(r.questions.map(x=>x.ans),['C','A']);
  r=PQ(q(1)+'Đáp án: A\n'+q(2)+'Đáp án:\nB'); assert.deepEqual(r.questions.map(x=>x.ans),['A','B'],'"Đáp án:" rồi đáp án ở dòng dưới');
  r=PQ(q(1)+q(2)+q(3)+'\nĐáp án: 1.A 2.C 3.D'); assert.deepEqual(r.questions.map(x=>x.ans),['A','C','D']);
});
const { docxToText, parseXml } = await import('../js/docxread.js'); const { makeZip, buildQuestionsDocx } = await import('../js/docx.js');
const W='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
const para=(inner,left=0)=>`<w:p><w:pPr>${left?`<w:ind w:left="${left}"/>`:''}</w:pPr>${inner}</w:p>`, run=(t,u)=>`<w:r><w:rPr>${u?'<w:u w:val="single"/>':''}</w:rPr><w:t xml:space="preserve">${t}</w:t></w:r>`;
const rad=(x)=>`<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e><m:r><m:t>${x}</m:t></m:r></m:e></m:rad>`;
const mkdocx=(body)=>makeZip([{name:'word/document.xml',data:new TextEncoder().encode(`<?xml version="1.0"?><w:document ${W}><w:body>${body}</w:body></w:document>`)}]);
{ // Word có công thức, nhãn đáp án đứng một mình, đáp án đúng gạch chân, mã thụt lề
  const body=para(run('Câu 151:Cho tích ')+`<m:oMath><m:r><m:t>P=</m:t></m:r>${rad(1)}<m:r><m:t>∗</m:t></m:r>${rad(2)}<m:r><m:t>∗</m:t></m:r><m:r><m:t>…</m:t></m:r><m:r><m:t>∗</m:t></m:r>${rad('n')}</m:oMath>`)
   +para(run('Thuật toán nào đúng để tính P?'),720)
   +['A','B','C','D'].map((k)=>para(run(k+'.',k==='C'))+para(run('float P = 1;'),720)+para(run('for (int i = 1; i <= n; i++)'),720)+para(run('P *= sqrt(i);'),1440)).join('')
   +para(run('Câu 152. Phân số ')+`<m:oMath><m:f><m:num><m:r><m:t>a</m:t></m:r></m:num><m:den><m:r><m:t>b</m:t></m:r></m:den></m:f></m:oMath>`+run(' và '),0)
   +`<w:tbl><w:tr><w:tc>${para(run('A.',true)+run(' 1'))}</w:tc><w:tc>${para(run('B.')+run(' 2'))}</w:tc></w:tr><w:tr><w:tc>${para(run('C.')+run(' 3'))}</w:tc><w:tc>${para(run('D.')+run(' 4'))}</w:tc></w:tr></w:tbl>`;
  const text=await docxToText(mkdocx(body)); const r=PQ(text); n++;
  assert.equal(r.errors.length,0,r.errors.join('|')); assert.equal(r.questions.length,2);
  const q1=r.questions[0]; assert.ok(q1.q.includes('$P=\\sqrt{1}*\\sqrt{2}*\\ldots *\\sqrt{n}$'),q1.q); assert.equal(q1.ans,'C','đáp án C gạch chân'); assert.ok(q1.A.startsWith('```\nfloat P = 1;') && q1.A.includes('\n    P *= sqrt(i);'),'mã giữ thụt lề tương đối: '+JSON.stringify(q1.A));
  assert.ok(r.questions[1].q.includes('$\\frac{a}{b}$')); assert.deepEqual([r.questions[1].A,r.questions[1].D,r.questions[1].ans],['1','4','A'],'bảng 2 cột + gạch chân A'); console.log('ok Word: công thức, gạch chân, mã, bảng');
}
{ // xuất Word rồi nhập lại: giữ nguyên câu, đáp án (gạch chân), mã
  const qs=[{id:'q1',q:'Mã sau in gì?\n```\n#include <iostream>\nint main() {\n    cout << 2;\n}\n```',A:'2',B:'3',C:'',D:'',ans:'B',exp:'Lời giải 1'},{id:'q2',q:'Thủ đô?',A:'Hà Nội',B:'Huế',C:'Đà Nẵng',D:'',ans:'A',exp:''}];
  const r=PQ(await docxToText(buildQuestionsDocx('Đề thử',qs))); n++;
  assert.equal(r.errors.length,0,r.errors.join('|')); assert.deepEqual(r.questions.map(x=>x.ans),['B','A']); assert.ok(r.questions[0].q.includes('    cout << 2;')&&r.questions[0].q.includes('```')); assert.equal(r.questions[0].exp,'Lời giải 1'); console.log('ok xuất Word → nhập lại');
}
t('dedent / khối mã nhiều dòng trong đáp án',()=>{
  assert.equal(L.dedent('    a\n      b\n    c'),'a\n  b\nc');
  assert.equal(L.autoFenceBlock('    int a = 1;\n    a++;'),'```\nint a = 1;\na++;\n```'); assert.equal(L.autoFenceBlock('Hà Nội'),'Hà Nội'); assert.equal(L.autoFenceBlock('Một dòng\nHai dòng chữ'),'Một dòng\nHai dòng chữ');
});

// ---- "Nhập hết": câu thiếu đáp án vẫn được nhập để giáo viên bổ sung ----
t('nhập hết: câu thiếu đáp án đúng / thiếu đáp án vẫn được nhập kèm cảnh báo',()=>{
  const r=L.parseQuestionText('Câu 1. Có đáp án\nA. a\nB. b\nĐáp án: A\n\nCâu 2. Thiếu đáp án đúng\nA. a\nB. b\n\nCâu 3. Chỉ một đáp án\nA. a\n\nCâu 4. Không có đáp án nào');
  assert.equal(r.questions.length,4,'cả 4 câu được nhập'); assert.equal(r.errors.length,0); assert.equal(r.warnings.length,3);
  assert.deepEqual(r.questions.map(L.isValidQuestion),[true,false,false,false]);
  assert.ok(L.questionProblem(r.questions[1]).includes('chưa có đáp án đúng')); assert.ok(L.questionProblem(r.questions[2]).includes('ít nhất 2 đáp án'));
  const s=L.parseQuestionText('Câu 1. x\nA. a',{strict:true}); assert.equal(s.questions.length,0); assert.equal(s.errors.length,1);
  const x=L.rowsToQuestions([{'Câu hỏi':'Chỉ có đề','A':'','B':'','Đáp án':''},{'Câu hỏi':'','A':'','B':''}]); assert.equal(x.questions.length,1,'dòng có đề nhưng thiếu đáp án vẫn nhập; dòng trống bỏ');
});
t('hình ảnh trong câu hỏi: token, hiển thị, bảng đáp án ở cuối (dạng bảng Word)',()=>{
  const txt='Câu 151: Cho tích $P=1$\nThuật toán nào đúng?\na.\n![](img:i1)\nb.\n![](img:i2)\nc.\n![](img:i3)\nd.\n![](img:i4)\nCâu 152: Tính\na.\n![](img:i5)\nb.\n![](img:i6)\nc. ![](img:i7)\nd.\n![](img:i8)\nCâu\tĐáp án\n151\tC\n152\tD\n153\tB';
  const r=L.parseQuestionText(txt); assert.equal(r.errors.length,0); assert.equal(r.warnings.length,0,r.warnings.join('|')); assert.equal(r.questions.length,2);
  assert.deepEqual(r.questions.map(q=>q.ans),['C','D']); assert.equal(r.questions[0].A,'![](img:i1)'); assert.equal(r.questions[1].C,'![](img:i7)');
  assert.deepEqual(L.imageIds(r.questions[0].B+r.questions[1].D),['i2','i8']);
  const h=L.richText('Xem ![](img:i1) và ![](img:xx)',{i1:'data:image/png;base64,AAA'}); assert.ok(h.includes('<img class="qimg"')&&h.includes('src="data:image/png;base64,AAA"')&&h.includes('[hình]'));
  assert.equal(L.stripImages('a ![](img:i1) b'),'a [hình] b');
});
const { docxToDoc } = await import('../js/docxread.js');
{ // Word có HÌNH ảnh làm đáp án + bảng đáp án cuối (giống file thật của giáo viên)
  const W2='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"';
  const pr=(t)=>`<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`, im=(rid)=>`<w:p><w:r><w:drawing><wp:inline><a:graphic><a:graphicData><a:pic><a:blipFill><a:blip r:embed="${rid}"/></a:blipFill></a:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  const body=pr('Câu 151: Cho đoạn mã:')+['a.','b.','c.','d.'].map((l,i)=>pr(l)+im('rId'+(i+10))).join('')+`<w:tbl><w:tr><w:tc>${pr('151')}</w:tc><w:tc>${pr('C')}</w:tc></w:tr><w:tr><w:tc>${pr('152')}</w:tc><w:tc>${pr('A')}</w:tc></w:tr><w:tr><w:tc>${pr('153')}</w:tc><w:tc>${pr('B')}</w:tc></w:tr></w:tbl>`;
  const png=(b)=>new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,31,21,196,137,0,0,0,10,73,68,65,84,120,156,99,0,1,0,0,5,0,1,13,10,45,180,0,0,0,0,73,69,78,68,174,66,96,130].map((v,i)=>i===60?b:v));
  const rels=['rId10','rId11','rId12','rId13'].map((r,i)=>`<Relationship Id="${r}" Type="x/image" Target="media/image${i+1}.png"/>`).join('');
  const zip=makeZip([{name:'word/document.xml',data:new TextEncoder().encode(`<?xml version="1.0"?><w:document ${W2}><w:body>${body}</w:body></w:document>`)},{name:'word/_rels/document.xml.rels',data:new TextEncoder().encode(`<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels}</Relationships>`)},...[1,2,3,4].map((i)=>({name:`word/media/image${i}.png`,data:png(i*10)}))]);
  const { text, images } = await docxToDoc(zip); const r=L.parseQuestionText(text); n++;
  assert.equal(Object.keys(images).length,4,'đọc được 4 ảnh'); assert.equal(r.questions.length,1); assert.equal(r.warnings.length,0,r.warnings.join('|'));
  const q=r.questions[0]; assert.equal(q.ans,'C','đáp án lấy từ bảng ở cuối'); assert.ok(q.A.startsWith('![](img:i')&&q.D.startsWith('![](img:i')&&new Set([q.A,q.B,q.C,q.D]).size===4); assert.ok(L.isValidQuestion(q)); console.log('ok Word có ảnh đáp án + bảng đáp án cuối');
}

// ---- Đợt nâng cấp: đáp án nhanh, công thức, xuất Word có ảnh ----
t('nhập đáp án nhanh: chuỗi theo thứ tự, theo số câu, theo số câu gốc',()=>{
  const qs=[{srcNo:151},{srcNo:152},{srcNo:153},{srcNo:154}];
  let r=L.parseAnswerString('c d b a',qs); assert.equal(r.mode,'seq'); assert.deepEqual(r.map,{0:'C',1:'D',2:'B',3:'A'});
  r=L.parseAnswerString('CDBAAB',qs); assert.equal(r.total,6); assert.equal(Object.keys(r.map).length,4,'thừa đáp án thì bỏ phần dư');
  r=L.parseAnswerString('151.C 153:A',qs); assert.equal(r.mode,'num'); assert.deepEqual(r.map,{0:'C',2:'A'},'khớp theo số câu gốc 151, 153');
  r=L.parseAnswerString('1 B\n2 D\n3 A',qs); assert.deepEqual(r.map,{0:'B',1:'D',2:'A'},'mỗi dòng một đáp án, theo số thứ tự');
  r=L.parseAnswerString('Đáp án: 1-A, 2-B',qs); assert.deepEqual(r.map,{0:'A',1:'B'});
});
t('công thức → chữ dễ đọc',()=>{
  assert.equal(L.latexToText('P=\\sqrt{1}*\\sqrt{n}'),'P=√1*√n'); assert.equal(L.latexToText('\\frac{a+b}{c}'),'(a+b)/c'); assert.equal(L.latexToText('{x}^{2}+{H}_{2}O'),'x²+H₂O'); assert.equal(L.latexToText('x\\le 5'),'x≤5');
  assert.equal(L.plainText('Tính $\\frac{1}{2}$ ![200](img:ab) và $x^2$'),'Tính 1/2 [hình] và x²');
});
{ const { latexToOmml, buildQuestionsDocx } = await import('../js/docx.js'); const { docxToDoc } = await import('../js/docxread.js');
  n++; const o=latexToOmml('\\frac{a}{b}+\\sqrt{x}+x^{2}+{y}_{1}+\\sum_{i=1}^{n}i+\\left(a+b\\right)');
  for (const tag of ['<m:f>','<m:rad>','<m:sSup>','<m:sSub>','<m:nary>','<m:d>']) assert.ok(o.includes(tag),'thiếu '+tag);
  const png=new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,2,0,0,0,2,8,6,0,0,0,114,182,13,36,0,0,0,10,73,68,65,84,120,156,99,96,0,0,0,2,0,1,226,33,188,51,0,0,0,0,73,69,78,68,174,66,96,130]);
  const qs=[{id:'a',q:'Cho $\\frac{1}{2}$ và ![120](img:iAA)',A:'![](img:iAA)',B:'$x^{2}$',C:'',D:'',ans:'A',exp:''}];
  const out=buildQuestionsDocx('T',qs,{images:{iAA:{ext:'png',data:png,w:2,h:2}}}); const back=await docxToDoc(out); const r=L.parseQuestionText(back.text);
  assert.equal(Object.keys(back.images).length,1,'ảnh được nhúng và đọc lại'); assert.equal(r.questions.length,1); assert.equal(r.questions[0].ans,'A'); assert.ok(r.questions[0].q.includes('\\frac{1}{2}'),r.questions[0].q); { const w = +(r.questions[0].q.match(/!\[(\d+)\]\(img:/) || [])[1]; assert.ok(w >= 95 && w <= 110, 'giữ cỡ ảnh (thu nhỏ còn ~85%): ' + w); }
  const t2=await docxToDoc(buildQuestionsDocx('T',qs,{images:{iAA:{ext:'png',data:png,w:2,h:2}},mathText:true})); assert.ok(!t2.text.includes('\\frac')&&t2.text.includes('1/2'),'mathText: công thức viết bằng chữ');
  console.log('ok xuất Word: ảnh + công thức (OMML) → đọc lại');
}
t('phát hiện câu trùng: ảnh khác nhau không bị coi là trùng',()=>{
  const q=(a)=>({q:'Cho đoạn mã:',A:`![310](img:${a})`,B:'![](img:zz)',C:'',D:''});
  assert.equal(L.dupKey(q('i1')),L.dupKey({...q('i1'),A:'![200](img:i1)'}),'cùng ảnh, khác cỡ → trùng'); assert.notEqual(L.dupKey(q('i1')),L.dupKey(q('i2')),'ảnh khác → không trùng');
  assert.equal(L.dupKey({q:'Thủ  đô?',A:'Hà Nội'}),L.dupKey({q:'thủ đô?',A:'hà nội'}),'bỏ qua hoa/thường, khoảng trắng');
});
console.log('TẤT CẢ',n,'nhóm test đạt');
t('trang in PDF: bố cục gọn, đủ dạng câu, bảng đáp án',()=>{
  const qs=[{id:'a',q:'2+2?',A:'3',B:'4',C:'5',D:'6',ans:'B',exp:''},{id:'c',type:'fill',q:'Từ?',ans:'const',exp:''},{id:'d',type:'num',q:'π?',ans:'3.14',tol:0.01,exp:''},{id:'e',q:'Dài?',A:'một đáp án rất rất dài dòng thật là dài để chiếm cả hàng',B:'khác nữa cũng dài không kém gì đáp án trước',ans:'A',exp:''}];
  const h=L.questionsToPrintHtml('Đề',qs,{withAnswers:true,cols:2});
  assert.ok(h.includes('class="opts c4"'),'đáp án ngắn xếp 4 cột'); assert.ok(h.includes('class="opts c1"'),'đáp án dài xếp 1 cột'); assert.ok(h.includes('[Điền từ]')&&h.includes('[Điền số]'),'nhãn dạng câu');
  assert.ok(h.includes('BẢNG ĐÁP ÁN')&&h.includes('column-count:2'),'bảng đáp án + 2 cột'); assert.ok(!L.questionsToPrintHtml('Đề',qs,{withAnswers:false}).includes('BẢNG ĐÁP ÁN'),'đề không đáp án không có bảng đáp án');
  assert.equal(L.optCols(qs[0]),4); const w12={A:'aaaaaaaaaaaa',B:'bbbbbbbbbbbb',C:'cccccccccccc',D:'dddddddddddd'}; assert.equal(L.optCols(w12),4); assert.equal(L.optCols(w12,300),2,'cột hẹp → ít đáp án mỗi hàng'); assert.equal(L.optCols({A:'a\nb',B:'c'}),1);
});
