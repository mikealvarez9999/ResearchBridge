# UI/UX Agent Skills & MCP Setup (Windows & Linux)

This guide mirrors the UI/UX, design-system, frontend, and Figma skills from the lead Linux workstation to teammates on Windows or Linux. Run the commands for whichever coding agent you use below.

> **Precedence Rule:** [AGENTS.md](../../AGENTS.md), [2026-12-09-researchbridge-design-language.md](../superpowers/specs/2026-12-09-researchbridge-design-language.md), and [hci_principles.md](../../hci_principles.md) override generic skill examples. Always build with **HeroUI v3 + Tailwind CSS v4** (native CSS transitions + scoped `motion/react`; no legacy `framer-motion`), never shadcn/ui or Radix-only components.

---

## 1. Claude Desktop App (Windows)

Claude Desktop has two separate modes: **Claude Code** (local repo coding) and **Claude Desktop Chat / Cowork** (cloud UI).

### A. Claude Code (Code Tab / Local CLI)

Claude Code reads [CLAUDE.md](../../CLAUDE.md) -> [AGENTS.md](../../AGENTS.md) and loads global skills from `%USERPROFILE%\.claude\skills\`.

**`ui-ux-pro-max`:**
```powershell
npx skills add nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max -g -a claude-code
```

**`design-taste-frontend`:**
```powershell
npx skills add Leonxlnx/taste-skill -g -a claude-code
```

**`react-best-practices`:**
```powershell
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices -g -a claude-code
```

**`firecrawl-website-design-clone` (optional, requires `FIRECRAWL_API_KEY`):**
```powershell
npx skills add firecrawl/skills --skill firecrawl-website-design-clone -g -a claude-code
```

**ClaudeKit skills (`design-system`, `ui-styling`, `brand`, `design`, `banner-design`, `slides`):**

Install `claudekit-cli`:
```powershell
npm install -g claudekit-cli
```

Initialize Engineering kit:
```powershell
ck init -g --kit engineer
```

Initialize Marketing kit:
```powershell
ck init -g --kit marketing
```

*(Or copy the shared ClaudeKit skill folders into `%USERPROFILE%\.claude\skills\`.)*

**Register MCPs for Claude Code:**

Add Context7:
```powershell
claude mcp add context7 -- npx -y @upstash/context7-mcp
```

Add `@heroui/react-mcp`:
```powershell
claude mcp add heroui-react -- npx -y @heroui/react-mcp
```

Add Figma:
```powershell
claude mcp add --transport http figma https://mcp.figma.com/mcp
```

### B. Claude Desktop Chat / Cowork (Cloud UI)

Claude Desktop Chat ignores `%USERPROFILE%\.claude\skills\` and requires `.zip` uploads:

1. Open **Settings -> Capabilities** and enable **Code execution and file creation**.
2. Zip each installed skill folder (`SKILL.md` inside):
   ```powershell
   $skills = @("ui-ux-pro-max", "design-taste-frontend", "design-system", "ui-styling", "brand", "design", "banner-design", "slides")
   $out = "$env:USERPROFILE\Desktop\claude-skills-zips"
   New-Item -ItemType Directory -Force -Path $out | Out-Null
   foreach ($s in $skills) {
     $src = "$env:USERPROFILE\.agents\skills\$s"
     if (Test-Path $src) { Compress-Archive -Path $src -DestinationPath "$out\$s.zip" -Force }
   }
   ```
3. Go to **Settings -> Capabilities -> Skills -> Upload Skill**, upload each `.zip`, and toggle it **ON**.
4. Add MCPs to `%APPDATA%\Claude\claude_desktop_config.json`, then quit Claude Desktop from the system tray and reopen:
   ```json
   {
     "mcpServers": {
       "context7": {
         "command": "npx",
         "args": ["-y", "@upstash/context7-mcp"]
       },
       "heroui-react": {
         "command": "npx",
         "args": ["-y", "@heroui/react-mcp"]
       },
       "figma": {
         "command": "npx",
         "args": ["-y", "mcp-remote", "https://mcp.figma.com/mcp"]
       }
     }
   }
   ```

---

## 2. OpenCode Windows App

OpenCode auto-loads `AGENTS.md`, `<repo>\.agents\skills\`, and global skills in `%USERPROFILE%\.config\opencode\skills\`.

### Install Skills (PowerShell)

**`ui-ux-pro-max`:**
```powershell
npx skills add nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max -g -a opencode
```

**`design-taste-frontend`:**
```powershell
npx skills add Leonxlnx/taste-skill -g -a opencode
```

**`react-best-practices`:**
```powershell
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices -g -a opencode
```

**`firecrawl-website-design-clone` (optional, requires `FIRECRAWL_API_KEY`):**
```powershell
npx skills add firecrawl/skills --skill firecrawl-website-design-clone -g -a opencode
```

**ClaudeKit skills (`design-system`, `ui-styling`, `brand`, `design`, `banner-design`, `slides`):**

Install `claudekit-cli`:
```powershell
npm install -g claudekit-cli
```

Initialize Engineering kit:
```powershell
ck init -g --kit engineer
```

Initialize Marketing kit:
```powershell
ck init -g --kit marketing
```

*(Or copy the shared ClaudeKit skill folders into `%USERPROFILE%\.config\opencode\skills\`.)*

### Configure MCPs

Add Context7, HeroUI, and Figma to `%USERPROFILE%\.config\opencode\opencode.jsonc`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "context7": {
      "type": "local",
      "command": ["npx", "-y", "@upstash/context7-mcp"]
    },
    "heroui-react": {
      "type": "local",
      "command": ["npx", "-y", "@heroui/react-mcp"]
    },
    "figma": {
      "type": "remote",
      "url": "https://mcp.figma.com/mcp"
    }
  }
}
```

