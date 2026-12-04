import { promises as fs } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { constants, DatabaseSync } from 'node:sqlite';
import { IngestError, openRegularFile, safePath, sameFile } from './safe-fs.js';
const stagedFiles = new Set();
function unchanged(a, b) {
    return sameFile(a, b) && a.size === b.size && a.mtimeNs === b.mtimeNs && a.ctimeNs === b.ctimeNs;
}
async function sourceStat(path, optional = false) {
    try {
        const { stat } = await safePath(path, dirname(path));
        if (!stat.isFile())
            throw new IngestError('UNSAFE_PATH');
        return stat;
    }
    catch (error) {
        if (optional && error.code === 'ENOENT')
            return null;
        throw error;
    }
}
export async function stageSqliteReadOnly(sourceDbPath, stagingDir, signal) {
    signal?.throwIfAborted();
    const source = (await safePath(sourceDbPath)).path;
    const wal = source + '-wal';
    const journal = source + '-journal';
    const before = [await sourceStat(source), await sourceStat(wal, true)];
    // A nonempty rollback journal might require recovery. Treat it conservatively.
    if ((await sourceStat(journal, true))?.size)
        throw new IngestError('SQLITE_HOT_JOURNAL');
    const root = await safePath(stagingDir);
    if (!root.stat.isDirectory())
        throw new IngestError('UNSAFE_PATH');
    const privateDir = await fs.mkdtemp(join(root.path, 'sqlite-'));
    const stagedPath = join(privateDir, basename(source));
    const cleanup = async () => {
        stagedFiles.delete(stagedPath);
        await fs.rm(privateDir, { recursive: true, force: true, maxRetries: 3 });
    };
    let bytesRead = 0;
    try {
        await fs.chmod(privateDir, 0o700);
        const chunk = Buffer.allocUnsafe(64 * 1024);
        for (const [i, path] of [source, wal].entries()) {
            const expected = before[i];
            if (!expected)
                continue;
            const { handle, stat } = await openRegularFile(path, dirname(source));
            try {
                if (!unchanged(expected, stat))
                    throw new IngestError('SQLITE_CHANGED', bytesRead);
                const out = await fs.open(i ? stagedPath + '-wal' : stagedPath, 'wx', 0o600);
                try {
                    let remaining = Number(stat.size);
                    while (remaining > 0) {
                        signal?.throwIfAborted();
                        const read = await handle.read(chunk, 0, Math.min(chunk.length, remaining), null);
                        bytesRead += read.bytesRead;
                        if (!read.bytesRead)
                            throw new IngestError('SQLITE_CHANGED', bytesRead);
                        remaining -= read.bytesRead;
                        for (let written = 0; written < read.bytesRead;) {
                            const result = await out.write(chunk, written, read.bytesRead - written, null);
                            if (!result.bytesWritten)
                                throw new IngestError('SQLITE_COPY_FAILED', bytesRead);
                            written += result.bytesWritten;
                        }
                    }
                    if (!unchanged(expected, await handle.stat({ bigint: true }))) {
                        throw new IngestError('SQLITE_CHANGED', bytesRead);
                    }
                }
                finally {
                    await out.close();
                }
            }
            finally {
                await handle.close();
            }
        }
        if ((await sourceStat(journal, true))?.size)
            throw new IngestError('SQLITE_HOT_JOURNAL', bytesRead);
        for (const [i, path] of [source, wal].entries()) {
            const initial = before[i];
            const current = await sourceStat(path, true);
            if (initial ? !current || !unchanged(initial, current) : current) {
                throw new IngestError('SQLITE_CHANGED', bytesRead);
            }
        }
        stagedFiles.add(stagedPath);
        return { stagedPath, bytesRead, hasWal: before[1] != null, cleanup };
    }
    catch (error) {
        await cleanup();
        if (signal?.aborted || error instanceof IngestError)
            throw error;
        throw new IngestError('SQLITE_COPY_FAILED', bytesRead);
    }
}
const sessionColumns = ['id', 'directory', 'parent_id', 'project_id', 'time_created', 'time_updated', 'data'];
const messageColumns = ['id', 'session_id', 'time_created', 'time_updated', 'data', 'role', 'type'];
const partColumns = ['id', 'message_id', 'session_id', 'time_created', 'data', 'type', 'call_id', 'ordinal'];
export const openCodeColumns = {
    session: sessionColumns, session_v2: sessionColumns, message: messageColumns, session_message: messageColumns,
    part: partColumns, session_part: partColumns, project: ['id', 'worktree'],
};
const allowedColumns = new Map(Object.entries({
    ...openCodeColumns, cursordiskkv: ['key', 'value'], itemtable: ['key', 'value'],
}));
export function openHardenedSqlite(stagedPath, allowedTables) {
    if (!stagedFiles.has(stagedPath))
        throw new IngestError('SQLITE_UNSTAGED');
    const allowed = new Set(Array.from(allowedTables, table => table.toLowerCase()).filter(table => allowedColumns.has(table)));
    const db = new DatabaseSync(stagedPath, {
        readOnly: true,
        allowExtension: false,
        enableDoubleQuotedStringLiterals: false,
    });
    try {
        db.enableDefensive(true);
        db.exec('PRAGMA query_only = ON; PRAGMA trusted_schema = OFF');
        db.setAuthorizer((action, table, column, schema, caller) => {
            if (caller)
                return constants.SQLITE_DENY;
            if (action === constants.SQLITE_SELECT)
                return constants.SQLITE_OK;
            if (action === constants.SQLITE_READ && schema === 'main' && table && allowed.has(table.toLowerCase()) &&
                (!column || allowedColumns.get(table.toLowerCase())?.includes(column.toLowerCase()))) {
                return constants.SQLITE_OK;
            }
            return constants.SQLITE_DENY;
        });
        return db;
    }
    catch {
        db.close();
        throw new IngestError('SQLITE_OPEN_FAILED');
    }
}
