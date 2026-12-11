import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { rebaseSnapshotPath } from './snapshot-rebase.js';

describe('rebaseSnapshotPath', () => {
  it('returns the path when both roots match', () => {
    expect(rebaseSnapshotPath('/data/workspaces/s1', '/data/workspaces', '/data/workspaces')).toBe('/data/workspaces/s1');
  });

  it('returns the path when the broker has no configured root', () => {
    expect(rebaseSnapshotPath('/data/workspaces/s1', '/data/workspaces', undefined)).toBe('/data/workspaces/s1');
  });

  it('moves the workspace under the broker root', () => {
    const result = rebaseSnapshotPath('/data/workspaces/s1/.preflight', '/data/workspaces', '/host/workspaces');
    expect(result).toBe(path.resolve('/host/workspaces', 's1', '.preflight'));
  });

  it('works when the broker root sits on another drive', () => {
    const result = rebaseSnapshotPath('/data/workspaces/s1', '/data/workspaces', 'D:/host/workspaces');
    expect(result).toBe(path.resolve('D:/host/workspaces', 's1'));
  });

  it('works with a Windows API root', () => {
    const result = rebaseSnapshotPath('C:\\data\\workspaces\\s1', 'C:\\data\\workspaces', 'E:/host/workspaces');
    expect(result).toBe(path.resolve('E:/host/workspaces', 's1'));
  });

  it('rejects a workspace outside the API root', () => {
    expect(() => rebaseSnapshotPath('/etc', '/data/workspaces', 'D:/host/workspaces')).toThrow();
    expect(() => rebaseSnapshotPath('/data/workspaces', '/data/workspaces', 'D:/host/workspaces')).toThrow();
    expect(() => rebaseSnapshotPath('/data/workspaces-other/s1', '/data/workspaces', 'D:/host/workspaces')).toThrow();
  });
});
