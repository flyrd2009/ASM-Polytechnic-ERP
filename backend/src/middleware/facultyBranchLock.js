const { extractBranchShortCode } = require("../utils/loginId");
const { getFacultyScope } = require("../utils/facultyScope");

async function enforceFacultyBranchLock(req, res, next) {
  const role = String(req.user?.role || "").toLowerCase();
  if (role !== "faculty") return next();

  const scope = await getFacultyScope(req.user.sub);
  const lockedCode = extractBranchShortCode(
    scope?.hodBranchCode || req.user?.department || req.user?.branch || ""
  );
  if (!lockedCode) return res.status(403).json({ error: "Faculty branch scope is missing." });

  const requested = req.query?.branch || req.query?.department || req.body?.branch || req.body?.department || "";
  if (requested) {
    const reqCode = extractBranchShortCode(requested);
    if (reqCode && reqCode !== lockedCode) {
      return res.status(403).json({ error: `Faculty cannot access branch '${requested}'.` });
    }
  }

  req.lockedBranchCode = lockedCode;
  if (req.query && "branch" in req.query) req.query.branch = lockedCode;
  if (req.query && "department" in req.query) req.query.department = lockedCode;
  return next();
}

module.exports = { enforceFacultyBranchLock };
