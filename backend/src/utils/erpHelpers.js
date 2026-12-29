const fs = require("fs");
const path = require("path");

function isValidDateStr(val) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(val || "").trim());
}

function getTodayStr() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function enrollmentVariants(value) {
  const raw = String(value || "").trim();
  if (!raw) return [];
  return Array.from(new Set([raw, raw.toUpperCase(), raw.toLowerCase()]));
}

function safeRemoveFile(baseDir, fileUrl) {
  if (!baseDir || !fileUrl) return false;
  const resolvedBase = path.resolve(baseDir);
  const fileName = path.basename(String(fileUrl));
  const fullPath = path.resolve(resolvedBase, fileName);
  if (!fullPath.startsWith(resolvedBase + path.sep)) return false;
  if (!fs.existsSync(fullPath)) return false;
  try {
    fs.unlinkSync(fullPath);
    return true;
  } catch {
    return false;
  }
}

async function getParentChildren(models, userId) {
  const { Parent, Student } = models || {};
  if (!Parent || !Student || !userId) return [];
  const parent = await Parent.findOne({ where: { userId } });
  if (!parent) return [];

  try {
    const direct = await Student.findAll({ where: { parentId: parent.id } });
    if (direct.length > 0) return direct;
  } catch {
    // fallback to Sequelize association getter
  }

  if (typeof parent.getChildren === "function") {
    try { return await parent.getChildren(); } catch {}
  }
  if (typeof parent.getStudents === "function") {
    try { return await parent.getStudents(); } catch {}
  }
  return [];
}

module.exports = {
  isValidDateStr,
  getTodayStr,
  enrollmentVariants,
  safeRemoveFile,
  getParentChildren,
};
