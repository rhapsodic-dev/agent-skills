import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import manifest from '../package.json' with { type: 'json' };

export const external = new Map(manifest.skills.flatMap(({ source, skills }) =>
  skills.map((name) => [name, source]),
));

// GitHub returns Git blob IDs. Normalize Windows text checkouts before comparing.
async function blobId(path) {
  let data = await readFile(path);
  if (!data.includes(0)) {
    data = Buffer.from(data.toString().replaceAll('\r\n', '\n'));
  }
  return createHash('sha1').update(`blob ${data.length}\0`).update(data).digest('hex');
}

async function localFiles(dir) {
  const files = await readdir(dir, { recursive: true, withFileTypes: true });
  const result = new Map();
  for (const file of files) {
    if (file.isFile()) {
      const path = join(file.parentPath, file.name);
      result.set(path.slice(dir.length + 1).replaceAll('\\', '/'), await blobId(path));
    }
  }
  return result;
}

async function githubTree(source) {
  const response = await fetch(`https://api.github.com/repos/${source}/git/trees/HEAD?recursive=1`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(response.statusText);
  const { tree, truncated } = await response.json();
  if (truncated) throw new Error('Incomplete GitHub tree');
  return tree;
}

export async function catalog(names, installed, skillsPath, getTree = githubTree) {
  const trees = new Map();
  return Promise.all([...names, ...external.keys()].map(async (name) => {
    const source = external.get(name);
    const skill = installed.get(name);
    const item = { name, source: source ?? 'bundled', status: 'not installed' };
    if (!skill) return item;
    if (source && skill.source && skill.source !== source) {
      return { ...item, status: 'installed from another source' };
    }

    try {
      let expected;
      if (source) {
        if (!trees.has(source)) trees.set(source, getTree(source));
        const tree = await trees.get(source);
        const prefix = `skills/${name}/`;
        expected = new Map(tree
          .filter(({ type, path }) => type === 'blob' && path.startsWith(prefix))
          .map(({ path, sha }) => [path.slice(prefix.length), sha]));
      } else {
        expected = await localFiles(join(skillsPath, name));
      }
      if (!expected.has('SKILL.md')) throw new Error('Missing skill');
      const actual = await localFiles(skill.path);
      const changed = actual.size !== expected.size ||
        [...expected].some(([file, id]) => actual.get(file) !== id);
      item.status = changed ? 'update available' : 'installed';
    } catch {
      item.status = 'installed, update check unavailable';
    }
    return item;
  }));
}
