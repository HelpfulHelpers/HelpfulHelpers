const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const envPath = path.join(__dirname, ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!match || process.env[match[1]] !== undefined) continue;
    const value = match[2].replace(/^(['"])(.*)\1$/, "$2");
    process.env[match[1]] = value;
  }
}

const port = Number(process.env.PORT || 4173);
const root = __dirname;
const resendApiKey = process.env.RESEND_API_KEY;
const fromAddress = process.env.RESEND_FROM || "HappyHelpers <onboarding@resend.dev>";

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function parseRecipients(value) {
  const recipients = String(value || "")
    .split(/[,;\s]+/)
    .map((item) => item.trim())
    .filter((item) => item.includes("@"));
  return [...new Set(recipients)].slice(0, 50);
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 100_000) throw new Error("Request body is too large");
  }
  return body ? JSON.parse(body) : {};
}

async function sendResendEmail(payload) {
  if (!resendApiKey) {
    return { status: 503, body: { error: "Email is not configured. Set RESEND_API_KEY on the server." } };
  }

  const recipients = parseRecipients(payload.to);
  if (!recipients.length) {
    return { status: 400, body: { error: "Add at least one valid email address." } };
  }
  if (!payload.subject || typeof payload.subject !== "string") {
    return { status: 400, body: { error: "Email subject is required." } };
  }

  const text = String(payload.text || "").slice(0, 10000);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: fromAddress,
      to: recipients,
      subject: payload.subject.slice(0, 200),
      text,
      html: `<div style="font-family:Arial,sans-serif;max-width:600px;color:#20232b"><h2 style="margin-bottom:12px">HappyHelpers</h2><p style="white-space:pre-line">${escapeHtml(text)}</p></div>`,
    }),
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    return { status: response.status, body: { error: result.message || "Resend rejected the email request." } };
  }
  return { status: 200, body: { id: result.id, recipients } };
}

const server = http.createServer(async (request, response) => {
  if (request.method === "POST" && request.url === "/api/send-email") {
    try {
      const payload = await readJson(request);
      const result = await sendResendEmail(payload);
      response.writeHead(result.status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      response.end(JSON.stringify(result.body));
    } catch (error) {
      console.error("Email API error:", error);
      response.writeHead(500, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ error: "Could not send email." }));
    }
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405);
    response.end("Method not allowed");
    return;
  }

  const pathname = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
  const requestedPath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.resolve(root, `.${requestedPath}`);
  if (filePath !== root && !filePath.startsWith(`${root}${path.sep}`)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      response.writeHead(error.code === "ENOENT" ? 404 : 500);
      response.end(error.code === "ENOENT" ? "Not found" : "Server error");
      return;
    }
    const extension = path.extname(filePath).toLowerCase();
    response.writeHead(200, { "Content-Type": mimeTypes[extension] || "application/octet-stream" });
    response.end(request.method === "HEAD" ? undefined : data);
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`HappyHelpers is running at http://localhost:${port}`);
});
