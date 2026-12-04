import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
function launch(command, args, windowsVerbatimArguments = false) {
    return new Promise((resolve) => {
        try {
            const child = spawn(command, args, {
                detached: true,
                stdio: 'ignore',
                windowsHide: true,
                windowsVerbatimArguments,
            });
            // Some desktop launchers stay alive for the lifetime of the browser.
            const timer = setTimeout(() => resolve(child.pid !== undefined), 2_000);
            child.once('error', () => {
                clearTimeout(timer);
                resolve(false);
            });
            child.once('exit', (code) => {
                clearTimeout(timer);
                resolve(code === 0);
            });
            child.unref();
        }
        catch {
            resolve(false);
        }
    });
}
function isWsl() {
    if (process.env.WSL_DISTRO_NAME)
        return true;
    try {
        return /microsoft/i.test(readFileSync('/proc/version', 'utf8'));
    }
    catch {
        return false;
    }
}
export async function openBrowserUrl(url) {
    const match = /^http:\/\/127\.0\.0\.1:(\d{1,5})\/#token=[A-Za-z0-9_-]{32,128}$/.exec(url);
    if (!match || Number(match[1]) < 1 || Number(match[1]) > 65_535) {
        return { opened: false, reason: 'Invalid loopback launch URL.' };
    }
    const windowsArgs = ['/d', '/c', 'start', '""', url];
    let opened = false;
    switch (process.platform) {
        case 'darwin':
            opened = await launch('/usr/bin/open', [url]);
            break;
        case 'win32':
            opened = await launch(join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'cmd.exe'), windowsArgs, true);
            break;
        case 'linux':
            if (isWsl()) {
                opened = await launch('wslview', [url]) ||
                    await launch('/mnt/c/Windows/System32/cmd.exe', windowsArgs) ||
                    await launch('xdg-open', [url]);
            }
            else if (process.env.DISPLAY || process.env.WAYLAND_DISPLAY) {
                opened = await launch('xdg-open', [url]);
            }
            else {
                return { opened: false, reason: 'No graphical session detected.' };
            }
            break;
        default:
            return { opened: false, reason: 'No launcher for this platform.' };
    }
    return opened ? { opened } : { opened, reason: 'The browser launcher did not complete successfully.' };
}
