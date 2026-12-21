import React from "react";

function isBlankString(v: unknown): boolean {
  if (v == null) return true;
  return String(v).trim() === "";
}

/**
 * Transforms chemical formula digits into subscripts.
 * Example: "C12H22O11" => C<sub>12</sub>H<sub>22</sub>O<sub>11</sub>
 */
export function formatFormula(formula: unknown): React.ReactNode | null {
  if (isBlankString(formula)) return null;

  let s = String(formula).trim();
  if (s.toLowerCase() === "n/a") return null;
  if (/^h2o$/i.test(s)) return null;

  // Handle LaTeX-like subscripts, e.g. "$C_8H_{10}N_4O_2$" or "C_8H_10N_4O_2"
  // by converting them to plain formulas ("C8H10N4O2") before digit-><sub> rendering.
  if (s.startsWith("$") && s.endsWith("$")) s = s.slice(1, -1);
  s = s.replace(/\$/g, "");
  s = s.replace(/_\{(\d+)\}/g, "$1");
  s = s.replace(/_(\d+)/g, "$1");
  s = s.replace(/[{}]/g, "");

  // Split and keep digits (capturing group)
  const parts = s.split(/(\d+)/g).filter((p) => p !== undefined && p !== "");
  if (parts.length === 0) return null;

  return (
    <>
      {parts.map((part, idx) =>
        /^\d+$/.test(part) ? (
          <sub key={idx}>{part}</sub>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}
