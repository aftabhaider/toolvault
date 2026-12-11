// Builds the text encoded in a QR code for common content types.
// Wi-Fi format: WIFI:T:<WPA|WEP|nopass>;S:<ssid>;P:<password>;H:<true|false>;;
// with \ ; , : and " escaped by a backslash (ZXing / Android / iOS convention).
const wifiEsc = s => String(s ?? "").replace(/([\;,:"])/g, "\\$1");

export function wifiPayload({ ssid, password = "", security = "WPA", hidden = false }) {
  if (!String(ssid ?? "").trim()) throw new Error("Enter the network name (SSID).");
  const t = security === "nopass" ? "nopass" : security === "WEP" ? "WEP" : "WPA";
  if (t !== "nopass" && !password) throw new Error("Enter the Wi-Fi password, or choose “No password”.");
  return `WIFI:T:${t};S:${wifiEsc(ssid)};${t === "nopass" ? "" : `P:${wifiEsc(password)};`}${hidden ? "H:true;" : ""};`;
}

export function emailPayload({ to, subject = "", body = "" }) {
  const addr = String(to ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) throw new Error("Enter a valid email address.");
  const q = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join("&");
  return `mailto:${addr}${q ? "?" + q : ""}`;
}

export function phonePayload(number) {
  const n = String(number ?? "").replace(/[^\d+]/g, "");
  if (n.replace(/\D/g, "").length < 3) throw new Error("Enter a phone number.");
  return `tel:${n}`;
}

export function textPayload(text) {
  const s = String(text ?? "");
  if (!s.trim()) throw new Error("Enter a link or some text.");
  return s.trim();
}
