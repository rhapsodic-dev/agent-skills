# Development

Install skills from a local checkout to try changes before publishing to npm.

## Installer development

Install dependencies and list the catalog with update status:

```bash
pnpm install
node bin/cli.mjs --list
```

From a target project, run the checkout's installer to test interactive selection:

```bash
node /path/to/agent-skills/bin/cli.mjs
```

The installer resolves skills relative to its own package. It defaults to global Codex installation, preselecting installed bundled skills. Use `--project` from the target project for project-local installation. The optional `find-skills` skill is not installed.

Add optional GitHub skills to the `skills` array in `package.json`. Use one object per repository with a `source` of `owner/repo` and a `skills` array of unique names. Each skill must live at `skills/<name>/SKILL.md` on the default branch. Update the README table and catalog test alongside the manifest. The installer compares installed files with the GitHub tree once per installed source per menu run. Use `--list --json` to inspect status without installing.

Use `node /path/to/agent-skills/bin/cli.mjs --upgrade` to refresh only already installed bundled skills without prompts. Add `--project` to target the current project. This uses the checkout's skill files; the cron examples in [README.md](README.md#automatic-upgrades-with-cron) use the latest published npm release instead.

Run `node /path/to/agent-skills/bin/cli.mjs cron` to set up the daily upgrade job, or add `--remove` to disable it. Add `--project` for the current project. Scheduled jobs fetch the latest published npm release even when setup runs from a checkout; publish a release with `--upgrade` support before using them. The cron tests use an isolated fake crontab and do not modify your real scheduled jobs.

## Global installation

Install every skill for Codex across repositories:

```bash
npx skills add /path/to/agent-skills --global --agent codex --skill '*' --yes
```

Replace `/path/to/agent-skills` with the path to this checkout.

## Project-local installation

Run this from the target project to install skills for that repository only:

```bash
npx skills add /path/to/agent-skills --agent codex --skill '*' --yes
```

## Testing changes

Re-run the installation command for the scope you are testing after changing a skill and before testing it. You can batch several edits before reinstalling.

Both the bundled installer and direct `skills add` commands use the [`skills` installer](https://github.com/vercel-labs/skills/blob/main/src/installer.ts), which copies files from the checkout into the installation directory. Its default symlinks point to that installed copy, so edits in the checkout do not update installed skills automatically. Reinstallation is also required when using `--copy`.

For installation from published releases, see [README.md](README.md#installation).
