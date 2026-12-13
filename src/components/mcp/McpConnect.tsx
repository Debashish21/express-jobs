"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { AppLogo, type AiAppId } from "@/components/mcp/AppLogo";
import { SegmentedControl } from "@/components/ui/SegmentedControl";

/** The endpoint lives on whatever host serves this page, so read it from the browser. */
export function useMcpUrl() {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  return `${origin}/api/mcp`;
}

export function CopyButton({
  text,
  label,
  tone = "light",
}: {
  text: string;
  label: string;
  /** "ghost" is the quiet version for long lists, where a border on every row is noise. */
  tone?: "light" | "dark" | "ghost";
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(t);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // Clipboard can be blocked (insecure origin, permissions); the text stays selectable.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : label}
      className={`press hit-area relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors ${
        tone === "dark"
          ? "bg-white text-[var(--sky-1)] hover:bg-[var(--sky-5)]"
          : tone === "ghost"
            ? "text-muted hover:bg-surface-subtle hover:text-ink"
            : "border border-line bg-surface text-ink hover:bg-surface-subtle"
      }`}
    >
      {copied ? (
        <Check className="size-3.5" strokeWidth={2} aria-hidden="true" />
      ) : (
        <Copy className="size-3.5" strokeWidth={1.75} aria-hidden="true" />
      )}
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

/** The endpoint with a copy button: on the dark masthead, or on a light card. */
export function McpEndpoint({
  tone = "dark",
  className = "mt-7",
}: {
  tone?: "light" | "dark";
  className?: string;
}) {
  const url = useMcpUrl();
  return (
    <div
      className={`flex max-w-xl items-center gap-2 rounded-2xl p-1.5 ps-4 ${
        tone === "dark"
          ? "border border-white/15 bg-white/[0.08] backdrop-blur-md"
          : "border border-line bg-surface shadow-[var(--shadow-card)]"
      } ${className}`}
    >
      <code
        className={`min-w-0 flex-1 truncate font-mono text-[14px] ${tone === "dark" ? "text-white/90" : "text-ink"}`}
      >
        {url}
      </code>
      <CopyButton text={url} label="Copy the MCP server URL" tone={tone} />
    </div>
  );
}

/** A code snippet with the live URL filled in. */
export function Snippet({
  template,
  label,
}: {
  template: string;
  label: string;
}) {
  const url = useMcpUrl();
  const text = template.replaceAll("{url}", url);
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-line bg-surface-subtle">
      <div className="flex items-center justify-between gap-3 border-b border-line py-1.5 pe-1.5 ps-3.5">
        <span className="text-[12px] font-medium text-muted">{label}</span>
        <CopyButton text={text} label={`Copy ${label}`} />
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[13px] leading-relaxed text-ink">
        <code>{text}</code>
      </pre>
    </div>
  );
}

/** Inline URL inside prose steps. */
export function InlineUrl() {
  const url = useMcpUrl();
  return (
    <code className="break-all rounded-md bg-surface-subtle px-1.5 py-0.5 font-mono text-[13px] text-ink">
      {url}
    </code>
  );
}

type ClientId = "claude" | "chatgpt" | "claude-code" | "cursor";

const CLIENT_GUIDES: {
  id: ClientId;
  name: string;
  logo: AiAppId;
  steps: ReactNode[];
  snippet?: { label: string; template: string };
}[] = [
  {
    id: "claude",
    name: "Claude",
    logo: "claude",
    steps: [
      <>
        Open{" "}
        <strong className="font-semibold text-ink">
          Settings → Connectors
        </strong>
        .
      </>,
      <>
        Choose{" "}
        <strong className="font-semibold text-ink">Add custom connector</strong>{" "}
        and name it Express Jobs.
      </>,
      <>
        Paste <InlineUrl /> and save.
      </>,
    ],
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    logo: "chatgpt",
    steps: [
      <>
        In settings, open{" "}
        <strong className="font-semibold text-ink">Connectors</strong> and turn
        on developer mode.
      </>,
      <>Create a connector called Express Jobs.</>,
      <>
        Paste <InlineUrl />. No sign-in needed.
      </>,
    ],
  },
  {
    id: "claude-code",
    name: "Claude Code",
    logo: "claude",
    steps: [
      <>Run this once in your terminal.</>,
      <>
        Start a new session. The Express Jobs tools are available straight away.
      </>,
    ],
    snippet: {
      label: "Terminal",
      template: "claude mcp add --transport http express-jobs {url}",
    },
  },
  {
    id: "cursor",
    name: "Cursor & editors",
    logo: "cursor",
    steps: [
      <>Open your MCP config file (for Cursor, ~/.cursor/mcp.json).</>,
      <>Add the server below and reload.</>,
    ],
    snippet: {
      label: "mcp.json",
      template: `{
  "mcpServers": {
    "express-jobs": { "url": "{url}" }
  }
}`,
    },
  },
];

/** One client at a time: pick yours, follow three steps. */
export function ConnectTabs() {
  const [client, setClient] = useState<ClientId>("claude");
  const guide = CLIENT_GUIDES.find((c) => c.id === client)!;
  return (
    <div>
      <SegmentedControl
        label="Your AI app"
        value={client}
        onChange={setClient}
        options={CLIENT_GUIDES.map((c) => ({
          value: c.id,
          ariaLabel: c.name,
          label: (
            <span className="inline-flex items-center gap-2">
              <AppLogo app={c.logo} className="size-4" />
              {c.name}
            </span>
          ),
        }))}
      />
      <div key={client} className="panel-in mt-6">
        <ol className="space-y-4">
          {guide.steps.map((step, i) => (
            <li key={i} className="flex gap-3.5">
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-semibold tabular-nums text-white">
                {i + 1}
              </span>
              <p className="pt-0.5 text-[15px] leading-relaxed text-muted">
                {step}
              </p>
            </li>
          ))}
        </ol>
        {guide.snippet && (
          <Snippet
            label={guide.snippet.label}
            template={guide.snippet.template}
          />
        )}
      </div>
    </div>
  );
}
