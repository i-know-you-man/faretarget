import type { Metadata } from "next";
import Link from "next/link";
import { BrandIcon } from "@/components/BrandIcons";
import { LegalShell } from "@/components/LegalShell";
import { TrackedLineOaLink } from "@/components/TrackedLinks";

export const metadata: Metadata = {
  title: "เกี่ยวกับ FareTarget (About)",
  description:
    "รู้จัก FareTarget (faretarget.com) เครื่องมือสแกนราคาตั๋วเครื่องบินหลายเมือง เทียบวันเดินทาง ±3 วัน แชร์ดีลเข้า LINE และคลังบทความการบินสำหรับนักเดินทางไทย",
  alternates: {
    canonical: "/about",
  },
};

export default function AboutPage() {
  return (
    <LegalShell title="เกี่ยวกับ FareTarget (About Us)">
      <p style={{ color: "#64748B", fontSize: "0.86rem" }}>ปรับปรุงล่าสุด: 30 พฤศจิกายน 2026</p>

      <p>
        <strong>FareTarget (faretarget.com)</strong> คือเครื่องมือช่วยค้นหาและเปรียบเทียบราคาตั๋วเครื่องบินหลายเมืองและหลายวันพร้อมกัน
        ออกแบบมาสำหรับนักเดินทางชาวไทยที่ต้องการเห็นภาพรวมราคาที่ดีที่สุดข้ามหลายสนามบิน (เช่น
        สุวรรณภูมิ <code>BKK</code> vs ดอนเมือง <code>DMK</code> หรือ นาริตะ <code>NRT</code> vs ฮาเนดะ <code>HND</code> vs คันไซ <code>KIX</code>)
        ในหน้าจอเดียว รองรับการใช้งานทั้งภาษาไทยและภาษาอังกฤษ (TH / EN)
      </p>

      <h2>ฟีเจอร์หลักของ FareTarget ในปัจจุบัน</h2>
      <ul>
        <li>
          <strong>สแกนหลายเส้นทางและหลายสนามบินพร้อมกัน (Multi-City Flight Radar):</strong>{" "}
          ค้นหาพร้อมกันได้สูงสุด 2 เส้นทาง (รวมสูงสุด 16 สนามบิน) รองรับการเลือกแบบสนามบินเดี่ยว กลุ่มเมืองหลัก (Metro)
          หรือค้นหาทุกฮับในประเทศปลายทางในคลิกเดียว
        </li>
        <li>
          <strong>สแกนวันเดินทางใกล้เคียง ±1 ถึง ±3 วัน:</strong>{" "}
          ช่วยตรวจจับวันที่ตั๋วราคาคุ้มที่สุดรอบวันเดินทางที่ต้องการ พร้อมตัวกรองเที่ยวบินตรง/ต่อเครื่อง และตัวกรองงบประมาณ
        </li>
        <li>
          <strong>เทียบความคุ้มค่าแบบจองรวมไป-กลับ vs ซื้อแยกขา:</strong>{" "}
          แสดงราคาอ้างอิงเทียบทั้งรูปแบบ Round-trip และ One-way เพื่อช่วยให้เลือกวิธีจองที่ประหยัดกว่า
        </li>
        <li>
          <strong>รองรับ 6 สกุลเงิน (THB, USD, CNY, JPY, EUR, SGD):</strong>{" "}
          แสดงราคาประมาณการในสกุลเงินที่คุณคุ้นเคยพร้อมอัปเดตอัตราแลกเปลี่ยนอ้างอิงอัตโนมัติ
        </li>
        <li>
          <strong>เครื่องมือแชร์ดีลเข้า LINE, ลิงก์ดีลถาวร &amp; การ์ด Boarding Pass:</strong>{" "}
          สร้างลิงก์ดีลถาวร (<code>/d/...</code> พร้อมภาพพรีวิว OG Card), ข้อความสรุปดีลสำหรับส่งเข้ากลุ่มครอบครัว/เพื่อนทาง LINE
          และดาวน์โหลดการ์ดภาพ Boarding Pass PNG ได้ทันที
        </li>
        <li>
          <strong>บริการส่งดีลตั๋วราคาพิเศษทางอีเมล (Email Deal Alerts):</strong>{" "}
          เปิดให้ผู้สนใจสามารถฝากอีเมลไว้โดยสมัครใจเพื่อรับสรุปดีลตั๋วเครื่องบินราคาคุ้มค่าโดยไม่มีค่าใช้จ่าย (ยกเลิกได้ทุกเมื่อ)
        </li>
        <li>
          <strong>คลังบทความท่องเที่ยว นโยบายเข้าเมือง และคู่มือเส้นทาง (Travel Blog &amp; Route Guides):</strong>{" "}
          รวบรวมคู่มือเส้นทางยอดนิยม (<code>/flights/...</code>) และบทความวิเคราะห์ข่าวการบิน กฎเข้าเมืองดิจิทัล
          และสถิติราคาตั๋วในหมวด{" "}
          <Link href="/blog" style={{ color: "#0284C7", fontWeight: 600 }}>
            บทความ FareTarget
          </Link>{" "}
          ซึ่งอัปเดตอย่างสม่ำเสมอโดยทีมบรรณาธิการร่วมกับระบบช่วยค้นคว้าข้อมูลที่มีการตรวจทานแหล่งอ้างอิงทางการ
        </li>
      </ul>

      <h2>บทบาทการให้บริการและพันธมิตร</h2>
      <p>
        FareTarget เปิดให้ใช้งานค้นหาและเปรียบเทียบราคา<strong>ฟรี 100% โดยไม่ต้องสมัครสมาชิก</strong>{" "}
        เมื่อท่านเลือกเที่ยวบินที่ต้องการ ระบบจะส่งต่อไปยังแพลตฟอร์มค้นหาและจองตั๋วภายนอกที่เชื่อถือได้
        (เช่น Aviasales / Travelpayouts, Google Flights หรือ Skyscanner) เพื่อให้ท่านตรวจสอบที่นั่งว่างจริงและชำระเงินอย่างปลอดภัย
        ท่านสามารถอ่านรายละเอียดเพิ่มเติมได้ที่หน้า{" "}
        <Link href="/affiliate-disclosure" style={{ color: "#0284C7", fontWeight: 600 }}>
          การเปิดเผยข้อมูล Affiliate
        </Link>{" "}
        และ{" "}
        <Link href="/privacy" style={{ color: "#0284C7", fontWeight: 600 }}>
          นโยบายความเป็นส่วนตัว
        </Link>
        .
      </p>

      <h2>ช่องทางติดต่อทีมงาน</h2>
      <p>
        หากมีข้อสงสัยเกี่ยวกับการใช้งาน การแจ้งแก้ไขข้อมูล หรือติดต่อประสานงานด้านโฆษณา/พันธมิตร
        สามารถติดต่อทีมงานได้ทาง:
      </p>
      <ul>
        <li>
          อีเมล:{" "}
          <a href="mailto:support@faretarget.com" style={{ color: "#0284C7", fontWeight: 700 }}>
            <strong>support@faretarget.com</strong>
          </a>
        </li>
        <li style={{ marginTop: 6 }}>
          LINE Official Account:{" "}
          <TrackedLineOaLink
            placement="about"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              color: "#059669",
              fontWeight: 700,
              textDecoration: "none",
            }}
          >
            <BrandIcon name="line_chat" size={14} color="#06C755" accent="#06C755" />
            <span>{process.env.NEXT_PUBLIC_LINE_OA_ID || "@463fiumb"} (คลิกเพิ่มเพื่อน)</span>
          </TrackedLineOaLink>
        </li>
      </ul>
      <p>
        หรือเลือกหัวข้อและช่องทางติดต่อแบบรวดเร็วได้ที่หน้า{" "}
        <Link href="/contact" style={{ color: "#0284C7", fontWeight: 700 }}>
          ติดต่อเรา (Contact Us)
        </Link>
      </p>
    </LegalShell>
  );
}
