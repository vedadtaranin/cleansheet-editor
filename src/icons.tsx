export type Quick = { color?: string; bg?: string; effect?: string };
export const icons = {
  write: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M9.5 2l1.5 3.5L14.5 7l-3.5 1.5L9.5 12 8 8.5 4.5 7l3.5-1.5L9.5 2z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17 12l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1 1-2.5z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 16l.5 1.5 1.5.5-1.5.5-.5 1.5-.5-1.5L4 18l1.5-.5.5-1.5z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  bold: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M6 4h8a4 4 0 0 1 0 8H6zM6 12h9a4 4 0 0 1 0 8H6z"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  italic: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M10 4h10M6 20h10M14 4l-4 16"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  underline: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M6 4v7a6 6 0 0 0 12 0V4M4 21h16"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  left: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M3 6h18M3 12h12M3 18h18"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  center: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M3 6h18M6 12h12M3 18h18"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  right: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M3 6h18M9 12h12M3 18h18"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  link: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
      <path
        d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  page: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points="14 2 14 8 20 8"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  ),
  comment: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="8"
        y1="9"
        x2="16"
        y2="9"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  ),
};
export function ColorIcon({ quickFormat }: { quickFormat: Quick | null }) {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      style={{ overflow: "visible" }}
    >
      <defs>
        <linearGradient
          id="colorIconDefaultBg"
          x1="0"
          y1="0"
          x2="22"
          y2="22"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="5%" stopColor="#FF6B6B" />
          <stop offset="50%" stopColor="#98F5B3" />
          <stop offset="95%" stopColor="#4DA3FF" />
        </linearGradient>
        <linearGradient
          id="colorIconRainbow"
          x1="8"
          y1="12"
          x2="16"
          y2="12"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ff0000" />
          <stop offset="25%" stopColor="#ff8000" />
          <stop offset="50%" stopColor="#00ff00" />
          <stop offset="75%" stopColor="#0080ff" />
          <stop offset="100%" stopColor="#8000ff" />
        </linearGradient>
      </defs>
      <rect
        x="1"
        y="1"
        width="22"
        height="22"
        rx="5"
        fill={quickFormat?.bg || "url(#colorIconDefaultBg)"}
        stroke="#d0d0d0"
        strokeWidth="1.2"
      />
      <g
        className={
          quickFormat?.effect === "pulse"
            ? "toolbar-icon-pulse"
            : quickFormat?.effect === "shake"
              ? "toolbar-icon-shake"
              : ""
        }
      >
        <path
          d="M8 17L12 7l4 10"
          stroke={
            quickFormat?.effect === "rainbow"
              ? "url(#colorIconRainbow)"
              : quickFormat?.color || "#2C2F2E"
          }
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M9.2 14h5.6"
          stroke={
            quickFormat?.effect === "rainbow"
              ? "url(#colorIconRainbow)"
              : quickFormat?.color || "#2C2F2E"
          }
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
export function BlockIcon({ kind }: { kind: string }) {
  const currentTextFormat = kind.startsWith("h") ? kind : "p";
  if (kind === "blockquote") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
        <path d="M6 17h3l2-4V7H5v6h3l-2 4zm8 0h3l2-4V7h-6v6h3l-2 4z" />
      </svg>
    );
  }

  if (kind === "copyField") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <rect
          x="9"
          y="9"
          width="11"
          height="11"
          rx="2"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M6 15H5a2 2 0 01-2-2V5a2 2 0 01 2-2h8a2 2 0 0 1 2 2v1"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === "formulaField") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <text
          x="3"
          y="17"
          fontFamily="serif"
          fontSize="16"
          fontStyle="italic"
          fill="currentColor"
        >
          f
        </text>
        <text
          x="11"
          y="14"
          fontFamily="serif"
          fontSize="10"
          fill="currentColor"
        >
          (x)
        </text>
      </svg>
    );
  }

  if (kind === "code") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M8 8l-4 4 4 4"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 8l4 4-4 4"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14 6l-4 12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  if (kind === "taskList") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M9 6h12M9 12h12M9 18h12"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect
          x="3.5"
          y="4.5"
          width="3"
          height="3"
          rx="0.6"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <rect
          x="3.5"
          y="10.5"
          width="3"
          height="3"
          rx="0.6"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <rect
          x="3.5"
          y="16.5"
          width="3"
          height="3"
          rx="0.6"
          stroke="currentColor"
          strokeWidth="1.5"
        />
      </svg>
    );
  }

  if (kind === "orderedList") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <text
          x="4.75"
          y="7.6"
          fontSize="7"
          fontWeight="600"
          fill="currentColor"
          textAnchor="middle"
        >
          1
        </text>
        <text
          x="4.75"
          y="13.6"
          fontSize="7"
          fontWeight="600"
          fill="currentColor"
          textAnchor="middle"
        >
          2
        </text>
        <text
          x="4.75"
          y="19.6"
          fontSize="7"
          fontWeight="600"
          fill="currentColor"
          textAnchor="middle"
        >
          3
        </text>
        <path
          d="M9 6h12M9 12h12M9 18h12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (kind === "bulletList") {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M9 6h12M9 12h12M9 18h12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="5" cy="6" r="1.5" fill="currentColor" />
        <circle cx="5" cy="12" r="1.5" fill="currentColor" />
        <circle cx="5" cy="18" r="1.5" fill="currentColor" />
      </svg>
    );
  }

  if (currentTextFormat !== "p") {
    return (
      <span
        style={{
          fontSize: 13,
          fontWeight: 600,
          fontFamily: "var(--cs-font)",
          lineHeight: 1,
        }}
      >
        H
        <sub style={{ fontSize: 8, fontWeight: 600, lineHeight: 1 }}>
          {String(currentTextFormat).slice(1)}
        </sub>
      </span>
    );
  }

  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M4 7V4h16v3M9 20h6M12 4v16"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
