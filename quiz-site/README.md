# Luyện Thi — website thi trắc nghiệm kiểu Azota (GitHub Pages + Firebase)

Giao diện tiếng Việt, có **chế độ sáng/tối**, chạy tốt trên điện thoại và máy tính.
Chạy hoàn toàn trên **GitHub Pages (miễn phí)**; đăng nhập và lưu dữ liệu bằng **Firebase (gói Spark miễn phí)**.
Không cần máy chủ, không cần cài Node, không cần build: chỉ cần tải file lên GitHub.

---

## 0. Trả lời thẳng: dự án có khả thi trên GitHub không?

- **Có**, với kiến trúc *web tĩnh + Firebase* (đúng như yêu cầu đầu tiên của bạn).
- **Không**, nếu dùng bộ công nghệ ở yêu cầu thứ hai (Next.js API Routes, Prisma, PostgreSQL, NextAuth). GitHub Pages **chỉ phục vụ file tĩnh**, không chạy được máy chủ Node, API hay cơ sở dữ liệu. Muốn chạy những thứ đó phải thuê hosting (Vercel/Render/…).
- Vì vậy mình **giữ nguyên các ý tưởng hay** của yêu cầu thứ hai (KaTeX, ma trận câu hỏi, đồng hồ đếm ngược, tự lưu bài, màu indigo, xác nhận nộp bài…) nhưng **viết lại bằng HTML/JS thuần + Firebase** để chạy được trên GitHub Pages.

---

## 1. Cài đặt từng bước (khoảng 20–30 phút)

### Bước 1 — Tạo dự án Firebase
1. Vào https://console.firebase.google.com → đăng nhập Google → **Add project** → đặt tên (vd `luyenthi`) → tắt Google Analytics → **Create**.
2. Trang tổng quan, bấm biểu tượng **`</>` (Web)** → đặt tên app → **Register app**. Firebase hiện đoạn `firebaseConfig = {...}` → **giữ trang này** để dùng ở Bước 2.
3. Menu trái **Build → Authentication → Get started → Sign-in method**, bật:
   - **Email/Password** (bắt buộc — tài khoản dùng tên đăng nhập cũng chạy qua mục này)
   - **Google** (nếu muốn đăng nhập Google; chọn email hỗ trợ)
   - **Anonymous** (chỉ khi muốn chế độ khách)
4. Menu trái **Build → Firestore Database → Create database** → chọn vị trí gần bạn (vd `asia-southeast1`) → **Production mode** → Create.
5. Trong Firestore, mở tab **Rules** → xóa hết nội dung cũ → dán toàn bộ file **`firestore.rules`** → **Publish**.

### Bước 2 — Dán cấu hình vào website
Mở file **`js/config.js`**, thay các giá trị trong `firebaseConfig` bằng giá trị Firebase vừa hiện ra (apiKey, authDomain, projectId, …).
> Các giá trị này không phải mật khẩu; ai cũng thấy được trong mã web. Bảo mật nằm ở **Rules** của Bước 1.

### Bước 3 — Đưa lên GitHub Pages
1. Vào https://github.com → **New repository** → đặt tên (vd `luyenthi`) → **Public** → Create.
2. Bấm **uploading an existing file** → kéo thả **toàn bộ nội dung thư mục dự án** (gồm `index.html`, thư mục `css`, `js`, `firestore.rules`, … giữ nguyên cấu trúc thư mục) → **Commit changes**.
3. **Settings → Pages** → mục *Build and deployment*: **Source = Deploy from a branch**, Branch = **main**, thư mục **/ (root)** → **Save**.
4. Đợi 1–2 phút, GitHub hiện địa chỉ: `https://TEN-BAN.github.io/luyenthi/`.

### Bước 4 — Cho phép tên miền GitHub đăng nhập
Firebase → **Authentication → Settings → Authorized domains → Add domain** → nhập `TEN-BAN.github.io` (chỉ phần tên miền, không có `https://` và không có `/luyenthi`).

### Bước 5 — Tạo tài khoản quản trị (giảng viên) đầu tiên
1. Mở website → **Đăng ký** bằng email của bạn.
2. Firebase → **Firestore Database → Data → collection `users`** → mở document của bạn (tìm theo email) → sửa trường **`role`** từ `user` thành **`admin`** → Update.
3. Tải lại website: thanh dưới/trên sẽ có mục **Quản trị**.
4. Vào **Quản trị → Cài đặt** để chọn cách học viên tạo tài khoản (mở / cần duyệt / đóng). Nếu muốn tự cấp tài khoản, chọn **Đóng**.

