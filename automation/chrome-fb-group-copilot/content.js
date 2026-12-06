/**
 * FareTarget Facebook Group Flight Copilot (Chrome Extension Content Script)
 * - Detects flight-inquiry posts in Facebook Groups (e.g., "หาตั๋ว", "ตั๋วไป", "บินไป")
 * - Adds a floating "🎯 สแกนตอบด้วย FareTarget" widget & selection scanner
 * - Calls /api/admin/social/group-copilot, shows the PNG deal card + 1-click Copy Image & Reply!
 */

(() => {
  const DEFAULT_API_BASE = "https://faretarget.com";
  const DEFAULT_SECRET = "faretarget-local-admin";

  const FLIGHT_INQUIRY_RE =
    /(หาตั๋ว|ตั๋วเครื่องบิน|ตั๋วไป|บินไป|แนะนำตั๋ว|มีใครปล่อยตั๋ว|ราคาตั๋ว).*(\d{1,2}\s*[-/]\s*\d{1,2}|ม\.?ค|ก\.?พ|มี\.?ค|เม\.?ย|พ\.?ค|มิ\.?ย|ก\.?ค|ส\.?ค|ก\.?ย|ต\.?ค|พ\.?ย|ธ\.?ค|ฮ่องกง|ญี่ปุ่น|โตเกียว|โอซาก้า|สิงคโปร์|ไต้หวัน|ไทเป|เกาหลี|เวียดนาม|ดานัง|เซี่ยงไฮ้)/i;

  function getConfig() {
    return {
      apiBase: localStorage.getItem("ft_copilot_api_base") || DEFAULT_API_BASE,
      adminSecret: localStorage.getItem("ft_copilot_secret") || DEFAULT_SECRET,
    };
  }

  // Create floating FareTarget Copilot Drawer on Facebook Group pages
  function ensureCopilotPanel() {
    let panel = document.getElementById("ft-fb-copilot-panel");
    if (panel) return panel;

    panel = document.createElement("div");
    panel.id = "ft-fb-copilot-panel";
    panel.style.cssText = [
      "position: fixed",
      "bottom: 18px",
      "right: 18px",
      "width: 370px",
      "max-height: 82vh",
      "overflow-y: auto",
      "z-index: 999999",
      "background: linear-gradient(135deg, #0A192F 0%, #1E1B4B 55%, #0F172A 100%)",
      "color: #FFFFFF",
      "border: 1.5px solid #36CE66",
      "border-radius: 16px",
      "padding: 14px",
      "box-shadow: 0 20px 45px rgba(0,0,0,0.45)",
      "font-family: 'Prompt', 'Segoe UI', Tahoma, sans-serif",
      "font-size: 13px",
    ].join(";");

    panel.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
        <div style="font-weight:800;font-size:14px;letter-spacing:0.04em;">
          🎯 FARE<span style="color:#36CE66;">TARGET</span> GROUP COPILOT
        </div>
        <button id="ft-cp-toggle" style="background:rgba(255,255,255,0.12);color:#fff;border:none;border-radius:6px;padding:3px 8px;cursor:pointer;font-size:11px;">
          ย่อ/ขยาย
        </button>
      </div>
      <div id="ft-cp-body">
        <div style="font-size:11.5px;color:#CBD5E1;margin-bottom:8px;">
          ลากคลุมข้อความโพสต์ในกลุ่ม หรือกดปุ่ม <b>"🎯 สแกนตั๋ว"</b> บนโพสต์ที่ระบบตรวจเจอ
        </div>
        <textarea id="ft-cp-input" rows="2" placeholder="เช่น หาตั๋วเครื่องบินไปฮ่องกง 8-10/1/27 2 ใบ" style="width:100%;box-sizing:border-box;border-radius:8px;border:1px solid rgba(255,255,255,0.25);background:#0F172A;color:#fff;padding:8px;font-size:12.5px;margin-bottom:8px;"></textarea>
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button id="ft-cp-scan-btn" style="flex:1;background:#36CE66;color:#062814;border:none;border-radius:8px;padding:8px 10px;font-weight:800;cursor:pointer;font-size:12.5px;">
            🎯 สแกนวันถูกสุด & สร้างการ์ด PNG
          </button>
          <button id="ft-cp-settings-btn" style="background:rgba(255,255,255,0.12);color:#fff;border:none;border-radius:8px;padding:8px;cursor:pointer;font-size:12px;" title="ตั้งค่า API URL / Secret">
            ⚙️
          </button>
        </div>
        <div id="ft-cp-result" style="display:none;border-top:1px solid rgba(255,255,255,0.15);padding-top:10px;"></div>
      </div>
    `;

    document.body.appendChild(panel);

    const bodyEl = panel.querySelector("#ft-cp-body");
    panel.querySelector("#ft-cp-toggle").addEventListener("click", () => {
      bodyEl.style.display = bodyEl.style.display === "none" ? "block" : "none";
    });

    panel.querySelector("#ft-cp-settings-btn").addEventListener("click", () => {
      const cfg = getConfig();
      const nextBase = prompt("FareTarget Server URL (เช่น https://faretarget.com หรือ http://localhost:3000):", cfg.apiBase);
      if (nextBase !== null) localStorage.setItem("ft_copilot_api_base", nextBase.trim().replace(/\/+$/, ""));
      const nextSec = prompt("ADMIN_API_SECRET:", cfg.adminSecret);
      if (nextSec !== null) localStorage.setItem("ft_copilot_secret", nextSec.trim());
    });

    panel.querySelector("#ft-cp-scan-btn").addEventListener("click", () => {
      const val = panel.querySelector("#ft-cp-input").value.trim();
      if (val) void scanQuestion(val);
    });

    return panel;
  }

  async function scanQuestion(questionText) {
    const panel = ensureCopilotPanel();
    const inputEl = panel.querySelector("#ft-cp-input");
    const btnEl = panel.querySelector("#ft-cp-scan-btn");
    const resEl = panel.querySelector("#ft-cp-result");

    inputEl.value = questionText;
    btnEl.textContent = "⏳ กำลังสแกนตั๋ว ±3 วัน...";
    btnEl.disabled = true;
    resEl.style.display = "block";
    resEl.innerHTML = `<div style="color:#86EFAC;font-size:12px;">กำลังเช็กราคาจาก BKK & DMK...</div>`;

    const cfg = getConfig();
    try {
      const resp = await fetch(`${cfg.apiBase}/api/admin/social/group-copilot`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": cfg.adminSecret,
        },
        body: JSON.stringify({ question: questionText }),
      });
      const data = await resp.json();
      if (!resp.ok || data.error) {
        resEl.innerHTML = `<div style="color:#FCA5A5;font-size:12px;">❌ ${data.error || "สแกนไม่สำเร็จ"}</div>`;
        return;
      }

      const card = data.bestOneWayOutDeal || data.bestOverallDeal;
      const fullImgUrl = card.ogPngUrl.startsWith("http")
        ? card.ogPngUrl
        : `${cfg.apiBase}${card.ogPngUrl}`;
      const reply1 = data.replyOptions?.[0]?.replyText || "";
      const reply2 = data.replyOptions?.[1]?.replyText || "";

      resEl.innerHTML = `
        <div style="font-size:11.5px;color:#86EFAC;font-weight:700;margin-bottom:6px;">
          ✅ ${data.parsed.notes}
        </div>
        <img src="${fullImgUrl}" style="width:100%;border-radius:8px;border:1px solid rgba(255,255,255,0.2);margin-bottom:8px;" />
        <div style="display:flex;gap:6px;margin-bottom:8px;">
          <button id="ft-cp-copy-img" style="flex:1;background:#36CE66;color:#062814;border:none;border-radius:6px;padding:7px;font-weight:800;font-size:11.5px;cursor:pointer;">
            📋 1. คัดลอกรูป PNG (กด Ctrl+V วาง)
          </button>
        </div>
        <div style="background:rgba(255,255,255,0.08);border-radius:8px;padding:8px;margin-bottom:6px;">
          <div style="font-size:11px;color:#A7F3D0;font-weight:700;margin-bottom:4px;">คำตอบสั้น (เหมือนในสกรีนแคป):</div>
          <div style="font-size:12px;margin-bottom:6px;">${reply1}</div>
          <button id="ft-cp-copy-r1" style="background:#0284C7;color:#fff;border:none;border-radius:5px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;">
            📋 2. คัดลอกคำตอบสั้น
          </button>
        </div>
        <div style="background:rgba(255,255,255,0.08);border-radius:8px;padding:8px;">
          <div style="font-size:11px;color:#BAE6FD;font-weight:700;margin-bottom:4px;">คำตอบเทียบเรดาร์ ±3 วัน:</div>
          <div style="font-size:11.5px;white-space:pre-wrap;margin-bottom:6px;">${reply2}</div>
          <button id="ft-cp-copy-r2" style="background:rgba(255,255,255,0.18);color:#fff;border:none;border-radius:5px;padding:5px 10px;font-size:11px;font-weight:700;cursor:pointer;">
            📋 คัดลอกคำตอบเทียบ ±3 วัน
          </button>
        </div>
      `;

      resEl.querySelector("#ft-cp-copy-img").addEventListener("click", async (ev) => {
        const b = ev.currentTarget;
        b.textContent = "กำลังคัดลอกรูป...";
        try {
          const r = await fetch(fullImgUrl);
          const blob = await r.blob();
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          b.textContent = "✅ คัดลอกรูปแล้ว! กด Ctrl+V ในช่องคอมเมนต์ได้เลย";
        } catch {
          window.open(fullImgUrl, "_blank");
          b.textContent = "เปิดรูปในแท็บใหม่แล้ว (คลิกขวา Copy Image)";
        }
      });

      resEl.querySelector("#ft-cp-copy-r1").addEventListener("click", async (ev) => {
        await navigator.clipboard.writeText(reply1);
        ev.currentTarget.textContent = "✅ คัดลอกข้อความแล้ว!";
      });

      resEl.querySelector("#ft-cp-copy-r2").addEventListener("click", async (ev) => {
        await navigator.clipboard.writeText(reply2);
        ev.currentTarget.textContent = "✅ คัดลอกข้อความแล้ว!";
      });
    } catch (err) {
      resEl.innerHTML = `<div style="color:#FCA5A5;font-size:12px;">❌ เชื่อมต่อ ${cfg.apiBase} ไม่ได้ (${err.message})</div>`;
    } finally {
      btnEl.textContent = "🎯 สแกนวันถูกสุด & สร้างการ์ด PNG";
      btnEl.disabled = false;
    }
  }

  // Automatically tag flight inquiry posts inside Facebook Groups feed with a 1-click button
  function decorateGroupPosts() {
    const messages = document.querySelectorAll('[data-ad-preview="message"], [dir="auto"]');
    messages.forEach((el) => {
      if (el.dataset.ftDecorated) return;
      const txt = (el.innerText || "").trim();
      if (txt.length < 10 || txt.length > 360) return;
      if (!FLIGHT_INQUIRY_RE.test(txt)) return;

      el.dataset.ftDecorated = "1";
      const badge = document.createElement("button");
      badge.type = "button";
      badge.textContent = "🎯 สแกนตอบด้วย FareTarget";
      badge.style.cssText = [
        "display: inline-flex",
        "align-items: center",
        "margin-top: 6px",
        "background: #0A192F",
        "color: #36CE66",
        "border: 1.5px solid #36CE66",
        "border-radius: 999px",
        "padding: 4px 11px",
        "font-size: 12px",
        "font-weight: 800",
        "cursor: pointer",
        "box-shadow: 0 4px 12px rgba(10,25,47,0.25)",
      ].join(";");

      badge.addEventListener("click", (e) => {
        e.stopPropagation();
        e.preventDefault();
        void scanQuestion(txt);
      });

      el.appendChild(document.createElement("br"));
      el.appendChild(badge);
    });
  }

  ensureCopilotPanel();
  setInterval(decorateGroupPosts, 2500);
})();
