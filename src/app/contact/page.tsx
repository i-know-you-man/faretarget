import type { Metadata } from "next";
import { ContactConcierge } from "@/components/ContactConcierge";
import { LegalShell } from "@/components/LegalShell";

export const metadata: Metadata = {
  title: "ติดต่อเรา (Contact Us)",
  description:
    "ติดต่อทีมงาน FareTarget (faretarget.com) ผ่านอีเมล support@faretarget.com หรือ LINE Official Account เพื่อสอบถามการใช้งาน แจ้งแก้ไขข้อมูล หรือติดต่อพันธมิตร",
  alternates: {
    canonical: "/contact",
  },
};

export default function ContactPage() {
  const lineOaId = (process.env.NEXT_PUBLIC_LINE_OA_ID || "@463fiumb").trim();
  const lineOaUrl = (process.env.NEXT_PUBLIC_LINE_OA_URL || "https://lin.ee/ZDP8erz").trim();

  return (
    <LegalShell title="ติดต่อเรา (Contact Us)">
      <ContactConcierge
        supportEmail="support@faretarget.com"
        lineOaId={lineOaId}
        lineOaUrl={lineOaUrl}
      />
    </LegalShell>
  );
}
