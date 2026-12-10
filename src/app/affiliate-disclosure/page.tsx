import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/LegalShell";

export const metadata: Metadata = {
  title: "การเปิดเผยข้อมูล Affiliate (Affiliate Disclosure)",
  description:
    "คำชี้แจงความโปร่งใสเกี่ยวกับลิงก์พันธมิตร (Affiliate Links), ระบบส่งต่อ /go/ และการแสดงโฆษณา Google AdSense บน FareTarget (faretarget.com)",
  alternates: {
    canonical: "/affiliate-disclosure",
  },
};

export default function AffiliateDisclosurePage() {
  return (
    <LegalShell title="การเปิดเผยข้อมูล Affiliate (Affiliate Disclosure)">
      <p style={{ color: "#64748B", fontSize: "0.86rem" }}>ปรับปรุงล่าสุด: 11 ธันวาคม 2026</p>

      <p>
        เพื่อความโปร่งใสต่อผู้ใช้งานทุกท่านและเพื่อให้สอดคล้องกับแนวทางปฏิบัติสากลด้านการตลาดออนไลน์
        เว็บไซต์ <strong>FareTarget (faretarget.com)</strong> ขอชี้แจงรูปแบบรายได้และการเชื่อมโยงลิงก์ไปยังผู้ให้บริการภายนอกดังนี้:
      </p>

      <h2>1. ลิงก์พันธมิตรด้านการท่องเที่ยวและอุปกรณ์เดินทาง (Affiliate Links)</h2>
      <p>
        FareTarget เข้าร่วมโปรแกรม Affiliate กับพาร์ทเนอร์ด้านการท่องเที่ยว ได้แก่{" "}
        <strong>Travelpayouts, Aviasales, Kiwi.com, Klook, Airalo, EKTA และ 12Go</strong>{" "}
        รวมถึงแพลตฟอร์มอีคอมเมิร์ซสำหรับอุปกรณ์เดินทาง (เช่น <strong>Shopee, Lazada และ Amazon Associates</strong>)
        เมื่อคุณคลิกลิงก์และทำการจองผ่านพาร์ทเนอร์ของเรา เราอาจได้รับค่าคอมมิชชันเล็กน้อยโดยไม่มีค่าใช้จ่ายเพิ่มเติมสำหรับคุณ
      </p>
      <p>
        เมื่อท่านคลิกปุ่มจองตั๋ว แพ็กเกจท่องเที่ยว ซิมเน็ต ประกันเดินทาง หรือสินค้าแนะนำบนการ์ดผลลัพธ์ หน้าคู่มือเส้นทาง (<code>/flights/...</code>)
        หน้าบทความ (<code>/blog/...</code>) หรือหน้าแชร์ดีล (<code>/d/...</code>)
        ระบบอาจส่งต่อผ่านเส้นทางติดตามของเว็บไซต์ (<code>/go/...</code> หรือ <code>/go/gear/...</code>) หรือเชื่อมตรงไปยังเว็บไซต์พันธมิตร
        พร้อมแท็กความสัมพันธ์เชิงพาณิชย์ (<code>rel=&quot;sponsored&quot;</code>) หากท่านทำการจองหรือสั่งซื้อสำเร็จ{" "}
        <strong>FareTarget อาจได้รับค่าคอมมิชชันส่วนแบ่งจากผู้ให้บริการโดยไม่ทำให้ราคาตั๋วหรือสินค้าของท่านเพิ่มขึ้นแม้แต่บาทเดียว</strong>
      </p>
      <p>
        <em>
          As an Amazon Associate I earn from qualifying purchases. (สำหรับลิงก์แนะนำสินค้าบน Amazon
          ราคาและความพร้อมจำหน่ายอาจเปลี่ยนแปลงได้ตามเวลาจริงบนหน้าเว็บไซต์ Amazon)
        </em>
      </p>

      <h2>2. ลิงก์เปรียบเทียบราคาทางเลือก (Independent Comparison Links)</h2>
      <p>
        เพื่อประโยชน์สูงสุดในการเช็กราคาเปรียบเทียบ นอกเหนือจากลิงก์พันธมิตรหลักแล้ว
        FareTarget ยังแสดงปุ่มตรวจสอบราคาบนแพลตฟอร์มอื่น เช่น <strong>Google Flights</strong>{" "}
        เพื่อให้ท่านตรวจสอบความตรงกันของเที่ยวบิน เวลาบิน และราคาจริงได้ด้วยตนเองก่อนตัดสินใจจอง
      </p>

      <h2>3. โฆษณาแสดงผล (Google AdSense)</h2>
      <p>
        นอกเหนือจากรายได้ผ่านลิงก์พันธมิตร เว็บไซต์ยังแสดงโฆษณาผ่านเครือข่าย <strong>Google AdSense</strong>{" "}
        ในตำแหน่งที่จัดสรรไว้อย่างชัดเจนและแยกห่างจากปุ่มค้นหาหรือปุ่มจองตั๋ว เพื่อสนับสนุนค่าเซิร์ฟเวอร์ ข้อมูลราคาเที่ยวบิน
        และการผลิตบทความคุณภาพให้อ่านฟรีอย่างต่อเนื่อง
      </p>

      <h2>4. ความเป็นกลางของข้อมูลและบทความ</h2>
      <p>
        การจัดอันดับราคาในระบบสแกน (เช่น เรียงจากราคาถูกสุดไปแพงสุด) และเนื้อหาบทความวิเคราะห์ใน{" "}
        <Link href="/blog" style={{ color: "#0284C7", fontWeight: 600 }}>
          Blog
        </Link>{" "}
        หรือคู่มือเส้นทาง (<code>/flights/...</code>) อ้างอิงจากเกณฑ์ราคาและข้อมูลจากแหล่งอ้างอิงจริง
        ไม่ได้รับการสนับสนุนเพื่อปรับแต่งอันดับผลลัพธ์ให้สายการบินใดสายการบินหนึ่งเป็นพิเศษ
        หากมีข้อสงสัยเพิ่มเติม กรุณาติดต่อ:{" "}
        <a href="mailto:support@faretarget.com" style={{ color: "#0284C7", fontWeight: 700 }}>
          support@faretarget.com
        </a>
      </p>

      <h2>English &amp; Deutsch (Affiliate Disclosure / Hinweis)</h2>
      <p>
        <strong>English:</strong> FareTarget participates in affiliate programs with travel partners including{" "}
        <strong>Travelpayouts, Aviasales, Kiwi.com, Klook, Airalo, EKTA, and 12Go</strong>. If you book through our
        links, we may earn a small commission at no extra cost to you.
      </p>
      <p>
        <strong>Hinweis zu Affiliate-Links (Werbung / DE):</strong> FareTarget nimmt an Partnerprogrammen (u. a.{" "}
        <strong>Travelpayouts, Aviasales, Kiwi.com, Klook, Airalo, EKTA und 12Go</strong>) teil. Wenn Sie über
        unsere Links eine Buchung abschließen, erhalten wir ggf. eine kleine Provision – für Sie entstehen dadurch
        keinerlei Mehrkosten. Kontakt:{" "}
        <a href="mailto:support@faretarget.com" style={{ color: "#0284C7", fontWeight: 600 }}>
          support@faretarget.com
        </a>
      </p>
    </LegalShell>
  );
}
