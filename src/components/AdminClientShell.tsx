"use client";

import React from "react";
import dynamic from "next/dynamic";

const AdminBlogStudio = dynamic(
  () => import("@/components/AdminBlogStudio").then((m) => m.AdminBlogStudio),
  {
    ssr: false,
    loading: () => (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0A192F",
          color: "#FFFFFF",
          fontWeight: 700,
        }}
      >
        กำลังเปิด FareTarget Admin Studio...
      </div>
    ),
  }
);

export function AdminClientShell() {
  return <AdminBlogStudio />;
}
