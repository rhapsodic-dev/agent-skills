#!/usr/bin/env node

import { execFileSync, spawnSync } from 'node:child_process';
import { access, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { confirm, isCancel, multiselect, select } from '@clack/prompts';
import { catalog, external } from './catalog.mjs';

const cliPath = fileURLToPath(import.meta.resolve('skills/bin/cli.mjs'));
const skillsPath = fileURLToPath(new URL('../skills/', import.meta.url));

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

async function main(argv) {
  const args = normalizeArguments(argv);

  if (args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }

  if (args[0] === 'cron') {
    const { configureCron } = await import('./cron.mjs');
    configureCron(args.slice(1));
    return;
  }

  const options = parseInstallOptions(args);
  validateInstallOptions(options);

  const selected = await selectSkills(options);

  if (selected === null) {
    return;
  }

  if (options.upgrade && selected.length === 0) {
    const message = options.forwarded.includes('--json')
      ? '[]'
      : 'No installed bundled skills to upgrade.';

    console.log(message);
    return;
  }

  if (options.remove) {
    await removeSkills(options, selected);
  } else {
    installFromSources(options, selected);
  }
}

function normalizeArguments(argv) {
  return argv.flatMap((arg) => {
    for (const option of ['--agent', '--skill']) {
      if (arg.startsWith(`${option}=`)) {
        return [option, arg.slice(option.length + 1)];
      }
    }

    return [arg];
  });
}

function parseInstallOptions(args) {
  const project = args.includes('--project');
  const global = args.includes('--global') || args.includes('-g');

  if (project && global) {
    throw new Error('Choose either --project or --global.');
  }

  const forwarded = args.filter((arg) => {
    return arg !== '--project' && arg !== '--upgrade' && arg !== '--remove';
  });
  const agentValues = valuesAfter(forwarded, ['--agent', '-a']);
  const skillValues = valuesAfter(forwarded, ['--skill', '-s']);
  const usesSubagents = forwarded.includes('--subagent');
  const usesAllAgents = forwarded.includes('--all');
  const needsDefaultAgent = agentValues === null &&
    !usesAllAgents && !usesSubagents;
  const installAll = ['--yes', '-y', '--all'].some((flag) => {
    return forwarded.includes(flag);
  });

  return {
    project,
    forwarded,
    agentValues,
    skillValues,
    installAll,
    remove: args.includes('--remove'),
    upgrade: args.includes('--upgrade'),
    listing: forwarded.includes('--list') || forwarded.includes('-l'),
    scopeArgs: project || global ? [] : ['--global'],
    agentArgs: needsDefaultAgent ? ['--agent', 'codex'] : [],
    agents: agentValues ?? (usesSubagents ? ['eve'] : ['codex']),
  };
}

function validateInstallOptions(options) {
  const { agentValues, skillValues, forwarded, upgrade, listing } = options;

  if (agentValues?.length === 0 || skillValues?.length === 0) {
    throw new Error('--agent and --skill require at least one value.');
  }

  if (options.remove && (upgrade || listing || forwarded.some((flag) =>
    ['--all', '--subagent', '--json'].includes(flag)))) {
    throw new Error('--remove cannot be combined with --upgrade, --list, --all, --json or --subagent.');
  }
  if (options.remove && (!process.stdin.isTTY || !process.stdout.isTTY) &&
    (!skillValues || !options.installAll)) {
    throw new Error('Noninteractive removal requires --skill <names> and --yes.');
  }

  const hasUpgradeConflict = listing ||
    forwarded.includes('--all') ||
    skillValues !== null ||
    forwarded.includes('--subagent');

  if (upgrade && hasUpgradeConflict) {
    throw new Error(
      '--upgrade cannot be combined with --list, --all, --skill, or --subagent.',
    );
  }

  const requiresSelection = !upgrade && !listing &&
    !options.installAll && skillValues === null;
  const hasTerminal = process.stdin.isTTY && process.stdout.isTTY;
  const noninteractive = forwarded.includes('--json') || !hasTerminal;

  if (requiresSelection && noninteractive) {
    throw new Error(
      'Interactive selection requires a terminal. ' +
      'Use --skill <names>, --yes, or --upgrade for noninteractive installation.',
    );
  }
}

async function selectSkills(options) {
  const { upgrade, listing, installAll, skillValues } = options;

  if (!upgrade && !listing && !options.remove && (installAll || skillValues)) {
    return skillValues ?? [];
  }

  const available = await bundledSkills();
  const installed = installedSkills(options.project, options.agents);
  if (upgrade) {
    return available.filter((name) => installed.has(name));
  }

  const scope = options.project ? 'project' : 'global';
  const removable = [...available, ...external.keys()].filter((name) => installed.has(name));
  if (options.remove && skillValues) {
    if (skillValues.some((name) => !removable.includes(name))) {
      throw new Error('Only installed skills from this catalog can be removed.');
    }
    return skillValues;
  }

  const items = await catalog(available, installed, skillsPath);
  const label = ({ name, status }) => status === 'not installed' ? name : `${name} [${status}]`;
  if (listing) {
    console.log(options.forwarded.includes('--json')
      ? JSON.stringify(items, null, 2)
      : items.map((item) => `${label(item)}  (${item.source})`).join('\n'));
    return null;
  }

  const updates = items.filter((item) => item.status === 'update available');
  let action = options.remove ? 'remove' : 'install';
  if (!options.remove && removable.length) {
    action = await select({
      message: `Manage ${scope} skills (${options.agents.join(', ')})`,
      options: [
        { value: 'install', label: 'Install or reinstall skills' },
        ...(updates.length ? [{ value: 'update', label: `Update skills (${updates.length})` }] : []),
        { value: 'remove', label: 'Remove installed skills' },
      ],
    });
    if (isCancel(action)) return cancelled();
  }
  options.remove = action === 'remove';
  if (options.remove && !removable.length) {
    console.log('No installed catalog skills to remove.');
    return null;
  }
  const choices = options.remove ? items.filter(({ name }) => removable.includes(name))
    : action === 'update' ? updates : items;
  const choice = await multiselect({
    message: options.remove ? 'Select skills to remove'
      : action === 'update' ? 'Update selected skills (overwrites local changes)' : 'Select skills to install',
    options: choices.map((item) => ({
      value: item.name, label: label(item), hint: item.source,
    })),
    initialValues: action === 'update' ? updates.map(({ name }) => name)
      : options.remove ? [] : available.filter((name) => installed.has(name)),
    required: true,
  });
  return isCancel(choice) ? cancelled() : choice;
}

function cancelled() {
  console.log('Operation cancelled.');
  process.exitCode = 130;
  return null;
}

async function removeSkills(options, selected) {
  if (!options.installAll || !options.skillValues) {
    const accepted = await confirm({
      message: `Remove ${options.project ? 'project' : 'global'} skills for ${options.agents.join(', ')}: ${selected.join(', ')}?`,
      initialValue: false,
    });
    if (accepted !== true) return cancelled();
  }
  const remove = (names, agents) => execFileSync(process.execPath, [
    cliPath, 'remove', ...names, ...(options.project ? [] : ['--global']),
    ...agents, '--yes',
  ], { stdio: 'inherit' });
  const allAgents = options.agents.includes('*');
  remove(selected, allAgents ? [] : ['--agent', ...options.agents]);

  // A shared .agents/skills directory can remain visible after agent-only removal.
  const remaining = installedSkills(options.project, options.agents);
  const shared = selected.filter((name) => remaining.has(name));
  if (!shared.length) return;
  if (!allAgents && process.stdin.isTTY && process.stdout.isTTY && !options.installAll) {
    const accepted = await confirm({
      message: `Still present. Remove ${shared.join(', ')} for ALL agents in this ${options.project ? 'project' : 'global scope'}?`,
      initialValue: false,
    });
    if (accepted === true) {
      remove(shared, []);
      const after = installedSkills(options.project, options.agents);
      if (shared.every((name) => !after.has(name))) return;
    }
  }
  throw new Error(`Still installed in shared storage: ${shared.join(', ')}.`);
}

function installFromSources(options, selected) {
  const groups = Map.groupBy([...new Set(selected)], (name) =>
    external.get(name) ?? skillsPath,
  );
  if (!groups.size) groups.set(skillsPath, []);
  // Rebuild --skill per source. Never pass --all to an upstream repository.
  const forwarded = [];
  let readingNames = false;
  for (const arg of options.forwarded) {
    if (arg.startsWith('-')) {
      readingNames = arg === '--skill' || arg === '-s';
    }
    if (!readingNames && (arg !== '--all' || !selected.length)) {
      forwarded.push(arg);
    }
  }

  const json = forwarded.includes('--json');
  const results = [];
  for (const [source, names] of groups) {
    const args = [
      cliPath, 'add', source, ...forwarded, ...options.scopeArgs,
      ...options.agentArgs, ...(names.length ? ['--skill', ...names] : []), '--yes',
    ];
    const result = spawnSync(process.execPath, args, {
      stdio: ['inherit', json ? 'pipe' : 'inherit', 'inherit'],
      encoding: 'utf8',
    });
    if (result.error) {
      throw result.error;
    }
    if (json && result.stdout.trim()) {
      results.push(...JSON.parse(result.stdout));
    }
    if (result.status !== 0) {
      process.exitCode = result.status ?? 1;
      break;
    }
  }
  if (json) {
    console.log(JSON.stringify(results, null, 2));
  }
}

function valuesAfter(argv, flags) {
  let seen = false;
  const values = [];

  for (let i = 0; i < argv.length; i++) {
    if (!flags.includes(argv[i])) {
      continue;
    }

    seen = true;

    while (i + 1 < argv.length && !argv[i + 1].startsWith('-')) {
      values.push(argv[++i]);
    }
  }

  return seen ? values : null;
}

async function bundledSkills() {
  const entries = await readdir(skillsPath, { withFileTypes: true });
  const directories = entries.filter((entry) => entry.isDirectory());
  const names = await Promise.all(directories.map(async (entry) => {
    try {
      await access(join(skillsPath, entry.name, 'SKILL.md'));
      return entry.name;
    } catch {
      return null;
    }
  }));

  return names.filter(Boolean).sort();
}

function installedSkills(project, agents) {
  const listArgs = ['list'];

  if (!project) {
    listArgs.push('--global');
  }

  if (!agents.includes('*')) {
    listArgs.push('--agent', ...agents);
  }

  listArgs.push('--json');

  const output = execFileSync(process.execPath, [cliPath, ...listArgs], {
    encoding: 'utf8',
  });
  const listedSkills = JSON.parse(output);
  // Universal installs may have no detected agents in a fresh home or cron.
  return new Map(listedSkills.map((skill) => [skill.name, skill]));
}

function printHelp() {
  console.log(`Usage: npx @rhapsodic/agent-skills@latest [options]

Install for Codex globally by default. Installed bundled skills are preselected.
Select optional GitHub skills in the menu or by name with --skill.

  --project            Install in the current project instead
  --agent <agents>     Install for other agents
  --skill <skills>     Install named skills without the selection menu
  --yes                Install all bundled skills without prompts
  --upgrade            Upgrade only installed bundled skills without prompts
  --list               Show available skills and updates (supports --json)
  --remove             Remove selected installed skills (use --agent "*" for all agents)

Schedule unattended upgrades for installed Codex skills (requires crontab and flock):

  Set up daily upgrades at 03:00:
    npx --yes @rhapsodic/agent-skills@latest cron

  Schedule upgrades for the current project:
    npx --yes @rhapsodic/agent-skills@latest cron --project

  Use a custom five-field schedule:
    npx --yes @rhapsodic/agent-skills@latest cron --schedule "0 6 * * 1"

  Remove this scope's upgrade job (add --project for the current project):
    npx --yes @rhapsodic/agent-skills@latest cron --remove

Other skills add options are passed through. The optional find-skills skill is not installed.`);
}
