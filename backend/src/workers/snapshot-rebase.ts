import path from 'node:path';

/**
 * Map a workspace path from the API's snapshot root to the broker's snapshot
 * root. The API can run in a container while the broker runs on the host, so
 * the two roots can differ. Docker then reads the broker root on the host, and
 * both sides see the same files.
 *
 * Only the part below the API root is used. A container path such as
 * /data/obsidian-workspaces has no drive letter, and the broker root can sit
 * on another drive. Comparing the whole API path with the host path would then
 * fail. A workspace outside the API root stays outside the broker root and is
 * rejected.
 */
function toPosix(value: string): string {
  return value.replace(/\\/g, '/');
}

function trimTrailingSlashes(value: string): string {
  return value.replace(/\/+$/, '') || '/';
}

export function rebaseSnapshotPath(
  workspacePath: string,
  requestRoot: string | undefined,
  configuredRoot: string | undefined,
): string {
  if (!configuredRoot || !requestRoot) return workspacePath;

  const from = trimTrailingSlashes(toPosix(requestRoot));
  const to = trimTrailingSlashes(toPosix(configuredRoot));
  if (from === to) return workspacePath;

  const relative = path.posix.relative(from, toPosix(workspacePath));
  if (
    relative === '' ||
    relative === '..' ||
    relative.startsWith('../') ||
    path.posix.isAbsolute(relative)
  ) {
    throw new Error('Workspace is outside the trusted snapshot root.');
  }

  return path.join(path.resolve(configuredRoot), ...relative.split('/'));
}
