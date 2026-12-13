"use client";

import { useState } from "react";

/** The AI apps the setup guide covers. Icons come from each app's own site. */
export const AI_APPS = {
  claude: { name: "Claude", domain: "claude.ai" },
  chatgpt: { name: "ChatGPT", domain: "chatgpt.com" },
  cursor: { name: "Cursor", domain: "cursor.com" },
  vscode: { name: "VS Code", domain: "code.visualstudio.com" },
  windsurf: { name: "Windsurf", domain: "windsurf.com" },
} as const;

export type AiAppId = keyof typeof AI_APPS;

export function AppLogo({
  app,
  className = "size-4",
}: {
  app: AiAppId;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny remote icons; next/image adds nothing here
    <img
      src={`https://t1.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${AI_APPS[app].domain}&size=64`}
      alt=""
      aria-hidden="true"
      width={64}
      height={64}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-[4px] object-contain ${className}`}
    />
  );
}

/** "Works with" row: the apps by name, each with its icon. */
export function WorksWith({
  tone = "light",
  className = "",
}: {
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <ul
      className={`flex flex-wrap items-center gap-x-5 gap-y-2.5 ${className}`}
    >
      {(Object.keys(AI_APPS) as AiAppId[]).map((id) => (
        <li
          key={id}
          className={`inline-flex items-center gap-2 text-[14px] font-medium ${tone === "dark" ? "text-white/90" : "text-ink"}`}
        >
          <span
            className={`flex size-6 items-center justify-center rounded-md ${tone === "dark" ? "bg-white" : "border border-line bg-surface"}`}
          >
            <AppLogo app={id} className="size-4" />
          </span>
          {AI_APPS[id].name}
        </li>
      ))}
    </ul>
  );
}