Open `ResearchBridge` in OpenCode and authenticate Figma when prompted.

---

## 3. Antigravity Windows App

Antigravity auto-loads `AGENTS.md` and `<repo>\.agents\skills\`, plus global skills in `%USERPROFILE%\.gemini\config\skills\`.

### Install Standalone UI/UX Skills (PowerShell)

**`ui-ux-pro-max`:**
```powershell
npx skills add nextlevelbuilder/ui-ux-pro-max-skill --skill ui-ux-pro-max -g -a antigravity
```

**`design-taste-frontend`:**
```powershell
npx skills add Leonxlnx/taste-skill -g -a antigravity
```

**`firecrawl-website-design-clone` (optional, requires `FIRECRAWL_API_KEY`):**
```powershell
npx skills add firecrawl/skills --skill firecrawl-website-design-clone -g -a antigravity
```

**ClaudeKit skills (`design-system`, `ui-styling`, `brand`, `design`, `banner-design`, `slides`):**

Install `claudekit-cli`:
```powershell
npm install -g claudekit-cli
```

Initialize Engineering kit (`design-system`, `ui-styling`):
```powershell
ck init -g --kit engineer
```

Initialize Marketing kit (`brand`, `design`, `banner-design`, `slides`):
```powershell
ck init -g --kit marketing
```

*(If you do not have ClaudeKit access, extract the team's shared skill folders directly into `%USERPROFILE%\.gemini\config\skills\`.)*

### Plugins & MCPs

1. Open **Antigravity -> Plugins Manager** and install/connect: **Figma**, **Vercel**, **Supabase**, **Context7**, and **Superpowers** (gives you all `figma-*` skills, `react-best-practices`, `verification`, and `context7-mcp`).
2. Add `@heroui/react-mcp` to `%USERPROFILE%\.gemini\config\mcp_config.json`:
   ```json
   {
     "mcpServers": {
       "heroui-react": {
         "command": "npx",
         "args": ["-y", "@heroui/react-mcp"]
       }
     }
   }
   ```
3. Open the `ResearchBridge` folder in Antigravity and verify the skills appear.

---

## 4. Installed UI/UX Skills Inventory (Reference Machine)

### Standalone Skills (`~/.agents/skills/`)

| Skill | Source | Role in ResearchBridge |
| :--- | :--- | :--- |
| `ui-ux-pro-max` | `nextlevelbuilder/ui-ux-pro-max-skill` | UI/UX styles, palettes, font pairings, 119 UX guidelines, charts, accessibility checks |
| `design-taste-frontend` | `Leonxlnx/taste-skill` | Anti-slop layout restraint, typography hierarchy, micro-interactions, browser gate |
| `design-system` | ClaudeKit (MIT) | 3-layer CSS tokens (`primitive -> semantic -> component`), spacing/type scales, token scripts |
| `ui-styling` | ClaudeKit (MIT) | Responsive layouts, dark/high-contrast theming, component state specs (apply with HeroUI v3) |
| `brand` | ClaudeKit | Brand voice, Sleek Modern IUB Academic identity, messaging consistency |
| `design` | ClaudeKit (MIT) | Umbrella skill for brand identity, tokens, icons, banners, and slide decks |
| `banner-design` | ClaudeKit (MIT) | Hero/banner art direction for `00 Landing` and demo assets |
| `slides` | ClaudeKit | HTML presentations with Chart.js and design tokens for capstone/HCI defense |
| `firecrawl-website-design-clone` | `firecrawl/skills` (optional) | Extracts visual tokens from reference sites into `DESIGN.md` |

### Plugin-Bundled Skills & Mandatory MCPs

| Plugin / MCP | Included Items | Role |
| :--- | :--- | :--- |
| **Figma Plugin (`figma`)** | `figma-use`, `figma-design-to-code`, `figma-code-connect`, `figma-generate-design`, `figma-generate-library`, `figma-implement-motion`, `figma-spec`, `figma-code-workflows`, `figma-create-new-file`, `figma-generate-diagram`, `figma-3d-transforms`, `figma-shaders`, `figma-use-motion`, `figma-use-slides`, `figma-use-figjam`, `figma-generative-plugins`, `figma-weave-workflows` *(plus `figma-swiftui`, unused)* | Inspect wireframes (`U1F2E4rnWtverH2hOebm4Q`), generate screens, and sync M1 primitives via Code Connect |
| **Vercel Plugin (`vercel-plugin`)** | `react-best-practices`, `verification` | React 19 / Next.js App Router performance, RSC boundaries, end-to-end verification |
| **Live Doc MCPs (Mandatory)** | `context7-mcp`, `@heroui/react-mcp` | Required by [AGENTS.md](../../AGENTS.md) for live HeroUI v3, Tailwind v4, Next.js, Drizzle, and Better Auth docs |
| **Antigravity Built-In** | `generative_ui` | Interactive inline HTML diagrams/walkthroughs in chat (built into Antigravity; no install needed) |

---

## 5. Linux vs. Windows Paths & Quick Fixes

| Purpose | Linux Path | Windows Path |
| :--- | :--- | :--- |
| Canonical `npx skills` store | `~/.agents/skills/` | `%USERPROFILE%\.agents\skills\` |
| Claude Code global skills | `~/.claude/skills/` | `%USERPROFILE%\.claude\skills\` |
| Claude Desktop MCP config | `~/.config/Claude/claude_desktop_config.json` | `%APPDATA%\Claude\claude_desktop_config.json` |
| OpenCode global skills | `~/.config/opencode/skills/` | `%USERPROFILE%\.config\opencode\skills\` |
| OpenCode MCP config | `~/.config/opencode/opencode.jsonc` | `%USERPROFILE%\.config\opencode\opencode.jsonc` |
| Antigravity global skills | `~/.gemini/config/skills/` | `%USERPROFILE%\.gemini\config\skills\` |
| Antigravity MCP config | `~/.gemini/config/mcp_config.json` | `%USERPROFILE%\.gemini\config\mcp_config.json` |

* **Symlink `EPERM` on Windows:** Turn on **Settings -> System -> For developers -> Developer Mode**, or copy skill folders directly into the agent's `skills\` folder.
* **PowerShell blocks `npx` / `ck`:** Run `Set-ExecutionPolicy RemoteSigned -Scope CurrentUser`.
* **Helper scripts fail on `python3`:** Ensure Python 3 is on `PATH` and disable the Store `python3.exe` alias under **Settings -> Apps -> Advanced app settings -> App execution aliases**.
