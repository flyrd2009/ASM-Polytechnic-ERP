const webpush = require("web-push");
const PushSubscription = require("../models/PushSubscription");
const { assertPublicPushEndpoint } = require("./pushEndpointGuard");

let configured = false;
function initWebPush() {
  if (configured) return true;
  const pub = process.env.VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subj = process.env.VAPID_SUBJECT || "mailto:admin@asmpolytechnic.edu.in";
  if (!pub || !priv) return false;
  webpush.setVapidDetails(subj, pub, priv);
  configured = true;
  return true;
}

async function sendPushToUsers(userIds, payload) {
  if (!initWebPush() || !Array.isArray(userIds) || userIds.length === 0) return { sent: 0 };
  const subs = await PushSubscription.findAll({ where: { userId: userIds } });
  const body = JSON.stringify({
    title: payload.title || "ASM Polytechnic ERP",
    body: payload.body || "",
    url: payload.url || "/notices",
    tag: payload.tag || "erp-notice",
  });
  let sent = 0;
  for (const sub of subs) {
    const epCheck = await assertPublicPushEndpoint(sub.endpoint, { requireDns: true });
    if (!epCheck.ok) {
      await sub.destroy().catch(() => {});
      continue;
    }
    try {
      await webpush.sendNotification(
        { endpoint: epCheck.url, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        body
      );
      sent++;
    } catch (err) {
      if (err && (err.statusCode === 404 || err.statusCode === 410)) {
        await sub.destroy().catch(() => {});
      }
    }
  }
  return { sent };
}

module.exports = { initWebPush, sendPushToUsers };
