# Dits for ChatGPT

A desktop-only ChatGPT plugin package for working with local Dits repositories through the installed Dits CLI.

## Important architecture decision

This first release is a **skills-only, desktop-execution plugin**. It does not declare a remote MCP server because Dits is currently local-first and does not provide a supported hosted repository service, hosted authentication, or remote authorization. A cloud-hosted ChatGPT MCP endpoint must not be pointed at a user's local filesystem or at Dits' unauthenticated `serve` command.

The plugin requires local execution and therefore is intended for supported desktop surfaces. OpenAI currently limits local MCP plugin submissions to approved partners; this package avoids claiming an MCP integration and uses the documented skills-only desktop path.

## Contents

- `plugin.json`: portable plugin identity and OpenAI desktop-only metadata.
- `skills/dits-operator/SKILL.md`: safe operating instructions for the local Dits CLI.

## Requirements

- A supported ChatGPT desktop environment with local execution enabled.
- Dits installed and available as `dits` on PATH.
- A local Dits repository selected by the user.
- Independent backups for important data; Dits remains alpha.

## Validation

Run `python scripts/validate_plugin.py` from the repository root. This checks the plugin manifest, skill frontmatter, desktop-only flag, and absence of undeclared MCP endpoints. It is a structural preflight, not OpenAI's server-side review or approval.

## Upload

Package the contents of this `chatgpt-plugin/` directory as the ZIP root. Do not zip the parent repository. Upload the ZIP in the OpenAI Platform Plugins submission flow and select the skills-only path. If the portal rejects `requires_local_executor`, ask OpenAI whether the submitting organization is enabled for desktop-only plugin submissions.

This package does not contain reviewer credentials, a hosted MCP URL, a demo recording, or a submission approval. Those are not applicable or cannot be truthfully supplied for this skills-only release.