---

## 2. Cách dùng nhanh cho giảng viên

Menu bên trái chỉ có 4 mục: **Đề thi · Học viên · Kết quả · Cài đặt**.

1. **Học viên** → *Tạo lớp* (vd 12A1, 12A2) → *Thêm học viên* (hoặc *Hàng loạt*). Một học viên **có thể thuộc nhiều lớp**. Bấm vào một lớp để xem: danh sách học viên, các đề/thư mục đã giao cho lớp (bật/tắt bằng công tắc), và kết quả của lớp.
2. **Đề thi** → tạo thư mục (vd *Tin học*, *Toán 12*) → *Tạo đề mới*. **Bấm vào một đề** để thấy ngay ai đang làm, ai đã làm (điểm, thời gian), ai **chưa làm**, thống kê và xếp hạng. Trong đề có 3 tab:
   - **Kết quả** (mặc định).
   - **Câu hỏi**: thêm/sửa tại chỗ, *Nhập từ file* (Excel, Word, PDF, CSV, JSON, dán văn bản), *Tải file về* (Excel, Word .docx, PDF).
   - **Giao bài & cài đặt**: giao cho ai, loại đề (Luyện tập / Kiểm tra), thời gian, số câu bốc ngẫu nhiên, đảo câu hỏi và đáp án. Hẹn giờ, số lần làm, điểm đạt, ẩn đề nằm trong mục **Nâng cao**.
3. **Giao bài** có 4 cách: **Chưa giao** (nháp) · **Tất cả mọi người** · **Theo lớp** · **Theo học viên**. **Giao cả thư mục**: mở menu ba chấm của thư mục → *Giao bài*; mọi đề trong thư mục (kể cả đề thêm sau, thư mục con) đều được giao theo. Tick chọn nhiều đề/thư mục để giao một lúc. Đề mới tạo luôn là **Chưa giao**.
4. **Sao chép link** đề để gửi học viên qua Zalo. **Nhận xét**: mở bài của học viên và ghi nhận xét, học viên sẽ thấy.
5. **Kết quả** (menu): xem tất cả bài đang làm, lọc theo đề/lớp, xuất Excel, xóa bài để học viên làm lại.

**Phía học viên:** *Danh sách lớp* → bấm vào lớp → thư mục → đề → làm bài → kết quả. Luyện tập: chọn đáp án rồi bấm **Kiểm tra** mới hiện đúng/sai (tránh chạm nhầm); làm sai thì có nút **Ôn lại các câu sai**. Đề Kiểm tra: học viên đổi **Từng câu ⇄ Cả trang** ngay trong lúc làm bằng nút ở thanh phụ; dải **ô số câu** luôn nằm ở trên (xanh = đã làm, vàng = đánh dấu) để bấm nhảy tới câu bất kỳ. Thanh trên và thanh dưới luôn đứng yên, chỉ khung câu hỏi cuộn. Nút **＋ / －** chỉnh cỡ chữ ngay trên màn làm bài. Trang **Cài đặt**: đổi tên, giao diện tối, âm thanh, cỡ chữ, đổi mật khẩu.

### Định dạng file Excel
Cột: `STT | Mã câu | Câu hỏi | A | B | C | D | Đáp án | Giải thích`.
STT, Mã câu, Giải thích có thể bỏ trống. Câu chỉ có 2 đáp án (Đúng/Sai) cứ để trống C, D. Công thức đặt trong `$...$`. Có file mẫu **`mau-de-thi.xlsx`**. File Excel xuất ra từ hệ thống nhập lại được y nguyên.

