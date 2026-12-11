import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const uri = process.env.OBSIDIAN_MONGODB_TEST_URI;
const restoreUri = process.env.OBSIDIAN_MONGODB_RESTORE_URI;
if (!process.env.OBSIDIAN_ALLOW_DISPOSABLE_MONGO_TESTS || !uri || !uri.includes('obsidian_phase3')) {
  console.error('Backup/restore verification requires OBSIDIAN_ALLOW_DISPOSABLE_MONGO_TESTS=1 and a disposable obsidian_phase3 URI.');
  process.exitCode = 2;
  process.exit();
}
if (!restoreUri || !restoreUri.includes('obsidian_phase3_restore')) {
  console.error('A disposable restore URI is required in OBSIDIAN_MONGODB_RESTORE_URI.');
  process.exitCode = 2;
  process.exit();
}

const has = (binary, args = ['--version']) => spawnSync(binary, args, { stdio: 'ignore' }).status === 0;

// Operators often have Docker but not the MongoDB database tools installed.
// In that case the same tools run inside the official mongo image.
function runInContainer(directory, tool, args) {
  const network = process.env.OBSIDIAN_BACKUP_DOCKER_NETWORK;
  const image = process.env.OBSIDIAN_BACKUP_TOOLS_IMAGE ?? 'mongo:7.0';
  execFileSync('docker', [
    'run', '--rm',
    ...(network ? ['--network', network] : []),
    '-v', `${directory}:/backup`,
    image, tool, ...args,
  ], { stdio: 'inherit' });
}

const directory = mkdtempSync(path.join(tmpdir(), 'obsidian-phase3-backup-'));
try {
  if (has('mongodump') && has('mongorestore')) {
    execFileSync('mongodump', ['--uri', uri, '--out', directory], { stdio: 'inherit' });
    execFileSync('mongorestore', ['--uri', restoreUri, '--drop', path.join(directory, 'obsidian_phase3')], { stdio: 'inherit' });
    console.log('MongoDB backup and restore verification completed with local database tools.');
  } else if (has('docker', ['info'])) {
    runInContainer(directory, 'mongodump', ['--uri', uri, '--out', '/backup']);
    runInContainer(directory, 'mongorestore', ['--uri', restoreUri, '--drop', '/backup/obsidian_phase3']);
    console.log('MongoDB backup and restore verification completed with containerised database tools.');
  } else {
    console.error('Backup/restore verification needs mongodump and mongorestore, or a running Docker daemon.');
    process.exitCode = 2;
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}
