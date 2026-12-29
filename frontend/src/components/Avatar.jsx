import { useState, useEffect } from "react";
import { photoSrc } from "../utils/photo";

// Profile photo, falling back to the person's initial when there isn't one.
export default function Avatar({ photoUrl, name, size = "w-10 h-10", text = "text-sm", className = "" }) {
  const src = photoSrc(photoUrl);
  const [imgFailed, setImgFailed] = useState(false);

  // Reset error state whenever photoUrl changes so newly uploaded photos appear immediately
  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const sizeMap = {
    "w-6 h-6": "erp-avatar-xs",
    "w-8 h-8": "erp-avatar-sm",
    "w-10 h-10": "erp-avatar-md",
    "w-12 h-12": "erp-avatar-md",
    "w-16 h-16": "erp-avatar-lg",
    "w-20 h-20": "erp-avatar-xl",
  };

  const erpSizeClass = sizeMap[size] || "erp-avatar-md";

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={name || "Profile photo"}
        className={`${erpSizeClass} object-cover rounded-full shrink-0 ${className}`}
        onError={() => setImgFailed(true)}
      />
    );
  }

  const textSizeMap = {
    "erp-avatar-xs": "text-[8px]",
    "erp-avatar-sm": "text-[10px]",
    "erp-avatar-md": "text-sm",
    "erp-avatar-lg": "text-lg",
    "erp-avatar-xl": "text-2xl",
  };

  return (
    <div
      className={`${erpSizeClass} ${textSizeMap[erpSizeClass] || "text-sm"} flex items-center justify-center font-semibold rounded-full shrink-0 ${className}`}
      style={{
        background: "rgba(148, 163, 184, 0.16)",
        border: "1px solid rgba(148, 163, 184, 0.35)",
        color: "var(--text-primary, #1e293b)",
      }}
    >
      {name?.trim()?.[0]?.toUpperCase() || "?"}
    </div>
  );
}