const { getStudentScope } = require("../utils/studentScope");

async function attachStudentBranchScope(req, res, next) {
  try {
    if (req.user && req.user.role === "student") {
      const scope = await getStudentScope(req);
      req.studentScope = scope;
      if (scope && scope.branch && req.method === "GET" && !/\/me(\/|$|\?)/i.test(req.originalUrl)) {
        req.query.branch = scope.branch;
      }
    }
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { attachStudentBranchScope };