### Nhập từ Word (.docx), PDF hoặc dán văn bản
Hệ thống đọc được đề soạn kiểu thường gặp của giáo viên (có nút **Tải Word mẫu** ngay trong cửa sổ nhập):
```
PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.      ← tiêu đề phần, tự bỏ qua
Câu 1. Đoạn mã sau in ra gì?
#include <iostream>                                      ← mã C++ tự được đóng khung, giữ nguyên thụt lề
int main() {
    cout << 5 - 3;
}
A. 2     B. 8                                            ← nhiều đáp án trên một dòng cũng được
C. a - b   D. Lỗi biên dịch
Lời giải: 5 - 3 = 2.                                    ← "Giải thích" hoặc "Lời giải" đều được
```
Cách báo đáp án đúng (chọn một trong ba):
1. **Gạch chân chữ cái đáp án đúng** trong Word (chỉ với file `.docx`; file Word do hệ thống xuất ra đã tự gạch chân).
2. Thêm dòng `Đáp án: D` sau câu hỏi.
3. Ghi bảng đáp án cuối đề, ví dụ `Đáp án: 1.A 2.B 3.C 4.D`.

**Đề có đáp án là ẢNH (ảnh chụp đoạn mã, công thức…)**: tải file `.docx` lên là web tự lấy các hình trong file và đưa vào đề (hình được nén gọn, lưu trong Firestore cùng đề). Đáp án đúng đọc từ **bảng "Câu | Đáp án" ở cuối file** (hoặc gạch chân, hoặc dòng "Đáp án: …"). Câu nào thiếu đáp án đúng hoặc chưa đủ 2 đáp án **vẫn được nhập**, có nhãn đỏ "Chưa hoàn chỉnh"; bấm nút **A / B / C / D** ngay trên câu để chọn đáp án đúng, hoặc bấm *Sửa*. Học viên chỉ làm các câu đã hoàn chỉnh. Lưu ý: ảnh chưa xuất ra file Word (hiện chữ "[hình]"); xuất PDF thì có ảnh. **Cần cập nhật luật Firestore** (file `firestore.rules`, dán lại rồi Publish) nếu bạn dùng chế độ khách với đề có ảnh.

**Dạng câu hỏi:** ngoài trắc nghiệm (tối đa 6 đáp án A–F) còn có **Đúng/Sai** (mỗi ý a–f chọn Đúng/Sai; điểm theo thang đề thi: đúng 1 ý 0,1 · 2 ý 0,25 · 3 ý 0,5 · 4 ý 1), **Điền từ** (nhiều đáp án chấp nhận, không phân biệt hoa/thường) và **Điền số** (có sai số cho phép, chấp nhận dấu phẩy thập phân). Chọn dạng ngay khi soạn câu; khi nhập bằng văn bản/Word hãy thêm nhãn `[Đúng/Sai]`, `[Điền từ]`, `[Điền số]` đầu câu và dòng `Đáp án: ĐSĐS` / `Đáp án: 12,5` / `Sai số: 0.01`; trong Excel dùng cột *Loại*, *Đáp án*, *Sai số*.

**Màn hình làm bài:** nút chỉ là biểu tượng; **Nộp bài nằm trong hộp thoại "Tổng hợp bài làm"** (bấm số câu ở thanh dưới), nộp phải qua 2 bước xác nhận nên khó bấm nhầm. Đổi *từng câu ⇄ cả trang* bằng 2 biểu tượng ở thanh trên. **Chặn xem lại đề:** nếu đề bị ẩn, xóa hoặc không còn giao cho học viên thì trang kết quả chỉ hiện điểm. **Ẩn đề không làm mất việc giao** (nút *Ẩn đề / Hiện đề lại* nhanh trong menu mỗi đề).

**Thiết bị đã đăng nhập:** trong *Cài đặt* có danh sách thiết bị đang đăng nhập; đăng xuất từng thiết bị hoặc tất cả thiết bị khác. Giáo viên có nút *Đăng xuất mọi thiết bị* ở trang học viên. (Đăng xuất mức ứng dụng: thiết bị bị đăng xuất sẽ thoát khi đang mở web hoặc ở lần mở tiếp theo. **Cần dán lại `firestore.rules` mới rồi Publish.**)

**Sắp xếp danh sách đề/thư mục:** ô chọn ở trang Đề thi (tên A→Z, Z→A, mới tạo, cũ nhất, mới sửa, nhiều câu nhất); số thứ tự trong tên được sắp đúng (Đề 2 trước Đề 10). **Tải file về:** chọn bố cục 1 hoặc 2 cột; đáp án ngắn tự xếp 2–4 cột, ảnh đáp án thu gọn vừa đọc — đề 50 câu có ảnh từ 50 trang còn khoảng 13–16 trang.

