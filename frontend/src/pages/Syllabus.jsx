import { filterBranchesForUser, getLockedFacultyBranch } from "../utils/branchScope";
import { useAuth } from "../context/AuthContext";
import React, { useEffect, useMemo, useState } from "react";
import api from "../api/client";
import { ASM_BRANCHES } from "../constants/branches";
import { useRoleScope } from "../hooks/useRoleScope";
import { ErpTrendChart } from "../components/ErpCharts";

function normalizeSyllabus(raw, idx) {
  const s = raw || {};
  return {
    id: s.id ?? s._id ?? `syl-${idx}`,
    title: String(s.title || s.subject || s.name || "Syllabus Document").trim(),
    subjectCode: String(s.subjectCode || s.subject_code || s.code || "").trim(),
    fileName: String(s.fileName || s.file_name || s.filename || "").trim(),
    branch: String(s.branch || s.department || s.studentBranch || "").trim(),
    semester: String(s.semester ?? s.currentSemester ?? "").trim(),
    fileUrl: s.fileUrl || s.url || s.downloadUrl || s.path || "",
  };
}

export default function Syllabus() {
const { user, isScopedViewer: scopeViewer, branch: scopedBranch } = useRoleScope();
  const lockedFacultyBranch = getLockedFacultyBranch(user);
  const isFacultyLocked = Boolean(lockedFacultyBranch);
  const effectiveScoped = Boolean(scopeViewer || isFacultyLocked);
}