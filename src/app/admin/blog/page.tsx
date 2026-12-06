import type { Metadata } from "next";
import { AdminClientShell } from "@/components/AdminClientShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog Admin Studio",
  robots: { index: false, follow: false },
};

export default function AdminBlogPage() {
  return <AdminClientShell />;
}
