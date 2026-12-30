import { filterBranchesForUser, getLockedFacultyBranch } from "../utils/branchScope";
import { useAuth } from "../context/AuthContext";
﻿import React from "react";

export default function SearchFilterBar({
  value,
  onChange,
  placeholder = "Search...",
  branchValue = "",
  onBranchChange = null,
  branches = [],
  lockBranch = false,
  className = "",
}) {
  const { user } = useAuth();
  const lockedBranch = getLockedFacultyBranch(user);
  return (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <div className="relative flex-1 min-w-[200px]">
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="erp-input w-full pr-8"
        />
        {value ? (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-slate-800"
          >
            ✕
          </button>
        ) : null}
      </div>

      {typeof onBranchChange === "function" && branches.length > 0 && (
        <select
          value={branchValue}
          disabled={lockBranch}
          onChange={(e) => onBranchChange(e.target.value)}
          aria-label="Filter by branch"
          className="erp-input min-w-[160px]"
        >
          {!lockBranch && <option value="ALL">All Branches</option>}
          {filterBranchesForUser(branches, user).map((b) => {
            const label = typeof b === "object" ? (b.shortTab || b.name || b.code) : b;
            return (
              <option key={label} value={label}>
                {label}
              </option>
            );
          })}
        </select>
      )}
    </div>
  );
}
