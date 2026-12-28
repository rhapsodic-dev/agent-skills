# Agent Skills

A collection of reusable agent skills.

Install the published [`@rhapsodic/agent-skills`](https://npmx.dev/package/@rhapsodic/agent-skills) package with its bundled installer, which uses [`skills`](https://npmx.dev/package/skills) for skill selection and installation.

## Navigation

- [Installation](#installation)
  - [npm](#npm)
    - [Global installation](#global)
    - [Project-local installation](#project-local)
    - [Select specific skills](#select-specific-skills)
    - [skills-npm](#skills-npm)
  - [GitHub](#github)
- [Upgrading](#upgrading)
  - [Updates and removal](#updates-and-removal)
  - [Automatic upgrades with cron](#automatic-upgrades-with-cron)
- [Skills](#skills)
- [Development](#development)
- [Contributing](#contributing)

## Installation

### npm

Select skills interactively. The installer targets global Codex skills by default and preselects installed bundled skills in the installation menu:

```bash
npx @rhapsodic/agent-skills@latest
```

Use arrow keys to navigate, Space to select, and Enter to confirm. The optional `find-skills` skill is not installed. Bundled skills come from the selected npm release. Optional skills come from their GitHub repositories and require network access. To use a specific version, replace `@latest` with that version.

#### Global

Install every bundled skill for Codex at user scope from npm:

```bash
npx @rhapsodic/agent-skills@latest --yes
```

Global skills are available across repositories.

```bash
npx skills list --global --agent codex
```

#### Project-local

From the target project, use `--project` to install from npm:

```bash
npx @rhapsodic/agent-skills@latest --project --yes
```

Use project-local installation when the skills should apply only to that repository.

#### Select specific skills

Pass skill names to install only those skills without prompts:

```bash
npx @rhapsodic/agent-skills@latest --skill git-commit scss-bem
npx @rhapsodic/agent-skills@latest --project --skill scss-bem vue-best-practices nuxt pinia
```

To select skills interactively for Codex, omit `--skill` and `--yes`:

```bash
npx @rhapsodic/agent-skills@latest
```

List available skills without installing:

```bash
npx @rhapsodic/agent-skills@latest --list
```

Use `--agent <name>` to target another agent and `--global` to make the default scope explicit. The installer passes other installation options through to the `skills` CLI, including `--copy`. Use `--skill` or `--yes` when running without an interactive terminal.

#### skills-npm

[`skills-npm`](https://npmx.dev/package/skills-npm) discovers skills shipped inside npm dependencies and links them into the consuming project. It is project-scoped and does not install skills globally.

The package also declares a remote skill pack in the `skills` field. Clients that honor remote packs can fetch all listed GitHub skills. Use the installer above to choose individual skills.

```bash
npm install --save-dev @rhapsodic/agent-skills skills-npm
npx skills-npm setup
```

### GitHub

Alternatively, install directly from the [GitHub repository](https://github.com/rhapsodic-dev/agent-skills).

For all repositories:

```bash
npx skills add rhapsodic-dev/agent-skills --global --agent codex --skill '*' --yes
```

For the current project:

```bash
npx skills add rhapsodic-dev/agent-skills --agent codex --skill '*' --yes
```

## Upgrading

Run the installer with `@latest` and choose **Update skills** when changes are available. Review the selected skills before pressing Enter.

Upgrade the installed global Codex skills from this package:

```bash
npx @rhapsodic/agent-skills@latest
```

For project-local skills, run the command from the target project with `--project`; the menu will use project installations. To upgrade specific skills without prompts, pass their names with `--skill`, such as `--skill git-commit scss-bem`. Use `--yes` to install or upgrade every bundled skill.

To upgrade only already installed bundled skills without prompts:

```bash
npx --yes @rhapsodic/agent-skills@latest --upgrade
```

`--upgrade` replaces installed skill files with the versions bundled in the selected npm release. It skips bundled skills that are not installed and leaves skills with other names alone. If no bundled skills are installed, it exits successfully without installing anything. Add `--project` and run from the target project to upgrade that scope. `--yes` does not expand the selection when combined with `--upgrade`; `--skill`, `--all`, `--list`, and `--subagent` cannot be combined with it.

If you use `skills-npm`, update the dependency and refresh its project-local links:

```bash
npm install --save-dev @rhapsodic/agent-skills@latest
npx skills-npm setup
```

### Updates and removal

The menu and `--list` compare installed files with the selected npm release or the default branch on GitHub. `--list --json` returns the name, source and status of each skill. An **update available** label means the contents differ. Local edits also count, and reinstalling overwrites them. When GitHub is unavailable the menu shows an unknown update status. Select **Install or reinstall skills** to retry a specific skill.

Choose **Remove installed skills** in the menu or open the removal list directly. Only installed catalog entries are eligible. Unchecking a skill in the installation menu never removes it.

```bash
npx @rhapsodic/agent-skills@latest --remove
npx @rhapsodic/agent-skills@latest --project --remove --skill nuxt
```

Removal defaults to Codex and requires confirmation. If the skill is still shared, the menu asks separately before removing it for all agents in the same scope. For scripts, specify names with `--skill` and confirm with `--yes`. Agent-specific removal exits with an error if a shared installation remains. Use `--agent "*"` only when removal for all agents is intended.

### Automatic upgrades with cron

Set up daily upgrades at 03:00 for already installed global Codex skills:

```bash
npx --yes @rhapsodic/agent-skills@latest cron
```

Run this as the user who installed the skills, with that user's Node environment active. Setup requires `crontab`, `flock`, and `npx` on a Unix system; on Linux, install your distribution's cron service and enable it if needed. The command adds the job to your user crontab, preserves unrelated entries, and replaces its own entry when run again. Upgrades run on the cron service's timezone and use the latest published npm release.

Choose a different schedule with a quoted five-field cron expression. Numeric values, wildcards, ranges, lists, and steps are supported:

```bash
npx --yes @rhapsodic/agent-skills@latest cron --schedule '0 6 * * 1'
```

To schedule project-local upgrades, run setup from the target project:

```bash
npx --yes @rhapsodic/agent-skills@latest cron --project
```

Each project gets its own job. Setup captures the current Node executable directory, executable paths, `HOME`, and any `CODEX_HOME`, `XDG_CONFIG_HOME`, and `XDG_STATE_HOME` overrides, so jobs work without an interactive shell profile. Rerun setup after moving a Node installation; remove a project's job before moving or deleting that project.

Setup prints the log path. Runner scripts, append-only logs, and locks live under `${XDG_STATE_HOME:-$HOME/.local/state}/agent-skills/cron`. The job uses `flock` to skip overlapping runs. These jobs upgrade this package's installed bundled skills; they do not update `skills-npm` dependencies.

Remove the global job, or remove a project's job from that project directory:

```bash
npx --yes @rhapsodic/agent-skills@latest cron --remove
npx --yes @rhapsodic/agent-skills@latest cron --project --remove
```

Removal leaves the runner, logs, and lock files in place.

## Skills

### Bundled skills

- [`actions-workflows`](skills/actions-workflows/README.md): create or refactor readable GitHub Actions, Forgejo, and Gitea CI/release workflows.
- [`filament-page-constructor-block`](skills/filament-page-constructor-block/README.md): create or migrate blocks in Laravel Filament projects already using a page-constructor package.
- [`filament-resources`](skills/filament-resources/README.md): create, migrate, or update Filament resources in Laravel applications.
- [`git-commit`](skills/git-commit/README.md): plan, review, or create Git commits.
- [`laravel-migrations`](skills/laravel-migrations/README.md): create Laravel database migrations through Artisan.
- [`manage-projects`](skills/manage-projects/README.md): run, test, build, or troubleshoot Laravel Docker Compose projects using `./manage` and `.manage.json`.
- [`nuxt-histoire-stories`](skills/nuxt-histoire-stories/README.md): add or update colocated Vue stories in Nuxt Histoire projects with typed playgrounds and shared-layer discovery.
- [`project-skill-creator`](skills/project-skill-creator/README.md): create or update project-local agent skills from a project's workflows and conventions.
- [`scss-bem`](skills/scss-bem/README.md): write or refactor component SCSS using BEM naming.
- [`typescript-authoring`](skills/typescript-authoring/README.md): write, review, or refactor TypeScript with readable formatting, precise types, and explicit control flow.
- [`vue-component-authoring`](skills/vue-component-authoring/README.md): create, split, or refactor Vue 3 components with typed contracts and stable imports or Nuxt registration.
- [`worksession`](skills/worksession/README.md): manage persistent workspace services and interactive terminals through the `worksession` CLI.

### Optional GitHub skills

| Source | Skills |
| --- | --- |
| [Google Chrome](https://github.com/GoogleChrome/modern-web-guidance) | `modern-web-guidance` |
| [Vue.js AI](https://github.com/vuejs-ai/skills) | `vue-best-practices`, `vue-debug-guides` |
| [Anthony Fu](https://github.com/antfu/skills) | `nuxt`, `pinia` |
| [VueUse](https://github.com/vueuse/skills) | `vueuse-functions` |
| [Ponytail](https://github.com/DietrichGebert/ponytail) | `ponytail`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`, `ponytail-review`, `ponytail-task-to-pr` |

The installer fetches these only on selection. Bare `--yes`, `--upgrade`, cron and direct installation from this GitHub repository cover bundled skills only.

## Development

See [DEVELOPMENT.md](DEVELOPMENT.md) for installing skills from a local checkout.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for contribution guidelines and validation steps.