**Quản lý học viên hàng loạt:** ở *Học viên* có ô **Chọn tất cả** (hoặc tick từng người); sau khi chọn có các nút **Thêm vào lớp**, **Gỡ khỏi lớp**, **Duyệt/mở khóa**, **Khóa**, **Xóa tài khoản** (có thanh tiến trình %, tùy chọn xóa cả lịch sử làm bài). Lưu ý: tài khoản đăng nhập vẫn còn trong Firebase → Authentication; nếu muốn chặn hẳn hãy đặt đăng ký = Đóng hoặc xóa người dùng ở đó. Trang *Đề thi* và bộ chọn *Giao bài theo học viên* cũng có nút **Chọn tất cả**. **Ảnh đại diện**: học viên tự đổi ở *Cài đặt*; giáo viên đổi cho học viên ở trang chi tiết học viên (ảnh được cắt vuông và nén ~8KB). *Cần dán lại `firestore.rules` mới rồi Publish để học viên tự đổi được ảnh.*

**Nhập đáp án nhanh:** trong tab Câu hỏi bấm **Nhập đáp án nhanh**, dán `CDBAABC…` (theo thứ tự câu) hoặc `151.C 152.D…` (theo số câu); có xem trước số câu sẽ được gán. Mỗi câu cũng có nút A/B/C/D để chọn đáp án đúng ngay. **Tải file về**: Word (ảnh nhúng thật, công thức thành Equation của Word; có bản công thức dạng chữ), PDF (ảnh + công thức; công thức cần mạng để tải KaTeX, nếu không sẽ tự viết bằng chữ), Excel câu hỏi, và **Excel bảng đáp án**. Khi lưu/nhập/xóa có **thanh tiến trình %**.

**Sửa câu hỏi nâng cao (trong tab Câu hỏi):** bấm biểu tượng bút để sửa; trong form có nút **Chèn ảnh** cho từng ô (nội dung câu, đáp án A–D, giải thích), hoặc **dán ảnh chụp màn hình (Ctrl+V)** / kéo thả ảnh vào ô; bấm ✕ trên ảnh nhỏ để gỡ. Có **ô tìm kiếm** (không cần gõ dấu) và **bộ lọc** (chưa hoàn chỉnh, có hình ảnh, có đoạn mã, chưa có lời giải, câu trùng nhau, theo đáp án đúng A/B/C/D). **Sắp xếp & đánh số**: số thứ tự câu tự cập nhật theo vị trí; có thể sắp theo số câu gốc trong file (vd Câu 151…), xáo trộn, hoặc đảo ngược; mỗi câu có nút **chuyển tới vị trí số…** và **nhân bản**. Khi nhập có thể **chọn nhiều file cùng lúc** hoặc kéo thả file vào ô nhập.

**Logo:** thay file `img/logo.png` (logo đầy đủ), `img/logo-icon.png` (chỉ biểu tượng, vuông) và `img/favicon-64.png` / `img/apple-touch-icon.png` (icon tab trình duyệt) bằng ảnh của bạn, giữ nguyên tên file.

**Công thức Toán (Word Equation)**: khi tải file `.docx` lên, công thức Word (căn bậc hai √, phân số, mũ, chỉ số, tổng Σ, tích phân…) được đổi tự động sang công thức hiển thị đẹp. Nhãn đáp án đứng một mình trên dòng rồi đến nội dung nhiều dòng (kiểu `A.` xuống dòng `float P = 1;`…) và đáp án trình bày trong bảng nhiều cột đều đọc được; thụt lề của đoạn mã trong Word được giữ. Với đề **dán văn bản**: số câu trong bảng "ĐÁP ÁN" (vd `252. D`) được khớp theo số câu thật trong đề.

