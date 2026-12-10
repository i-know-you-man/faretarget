import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/LegalShell";

export const metadata: Metadata = {
  title: "นโยบายความเป็นส่วนตัว (Privacy Policy)",
  description:
    "นโยบายความเป็นส่วนตัวของ FareTarget (faretarget.com) อธิบายการจัดเก็บข้อมูลการค้นหาแบบนิรนาม การสมัครรับดีลทางอีเมล คุกกี้ Google AdSense และสิทธิ์ตาม PDPA",
  alternates: {
    canonical: "/privacy",
  },
};

export default function PrivacyPage() {
  return (
    <LegalShell title="นโยบายความเป็นส่วนตัว (Privacy Policy)">
      <p style={{ color: "#64748B", fontSize: "0.86rem" }}>ปรับปรุงล่าสุด: 11 ธันวาคม 2026</p>

      <p>
        เว็บไซต์ <strong>FareTarget (https://faretarget.com)</strong> ให้ความสำคัญกับความเป็นส่วนตัวของผู้ใช้งาน
        โดยท่านสามารถค้นหา เปรียบเทียบราคาตั๋วเครื่องบิน และอ่านบทความท่องเที่ยวได้<strong>ฟรีโดยไม่ต้องสมัครสมาชิก</strong>{" "}
        นโยบายฉบับนี้อธิบายประเภทข้อมูลที่เราประมวลผล ทั้งในส่วนการใช้งานทั่วไปและการสมัครรับดีลทางอีเมลโดยสมัครใจ
        รวมถึงสิทธิในการจัดการข้อมูลส่วนบุคคลของท่าน
      </p>

      <h2>1. ข้อมูลที่เราจัดเก็บและวัตถุประสงค์การใช้งาน</h2>
      <ul>
        <li>
          <strong>ข้อมูลการค้นหาเที่ยวบินและการสร้างลิงก์แชร์ดีล (ไม่ระบุตัวตน):</strong>{" "}
          เส้นทางบิน วันที่เดินทาง จำนวนผู้โดยสาร ตัวกรอง สกุลเงิน ภาษา รหัสดีลสำหรับลิงก์แชร์ (<code>/d/...</code>)
          และพารามิเตอร์การอ้างอิงแคมเปญ (<code>UTM</code>) เพื่อแสดงผลลัพธ์ แคชข้อมูลให้รวดเร็ว
          และเปิดดูหน้าดีลที่แชร์ร่วมกันได้ โดยในฐานข้อมูลสถิติการค้นหาจะไม่จัดเก็บชื่อจริง อีเมล หรือเลข IP ดิบของท่าน
        </li>
        <li>
          <strong>ตัวระบุผู้เยี่ยมชมและการจำค่าในเบราว์เซอร์:</strong>{" "}
          ระบบอาจสร้างรหัสสุ่มแบบไม่ระบุตัวตนเก็บในเบราว์เซอร์ของท่านผ่าน <code>sessionStorage</code> (<code>ft_sid</code>),{" "}
          <code>localStorage</code> (<code>ft_vid</code>) และคุกกี้แรกเริ่ม <code>ft_vid</code> (อายุสูงสุด 1 ปี)
          รวมถึงค่า <code>ft_sub_status</code> และ <code>ft_sub_dismissed_at</code> ใน <code>localStorage</code>{" "}
          เพื่อจดจำสถานะการปิดหรือสมัครรับดีลไม่ให้หน้าต่างป๊อปอัปแสดงรบกวนซ้ำ
        </li>
        <li>
          <strong>การเก็บข้อมูลการสมัครรับข่าวสาร (Email Subscription):</strong>{" "}
          เมื่อคุณสมัครรับแจ้งเตือนตั๋วโปรโมชัน (<code>/api/subscribe</code>) เราจะจัดเก็บอีเมล
          โซนจุดหมายปลายทางที่คุณสนใจ (<code>preferred_region</code>) และข้อมูลแหล่งที่มาของการเข้าชม (<code>UTM</code>)
          ไว้ในฐานข้อมูลอย่างปลอดภัย (รวมถึงข้อมูลป้องกันสแปม เช่น รหัสผู้เยี่ยมชมนิรนามและค่าแฮช IP)
          เพื่อส่งข่าวสารดีลตั๋วเครื่องบินที่ตรงกับความสนใจของคุณเท่านั้น เราจะไม่ขายหรือส่งต่ออีเมลของคุณให้บุคคลที่สาม
          หากต้องการยกเลิกรับข่าวสารหรือขอลบข้อมูล กรุณาส่งอีเมลมาที่{" "}
          <a href="mailto:support@faretarget.com" style={{ color: "#0284C7", fontWeight: 600 }}>
            support@faretarget.com
          </a>
        </li>
        <li>
          <strong>ข้อมูลเชิงเทคนิคและความปลอดภัย:</strong>{" "}
          ประเภทอุปกรณ์ ข้อมูลระดับประเทศ/ภูมิภาค/เมืองโดยประมาณจากโครงข่าย Cloudflare Edge
          และ<strong>ค่าแฮชทางเดียวของเลข IP (One-way Salted SHA-256 Hash)</strong> สำหรับระบบจำกัดความถี่คำขอ (Rate Limiting)
          ป้องกันบอท/สแปม และวิเคราะห์สถิติภาพรวมโดยไม่เก็บเลข IP ดิบลงฐานข้อมูล
        </li>
      </ul>

      <h2>2. คุกกี้ โฆษณา Google AdSense และระบบวิเคราะห์เว็บไซต์</h2>
      <ul>
        <li>
          <strong>Google AdSense (รหัสผู้เผยแพร่ ca-pub-3069465509378207):</strong>{" "}
          เว็บไซต์ใช้บริการโฆษณาของบุคคลที่สาม (Google AdSense) ซึ่ง Google และพาร์ทเนอร์อาจใช้คุกกี้ (เช่น DoubleClick Cookie)
          หรือตัวระบุอุปกรณ์เพื่อแสดงโฆษณาที่เหมาะสมตามการเข้าชมเว็บไซต์นี้และเว็บไซต์อื่น ท่านสามารถจัดการหรือปิดการแสดงโฆษณาแบบปรับแต่งตามความสนใจได้ที่{" "}
          <a href="https://adssettings.google.com/" target="_blank" rel="noopener noreferrer">
            Google Ads Settings
          </a>{" "}
          หรืออ่านรายละเอียดเพิ่มเติมที่{" "}
          <a href="https://policies.google.com/technologies/ads" target="_blank" rel="noopener noreferrer">
            นโยบายโฆษณาของ Google
          </a>
          .
        </li>
        <li>
          <strong>คุกกี้และการตั้งค่า (Cookies &amp; Preferences):</strong>{" "}
          เว็บไซต์ใช้คุกกี้และ <code>localStorage</code> เพื่อจดจำภาษาและสกุลเงินที่คุณเลือก
          รวมถึงใช้ Google Analytics 4 (GA4), Google Tag Manager, Cloudflare Web Analytics และ Google AdSense
          เพื่อวิเคราะห์ภาพรวมการใช้งาน (เช่น การกดค้นหา การกดดูบทความ การเปิด/ส่งแบบฟอร์มสมัครรับดีล และการกดลิงก์ออกไปจองตั๋ว)
          และแสดงโฆษณาที่เหมาะสม
        </li>
        <li>
          <strong>ความปลอดภัยและป้องกันบอท:</strong>{" "}
          ระบบใช้งานมาตรการตรวจจับคำขออัตโนมัติ (เช่น Honeypot, Rate Limit และการรองรับ Cloudflare Turnstile)
          เพื่อป้องกันการใช้งานสแปมต่อระบบค้นหาเที่ยวบินและการสมัครรับอีเมล
        </li>
      </ul>

      <h2>3. ลิงก์ออกไปยังเว็บไซต์พันธมิตรและบุคคลที่สาม</h2>
      <p>
        เมื่อท่านคลิกปุ่มดูราคาหรือจองตั๋วผ่านเส้นทาง <code>/go/...</code> ไปยังผู้ให้บริการภายนอก
        อาทิ Aviasales / Travelpayouts, Google Flights หรือ Skyscanner รวมถึงเว็บไซต์แหล่งอ้างอิงในบทความ
        เว็บไซต์ปลายทางเหล่านั้นอาจใช้คุกกี้และเก็บข้อมูลการจองภายใต้{" "}
        <strong>นโยบายความเป็นส่วนตัวของผู้ให้บริการรายนั้นๆ</strong>{" "}
        รายละเอียดเพิ่มเติมโปรดดูที่{" "}
        <Link href="/affiliate-disclosure" style={{ color: "#0284C7", fontWeight: 600 }}>
          การเปิดเผยข้อมูล Affiliate
        </Link>
        .
      </p>

      <h2>4. การจัดการคุกกี้ การยกเลิกอีเมล และสิทธิ์ตาม PDPA</h2>
      <p>
        ท่านสามารถลบหรือบล็อกคุกกี้ <code>localStorage</code> และ <code>sessionStorage</code> ได้ทุกเมื่อผ่านการตั้งค่าของเว็บเบราว์เซอร์ที่ใช้งาน
        สำหรับท่านที่สมัครรับดีลทางอีเมลไว้ สามารถแจ้งขอยกเลิกการรับข่าวสาร (Unsubscribe) หรือใช้สิทธิ์ขอเข้าถึง/แก้ไข/ลบข้อมูลส่วนบุคคลตามกฎหมาย PDPA
        ได้ตลอดเวลาที่อีเมล:{" "}
        <a href="mailto:support@faretarget.com" style={{ color: "#0284C7", fontWeight: 700 }}>
          support@faretarget.com
        </a>
      </p>

      <h2>English Summary (Privacy Policy)</h2>
      <ul>
        <li>
          <strong>Email Subscription Data:</strong> When you subscribe to our fare alerts, we securely store your
          email address, preferred travel region, and referral source (UTM) to send you relevant flight deals. We
          never sell or share your email with third parties. To unsubscribe or request data deletion at any time,
          please email{" "}
          <a href="mailto:support@faretarget.com" style={{ color: "#0284C7", fontWeight: 600 }}>
            support@faretarget.com
          </a>
          .
        </li>
        <li>
          <strong>Cookies &amp; Preferences:</strong> We use cookies and <code>localStorage</code> to remember your
          language and currency settings, alongside Google Analytics 4, Google Tag Manager, and Google AdSense for
          analytics and advertising.
        </li>
      </ul>
    </LegalShell>
  );
}
