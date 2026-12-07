---
description: อ่านสเปกจาก CURRENT_TASK.md สรุปแผนขออนุมัติก่อนแก้โค้ด และอัปเดต HANDOFF.md เมื่อเสร็จงาน (รองรับ Approve & Deploy)
---

1. อ่านไฟล์ `.agent-tasks/HANDOFF.md` และ `.agent-tasks/CURRENT_TASK.md`
2. ตรวจสอบหมวดหมู่ (Domain) ใน `CURRENT_TASK.md` แล้วอ่านไฟล์ Context ย่อยที่เกี่ยวข้องใน `.agent-tasks/context/`
3. **หยุดรอการยืนยัน (ห้ามแก้ไฟล์ใดๆ ก่อน):** สรุปความเข้าใจ แผนการทำงาน รายชื่อไฟล์โค้ดที่จะแก้ และรายชื่อไฟล์ `.md` ที่จะอัปเดต มาให้ฉันตรวจและอนุมัติก่อนทุกครั้ง
4. เมื่อฉันยืนยันแล้ว ให้ลงมือแก้ไขเฉพาะไฟล์ที่ระบุใน `Target Files` เท่านั้น ห้ามแตะส่วนที่อยู่ใน `Do Not Touch`
5. ตรวจสอบความถูกต้องตามเกณฑ์ใน `Verification` (เช่น รัน `npm run typecheck`, `npm run lint` (ถ้ามี) และ `npm run build`) — **หากคำสั่งตรวจสอบใดไม่ผ่าน ให้หยุดทันทีและแจ้งข้อผิดพลาด**
6. เมื่อเสร็จสมบูรณ์ ให้อัปเดตข้อมูลล่าสุดลงในไฟล์ Context หมวดที่เกี่ยวข้อง และเพิ่มบรรทัดสรุปสั้นๆ ใน `.agent-tasks/HANDOFF.md`
7. **กฎเหล็กเรื่อง Git และ Cloudflare Deploy (พร้อมทางลัด `Approve & Deploy`):**
   - **โหมดปกติ (อนุมัติทั่วไป):** ห้ามรัน `git commit`, `git push`, หรือ `npm run deploy` โดยอัตโนมัติ ให้หยุดรอการตรวจงานจนกว่าฉันจะพิมพ์ยืนยัน `"Deploy ได้เลย"`
   - **ทางลัดอัตโนมัติ (`Approve & Deploy` / `Approve, Backup & Deploy`):** หากฉันอนุมัติด้วยข้อความที่มี `"Approve & Deploy"` หรือ `"Approve, Backup & Deploy"` ให้ดำเนินการต่อเนื่องอัตโนมัติในรอบเดียว:
     1. รันตรวจสอบ Typecheck / Lint / `npm run build` ให้ผ่าน 0 errors (หากไม่ผ่านให้หยุดทันทีและรายงาน error ห้าม deploy)
     2. **(เฉพาะกรณีมี `Backup`):** ตรวจสอบ `git status` ยืนยันว่าไม่มีไฟล์ `.env` / secret ปนเปื้อน จากนั้นรัน `git add .`, `git commit -m "[สรุปสเปก]"`, และ `git push` ไปยัง GitHub
     3. รัน `npm run deploy` (OpenNext Cloudflare build & deploy) จนเสร็จสมบูรณ์และรายงานผล Deployment URL + Version ID
