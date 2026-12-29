import { useEffect } from "react";

const BTEUP_RESULT_URL = "https://result.bteexam.com/";

export default function ResultsRedirect() {
  useEffect(() => {
    window.location.replace(BTEUP_RESULT_URL);
  }, []);

  return (
    <div className="max-w-lg mx-auto p-8 text-center">
      <div className="erp-card p-6 space-y-3">
        <h2 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>
          Redirecting to Official BTEUP Results...
        </h2>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          If your browser does not redirect automatically, click below.
        </p>
        <a
          href={BTEUP_RESULT_URL}
          className="erp-btn erp-btn-primary inline-flex items-center justify-center"
        >
          Open result.bteexam.com
        </a>
      </div>
    </div>
  );
}