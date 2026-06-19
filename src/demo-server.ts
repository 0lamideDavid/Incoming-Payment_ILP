/**
 * Local demo server — catches the Open Payments redirect callback
 * and displays the interact_ref so you can paste it back into the CLI.
 *
 * Run:  npx tsx src/demo-server.ts
 */

import "dotenv/config";
import http from "http";
import url from "url";

const PORT = 3000;

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url ?? "/", true);
  const pathname = parsedUrl.pathname ?? "/";

  if (pathname === "/watch/confirm" || pathname === "/confirm") {
    const interactRef = parsedUrl.query["interact_ref"] as string | undefined;
    const hash = parsedUrl.query["hash"] as string | undefined;

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width,initial-scale=1"/>
  <title>Payment Approved ✅</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap');
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Inter',sans-serif;min-height:100vh;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#0f0c29,#302b63,#24243e)}
    .card{background:rgba(255,255,255,0.07);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,0.12);border-radius:20px;padding:40px 48px;max-width:560px;width:90%;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,0.4)}
    .icon{font-size:56px;margin-bottom:16px}
    h1{color:#fff;font-size:1.7rem;margin-bottom:8px}
    p{color:rgba(255,255,255,0.65);margin-bottom:24px;line-height:1.6}
    .ref-box{background:rgba(0,0,0,0.35);border:1px solid rgba(255,255,255,0.15);border-radius:12px;padding:16px 20px;margin-bottom:24px;word-break:break-all}
    .ref-label{color:rgba(255,255,255,0.5);font-size:0.75rem;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px}
    .ref-value{color:#a78bfa;font-size:1rem;font-weight:600;font-family:monospace}
    .copy-btn{background:linear-gradient(135deg,#7c3aed,#4f46e5);color:#fff;border:none;border-radius:10px;padding:12px 28px;font-size:0.95rem;font-weight:600;cursor:pointer;transition:opacity .2s}
    .copy-btn:hover{opacity:.85}
    .step{color:rgba(255,255,255,0.45);font-size:0.82rem;margin-top:20px}
    ${!interactRef ? ".error{color:#f87171;font-size:0.9rem;margin-top:12px}" : ""}
  </style>
</head>
<body>
  <div class="card">
    <div class="icon">${interactRef ? "🎉" : "⚠️"}</div>
    <h1>${interactRef ? "Payment Approved!" : "No interact_ref found"}</h1>
    <p>${interactRef
      ? "The customer has successfully approved the split payment grant. Copy the <strong>interact_ref</strong> below and paste it back into the terminal."
      : "The redirect did not include an interact_ref. Make sure you approved the grant."
    }</p>
    ${interactRef ? `
    <div class="ref-box">
      <div class="ref-label">interact_ref</div>
      <div class="ref-value" id="ref">${interactRef}</div>
    </div>
    <button class="copy-btn" onclick="navigator.clipboard.writeText('${interactRef}').then(()=>this.textContent='✅ Copied!')">📋 Copy interact_ref</button>
    ${hash ? `<p style="margin-top:16px;font-size:0.8rem;color:rgba(255,255,255,0.4)">hash: ${hash}</p>` : ""}
    <p class="step">↩ Go back to the terminal and paste this value when prompted.</p>
    ` : '<p class="error">Check the browser console or try approving again.</p>'}
  </div>
</body>
</html>`;

    res.writeHead(200, { "Content-Type": "text/html" });
    res.end(html);

    if (interactRef) {
      console.log("\n✅ Redirect received!");
      console.log(`   interact_ref: ${interactRef}`);
      console.log("   Copy it and paste into the split-payment.ts terminal.\n");
    }
  } else {
    res.writeHead(404);
    res.end("Not found");
  }
});

server.listen(PORT, () => {
  console.log(`\n🚀 Demo redirect server running at http://localhost:${PORT}`);
  console.log(`   Waiting for Open Payments callback on /watch/confirm ...\n`);
});
