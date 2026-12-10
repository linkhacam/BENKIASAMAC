# Beyond the Desert — triển khai

## Có trong gói
- `index.html`: giao diện website + giao diện Admin.
- `worker.js`: backend xác thực và Publish lên GitHub.

## Repository
- Owner: `linkhacam`
- Repo: `BENKIASAMAC`
- Branch: `main`
- Site origin: `https://linkhacam.github.io`

## 1. Thay index.html
1. Mở https://github.com/linkhacam/BENKIASAMAC
2. Chọn `Add file` → `Upload files`.
3. Tải `index.html` trong gói này lên, ghi đè file `index.html` cũ.
4. Commit changes vào `main`.
5. Chờ GitHub Pages cập nhật.

## 2. Tạo Worker
1. Đăng nhập Cloudflare → Workers & Pages → Create → Create Worker.
2. Đặt tên `beyond-the-desert-admin`, Deploy.
3. Mở Edit code, thay toàn bộ bằng nội dung `worker.js`, Save and Deploy.
4. Mở Settings → Variables and Secrets, thêm Variables:
   - `ADMIN_EMAIL` = `benkiasamac@gmail.com`
   - `GITHUB_OWNER` = `linkhacam`
   - `GITHUB_REPO` = `BENKIASAMAC`
   - `GITHUB_BRANCH` = `main`
   - `SITE_ORIGIN` = `https://linkhacam.github.io`
5. Thêm Secrets:
   - `GITHUB_TOKEN`: fine-grained GitHub PAT chỉ cấp quyền Contents: Read and write cho repo BENKIASAMAC.
   - `SESSION_SECRET`: chuỗi ngẫu nhiên dài ít nhất 32 bytes.
   - `ADMIN_PASSWORD_HASH`: tạo theo hướng dẫn bên dưới.
6. Lưu lại và Deploy.

## 3. Tạo ADMIN_PASSWORD_HASH
Mở trình duyệt Chrome/Edge trên máy tính, nhấn F12 → Console, dán đoạn sau, thay `MAT_KHAU_MOI` bằng mật khẩu mạnh, rồi Enter. Chỉ lưu lại kết quả salt:hash để nhập vào Cloudflare Secret. Không gửi mật khẩu cho ai.

```js
(async()=>{const p="MAT_KHAU_MOI",s=crypto.getRandomValues(new Uint8Array(16));const k=await crypto.subtle.importKey("raw",new TextEncoder().encode(p),"PBKDF2",false,["deriveBits"]);const h=await crypto.subtle.deriveBits({name:"PBKDF2",salt:s,iterations:310000,hash:"SHA-256"},k,256);const x=b=>[...b].map(v=>v.toString(16).padStart(2,"0")).join("");console.log(x(s)+":"+x(new Uint8Array(h)))})()
```

## 4. Kết nối index.html với Worker
Sau khi Deploy Worker, copy địa chỉ dạng `https://ten-worker.ten-tai-khoan.workers.dev`.
Mở `index.html` trong GitHub → Edit, tìm dòng:
`const API = "https://YOUR-WORKER.workers.dev";`
thay bằng URL Worker thật, commit.

## 5. Đăng nhập
Mở website, chọn `Owner access` ở cuối trang, nhập:
- Email: `benkiasamac@gmail.com`
- Mật khẩu: mật khẩu bạn vừa tự tạo.

## Lưu ý quan trọng / phạm vi hiện tại
- Không có public sign-up.
- Worker kiểm tra email/mật khẩu và giữ GitHub token ở Secrets, không đưa token vào HTML.
- Bản starter hiện hỗ trợ chỉnh hero, thêm/xóa hồ sơ nhân vật/quái vật/lịch sử, lưu nháp tạm trong phiên và Publish JSON.
- Chưa triển khai trình crop ảnh, upload ảnh trực tiếp, chỉnh sửa/xóa từng bản ghi đã có, phục hồi phiên bản bằng giao diện, hay quản lý layout/font/nav. Lịch sử commit hiện được liệt kê; việc khôi phục phiên bản vẫn cần thêm endpoint/UI.
- Không dùng dữ liệu nháp trình duyệt làm bản sao lưu. Publish để ghi vào GitHub.
- Trước khi tạo token, bật 2FA GitHub và chỉ cấp quyền đúng repository.
