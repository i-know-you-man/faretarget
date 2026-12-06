# FareTarget Blog Image Generation Brief (สำหรับ AI)

ใช้เอกสารนี้เป็นบรีฟมาตรฐานเวลาสั่ง AI สร้างรูปภาพประกอบบทความบนเว็บไซต์ **FareTarget (faretarget.com)** เพื่อให้ได้ภาพที่สวยคมชัด โหลดไว เป็นมิตรต่อ SEO และสอดคล้องกับเลย์เอาต์ของเว็บ

---

## 1. ขนาดและสัดส่วนภาพ (Dimensions & Aspect Ratio)

| ตำแหน่งใช้งาน | สัดส่วน (Aspect Ratio) | ขนาดแนะนำ (px) | หมายเหตุ |
| :--- | :---: | :---: | :--- |
| **รูปปกบทความ (Cover / Featured Image)** | `1.91:1` หรือ `16:9` | `1200 × 630` หรือ `1200 × 675` | ใช้เป็น `og:image` เวลาแชร์ลง Facebook / LINE และติด Google Discover |
| **รูปแทรกในเนื้อหา (Inline Blog Image)** | `16:9` | `1200 × 675` | พอดีกับคอลัมน์บทความ อ่านลื่นทั้งมือถือและคอมฯ ไม่กินความสูงจอมากเกินไป |
| **รูปแผนภาพ / เปรียบเทียบ (เฉพาะจุด)** | `4:3` หรือ `1:1` | `1200 × 900` หรือ `1080 × 1080` | ใช้เฉพาะจุดที่ต้องการพื้นที่แนวตั้งเพื่อแสดงข้อมูลเทียบหรือแผนผัง |

> **กฎความกว้างขั้นต่ำ:** รูปบทความทุกใบต้องกว้าง **อย่างน้อย `1200 px`** เพื่อให้ผ่านเกณฑ์ Google Discover

---

## 2. มาตรฐานไฟล์และความเร็วเว็บ (Core Web Vitals)

- **นามสกุลไฟล์:** แนะนำ **WebP** (หรือ JPEG คุณภาพ `80–85%`)
- **ขนาดไฟล์เป้าหมาย:** ไม่เกิน **100–200 KB ต่อรูป** เพื่อไม่ให้คะแนน LCP / PageSpeed ตก
- **ห้ามใส่ตัวอักษรในรูป AI (`NO TEXT`):**
  - ห้ามเจนตัวอักษรภาษาไทย ภาษาอังกฤษ ตัวเลข โลโก้ หรือลายน้ำลงในรูปภาพที่ AI สร้าง
  - ให้ใช้ภาพถ่าย/ภาพประกอบสถานที่และบรรยากาศล้วนๆ แล้วใส่คำอธิบายใน **Alt Text** และ **Caption** ใต้รูปแทน

---

## 3. สไตล์ภาพและโทนสี (Visual & Brand Direction)

- **สไตล์:** ภาพถ่ายท่องเที่ยวสไตล์ Editorial / Lifestyle ที่สมจริง แสงธรรมชาติ สดใส น่าเดินทาง (ไม่ใช้ภาพการ์ตูนจัดๆ หรือภาพที่ดูปลอมเกินจริง)
- **องค์ประกอบที่แนะนำ:**
  - มุมหน้าต่างเครื่องบินมองเห็นวิวเมือง/ท้องฟ้าช่วง Golden Hour
  - บรรยากาศสนามบินทันสมัย, รถไฟเข้าเมือง, ย่านท่องเที่ยวแลนด์มาร์กของจุดหมายปลายทางนั้นๆ
- **จุดโฟกัส:** วางจุดเด่นของภาพให้อยู่กึ่งกลาง (Center-safe) เผื่อระบบครอปขอบบน-ล่างในหน้าการ์ดรวมบทความ

---

## 4. แนวทางเขียน Alt Text & Caption สำหรับ SEO

- **Alt Text (ภาษาไทย):** อธิบายสิ่งที่อยู่ในภาพ + คีย์เวิร์ดเส้นทาง/เมืองแบบเป็นธรรมชาติ (ความยาว ~60–120 ตัวอักษร)
  - *ตัวอย่างดี:* `วิวโตเกียวทาวเวอร์ยามเย็น จุดหมายยอดนิยมสำหรับคนจองตั๋วเครื่องบินกรุงเทพไปโตเกียว`
  - *ตัวอย่างไม่ดี:* `รูป1` หรือ `โตเกียว`
- **ชื่อไฟล์ (Filename):** ใช้ภาษาอังกฤษตัวพิมพ์เล็กคั่นด้วยขีดกลาง เช่น `bangkok-to-tokyo-cover-2026.webp`, `narita-skyliner-airport-train.webp`

---

## 5. ตัวอย่าง Prompt สำหรับสั่ง AI สร้างรูป

### A. Prompt รูปปกบทความ (`16:9` / `1200×675`)
```text
Editorial travel photography of [DESTINATION_LANDMARK, e.g., Tokyo skyline with Mount Fuji at golden hour], crisp natural lighting, vibrant yet realistic colors, wide landscape composition, shallow depth of field, high-resolution DSLR photo style, inspiring wanderlust mood. Strictly NO text, NO words, NO letters, NO watermarks, NO logos. --ar 16:9
```

### B. Prompt รูปแทรกในบทความ — บรรยากาศการเดินทาง/สนามบิน (`16:9` / `1200×675`)
```text
Modern commercial airplane wing view above soft golden clouds at sunrise, clean window frame perspective, cinematic natural light, realistic travel photography, sharp details. Strictly NO text, NO letters, NO watermarks. --ar 16:9
```

### C. Prompt รูปแทรกในบทความ — การเดินทางเข้าเมือง / รถไฟ (`16:9` / `1200×675`)
```text
Clean modern airport express train arriving at a bright contemporary station in [CITY_NAME], travelers with carry-on luggage in soft motion, realistic editorial photography, crisp daylight. Strictly NO text, NO signage words, NO logos, NO watermarks. --ar 16:9
```
