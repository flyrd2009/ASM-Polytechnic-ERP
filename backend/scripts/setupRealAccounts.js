// Interactive local CLI to update Admin WhatsApp number and create/update
// real HOD accounts for all 7 ASM Polytechnic branches.
// Run from backend/: node scripts/setupRealAccounts.js
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const readline = require("readline");
const { Writable } = require("stream");
const { sequelize, User, Department } = require("../src/models");
const { hashPassword } = require("../src/utils/password");

const BRANCHES = [
  { code: "ME", loginId: "HOD-1634ME", name: "Mechanical Engineering (BTE Code-1634)" },
  { code: "EC", loginId: "HOD-1634EC", name: "Electronics & Communication Engineering (BTE Code-1634)" },
  { code: "CE", loginId: "HOD-1695CE", name: "Civil Engineering (BTE Code-1695)" },
  { code: "EE", loginId: "HOD-1695EE", name: "Electrical Engineering (BTE Code-1695)" },
  { code: "CS", loginId: "HOD-1695CS", name: "Computer Science & Engineering (BTE Code-1695)" },
  { code: "MA", loginId: "HOD-1695MA", name: "Mechanical Engineering (Automobile) (BTE Code-1695)" },
  { code: "MP", loginId: "HOD-1695MP", name: "Mechanical Engineering (Production) (BTE Code-1695)" },
];

function ask(rl, prompt) {
  return new Promise((resolve) => rl.question(prompt, (ans) => resolve(String(ans || "").trim())));
}

function askHidden(prompt) {
  return new Promise((resolve) => {
    let muted = false;
    const out = new Writable({
      write(chunk, encoding, cb) {
        if (!muted) process.stdout.write(chunk, encoding);
        cb();
      },
    });
    const rl = readline.createInterface({ input: process.stdin, output: out, terminal: true });
    process.stdout.write(prompt);
    muted = true;
    rl.question("", (ans) => {
      muted = false;
      process.stdout.write("\n");
      rl.close();
      resolve(String(ans || ""));
    });
  });
}

(async () => {
  await sequelize.authenticate();
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  console.log("\n=== ASM Polytechnic ERP — Real Admin & 7-Branch HOD Setup ===");
  console.log("Press Enter on any item to skip without changing it.\n");

  const admin = await User.findOne({ where: { loginId: "admin" } });
  if (admin) {
    console.log(`Admin account: ${admin.loginId} | email=${admin.email} | current phone=${admin.phone || "(none)"}`);
    const adminPhone = await ask(rl, "  Enter REAL Admin WhatsApp mobile (10 digits or +91...): ");
    if (adminPhone) {
      admin.phone = adminPhone.replace(/\s+/g, "");
      await admin.save();
      console.log("  OK: Updated admin phone.");
    }
  }

  for (const b of BRANCHES) {
    console.log(`\n--- ${b.name} [${b.loginId}] ---`);
    const fullName = await ask(rl, "  Full Name (Enter to skip branch): ");
    if (!fullName) continue;
    const email = (await ask(rl, "  Real Email: ")).toLowerCase();
    const phone = (await ask(rl, "  Real WhatsApp Mobile: ")).replace(/\s+/g, "");
    if (!email || !email.includes("@")) {
      console.log("  SKIP: Invalid email.");
      continue;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      console.log("  SKIP: Invalid mobile number.");
      continue;
    }

    rl.pause();
    const pw = await askHidden("  Password (hidden, min 8 chars): ");
    rl.resume();
    if (pw.length < 8) {
      console.log("  SKIP: Password must be at least 8 characters.");
      continue;
    }

    const passwordHash = await hashPassword(pw);
    let user = await User.findOne({ where: { loginId: b.loginId } });
    if (!user) {
      user = await User.create({
        loginId: b.loginId,
        fullName,
        email,
        phone,
        passwordHash,
        role: "faculty",
        subRole: "hod",
        department: b.name,
        designation: "Head of Department",
        status: "active",
        forcePasswordReset: false,
      });
      console.log(`  CREATED: ${b.loginId} (${fullName})`);
    } else {
      await user.update({
        fullName,
        email,
        phone,
        passwordHash,
        role: "faculty",
        subRole: "hod",
        department: b.name,
        designation: "Head of Department",
        status: "active",
        forcePasswordReset: false,
      });
      console.log(`  UPDATED: ${b.loginId} (${fullName})`);
    }

    if (Department) {
      const dept = await Department.findOne({ where: { code: b.code } });
      if (dept) {
        await dept.update({ hodUserId: user.id, hodName: user.fullName });
        console.log(`  LINKED: Department ${b.code} -> HOD ${user.fullName}`);
      }
    }
  }

  rl.close();
  await sequelize.close();
  console.log("\nDone. Restart backend only if needed — DB changes are already live.");
})().catch((err) => {
  console.error("Setup error:", err.message);
  process.exit(1);
});