Mẹo cho đề có mã nguồn (C++…): để nguyên thụt lề, hoặc tự bọc mã trong dòng ``` ở đầu và cuối đoạn mã. Ký tự đặc biệt (< > & { } [ ] ≤ ≥ −) hiển thị đúng. Chữ nghiêng/in đậm/chỉ số trên-dưới từ Word được đổi thành văn bản thường (x² , H₂O); dấu tiếng Việt dạng tổ hợp và chữ toán học nghiêng (𝑥) được chuẩn hóa.

Không báo đáp án thì câu đó bị bỏ qua và hệ thống liệt kê lỗi để bạn sửa. File PDF **không lưu được gạch chân** nên cần dòng "Đáp án: …". File `.doc` cũ: hãy Lưu thành `.docx`. Công thức Equation/ảnh trong Word không nhập được (hãy gõ dạng `$x^2$`).

---

## 3. Giới hạn thật của giải pháp (đọc kỹ)

**Bảo mật / thi nghiêm túc**
- Chấm điểm chạy **ngay trong trình duyệt** và đáp án nằm trong dữ liệu mà học viên tải về. Người biết kỹ thuật có thể xem đáp án hoặc sửa điểm. Hệ thống phù hợp **luyện tập, kiểm tra nội bộ**, **không phù hợp thi nghiêm túc/có điểm quan trọng**.
- “Khóa xem lại”, “ẩn đề”, “giao theo lớp”, giới hạn số lần, hẹn giờ mở/đóng… là **ràng buộc ở giao diện**; người rành kỹ thuật vẫn có thể vượt qua. Muốn chặn thật cần máy chủ (Firebase Cloud Functions — phải bật gói Blaze trả phí).
- Đồng hồ đếm ngược dùng đồng hồ của máy học viên.

**Tài khoản**
- Trình duyệt **không thể** đổi email hoặc mật khẩu của người khác. Cách xử lý trong hệ thống:
  - *Đổi mật khẩu hộ*: chỉ làm được với tài khoản **do bạn cấp** và **học viên chưa tự đổi**. Để làm được điều này, hệ thống lưu mật khẩu cấp ban đầu trong collection `userSecrets` (chỉ admin đọc được, **dạng chữ thường, không mã hóa**). Khi học viên tự đổi mật khẩu thì bản lưu bị xóa.
  - Tài khoản có email: dùng **Gửi mail đặt lại mật khẩu**.
  - Tài khoản *tên đăng nhập* mà học viên đã tự đổi rồi quên mật khẩu: **không khôi phục được** → tạo tài khoản mới.
  - **Đổi email của tài khoản không làm được** → tạo tài khoản mới và xóa hồ sơ cũ.
  - **Xóa hồ sơ** chỉ xóa dữ liệu trong Firestore; tài khoản đăng nhập vẫn còn trong Firebase → xóa tay ở *Authentication → Users*.
- Đăng nhập Google bằng cửa sổ bật lên đôi khi bị chặn trong trình duyệt tích hợp của Zalo/Facebook/Messenger; hãy mở bằng Chrome/Safari.

**Gói miễn phí Firebase (Spark) — số liệu có thể thay đổi, hãy kiểm tra trang giá của Firebase**
- Khoảng 50.000 lượt đọc và 20.000 lượt ghi mỗi ngày, 1 GB lưu trữ. Mỗi lần học viên chọn đáp án là 1 lượt ghi (để lưu tiến trình và cho admin xem thời gian thực).
- Ước lượng: lớp 30–50 học viên, mỗi người làm vài đề/ngày thì còn rất dư. Nhiều trăm học viên làm cùng lúc có thể chạm trần ngày.
- Mỗi đề lưu trong **một tài liệu tối đa ~1 MB** (khoảng 1.000–2.000 câu tùy độ dài). Đề lớn hơn hãy tách nhỏ.

**Trạng thái trực tuyến**
- Có độ trễ: máy học viên báo “còn hoạt động” mỗi 20 giây khi đang làm bài, mỗi 60 giây khi chỉ mở trang. Trang Học viên không tự cập nhật liên tục (để tiết kiệm lượt đọc) — bấm nút làm mới.
- Học viên đóng trình duyệt giữa chừng: bài vẫn lưu, hiện “ngoại tuyến”; khi họ quay lại thì làm tiếp được. Nếu quá giờ, bài tự nộp khi họ mở lại.

**Khác**
- Xuất Word tạo file **.doc** (định dạng HTML mà Word mở được; Word có thể hiện cảnh báo nhỏ). Nhập Word đọc **.docx** (qua thư viện mammoth) và đọc theo mẫu “Câu 1 / A. / Đáp án:”; bảng biểu, hình ảnh trong Word **không** được nhập.
- Đáp án được đảo thứ tự thì phần giải thích **không nên** viết kiểu “đáp án A đúng vì…”, hãy viết nội dung.
- Website cần mạng để tải thư viện (Firebase, KaTeX, Excel, Word) từ CDN.
- Sao lưu không gồm tài khoản đăng nhập và mật khẩu.

---

## 4. Những gì đã và chưa được kiểm tra

**Đã kiểm tra tự động (chạy được: `node tests/lib.test.mjs`)**: đọc/ghi câu hỏi từ Excel-JSON-văn bản Word (kể cả xuất rồi nhập lại), kiểm tra lỗi dữ liệu, trùng mã câu, đảo thứ tự, chấm điểm, quyền xem đề theo lớp/học viên/ẩn, lịch mở-đóng, số lần làm, thống kê (trung bình, phân bố, tỷ lệ đạt, xếp hạng, câu sai nhiều nhất), tên đăng nhập → email, định dạng ngày giờ; file `mau-de-thi.xlsx` đọc đúng. Toàn bộ file JS qua kiểm tra cú pháp; mọi import/export khớp nhau.

**CHƯA kiểm tra được (môi trường mình không có trình duyệt thật, không có mạng, không có Firebase của bạn):**
giao diện thực tế trên điện thoại/máy tính, đăng nhập thật (email, Google, khách), ghi/đọc Firestore thật, Firestore Rules, tải thư viện từ CDN, âm thanh, xuất/nhập file Excel-Word trong trình duyệt, đồng bộ thời gian thực. Rất có thể còn lỗi nhỏ ở những phần này — **hãy chạy bảng kiểm tra bên dưới ngay sau khi cài** và gửi lại cho mình thông báo lỗi (nhấn F12 → tab *Console*, chụp màn hình dòng chữ đỏ) để mình sửa.

### Bảng kiểm tra 15 phút sau khi cài
1. Mở web: thấy màn hình đăng nhập; bấm nút mặt trăng/mặt trời đổi sáng-tối.
2. Đăng ký → đặt `role=admin` → có mục Quản trị.
3. Tạo lớp, tạo tài khoản học viên bằng tên đăng nhập (vd `hs001`).
4. Tạo đề, nhập `mau-de-thi.xlsx`, kiểm tra công thức hiện đẹp, bấm **Xuất Excel** rồi nhập lại thử.
5. Giao đề cho lớp; đăng nhập `hs001` (cửa sổ ẩn danh/điện thoại) → thấy đề.
6. Làm thử đủ 3 dạng (đổi dạng ở tab Cài đặt); thử đánh dấu, nộp có câu chưa làm, hết giờ tự nộp (đặt 1 phút).
7. Trong lúc học viên làm: mở **Quản trị → Đang làm bài** thấy tiến độ cập nhật.
8. Bật “Khóa xem lại” → học viên chỉ xem điểm. Bật “Ẩn đề” → đề biến khỏi danh sách nhưng lịch sử còn.
9. **Sao lưu** tải file, thử **Khôi phục**.

---

## 5. Đề xuất bổ sung (chưa làm)
- Hình ảnh trong câu hỏi (cần Firebase Storage hoặc dán link ảnh).
- Nhiều đáp án đúng, câu điền khuyết, tự luận chấm tay.
- Ngân hàng câu hỏi và ra đề ngẫu nhiên từ nhiều chương.
- Thông báo (email/Zalo) khi giao đề mới.
- Chấm điểm phía máy chủ bằng Cloud Functions (cần gói Blaze) để chống gian lận thật.
- Xuất Word chuẩn .docx.

---

## 6. Cấu trúc thư mục
```
index.html          Trang duy nhất (nạp thư viện từ CDN)
css/style.css       Giao diện, màu sáng/tối
js/config.js        ← DÁN CẤU HÌNH FIREBASE VÀO ĐÂY
js/app.js           Khởi động, đăng nhập, điều hướng
js/auth.js          Đăng nhập / đăng ký / chờ duyệt
js/student.js       Trang chủ, bắt đầu làm đề, lịch sử, tài khoản
js/exam.js          Giao diện làm bài (3 dạng) + kết quả & xem lại
js/admin*.js        Quản trị: đề, lớp, học viên, thống kê, cài đặt, sao lưu
js/lib.js           Logic thuần (đã có test)
firestore.rules     Luật bảo mật Firestore (dán vào Firebase)
mau-de-thi.xlsx     File Excel mẫu
tests/              Kiểm thử tự động cho lib.js
```
