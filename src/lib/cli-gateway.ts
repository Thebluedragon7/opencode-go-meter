// SPDX-License-Identifier: GPL-2.0-or-later

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import {
    buildInfoInvocation,
    buildLimitsInvocation,
    buildStatsInvocation,
    classifyCliFailure,
    normalizeBinary,
    parseCliJson,
    type CliInvocation,
} from './cli-protocol.ts';
import { DEFAULT_OPENCODE_BINARY } from './constants.ts';
import { isAppError } from './errors.ts';
import { parseServerInfo, parseSessionStats, parseUsageLimits } from './usage-model.ts';
import {
    AppError,
    type ServerInfo,
    type StatsRange,
    type TokenSummary,
    type UsageGateway,
    type UsageSnapshot,
} from './types.ts';

interface ProcessResult {
    stdout: string;
    stderr: string;
    exitStatus: number | null;
    signal: number | null;
}

function executableExists(path: string): boolean {
    return GLib.file_test(path, GLib.FileTest.IS_EXECUTABLE);
}

function fallbackCandidates(): string[] {
    const home = GLib.get_home_dir();
    return [
        GLib.build_filenamev([home, '.opencode', 'bin', 'opencode']),
        GLib.build_filenamev([home, '.local', 'bin', 'opencode']),
        GLib.build_filenamev([home, '.local', 'share', 'mise', 'shims', 'opencode']),
    ];
}

export function resolveOpencodeBinary(preferred: string): string {
    const binary = normalizeBinary(preferred);

    if (binary.includes('/')) {
        if (executableExists(binary)) {
            return binary;
        }

        throw new AppError('cli-missing');
    }

    const resolved = GLib.find_program_in_path(binary);
    if (resolved) {
        return resolved;
    }

    if (binary === DEFAULT_OPENCODE_BINARY) {
        for (const candidate of fallbackCandidates()) {
            if (executableExists(candidate)) {
                return candidate;
            }
        }
    }

    throw new AppError('cli-missing');
}

export class CliGateway implements UsageGateway {
    private readonly _binary: string;
    private readonly _active = new Map<Gio.Cancellable, Gio.Subprocess>();

    constructor(binary: string) {
        this._binary = normalizeBinary(binary);
    }

    getResolvedBinary(): string {
        return resolveOpencodeBinary(this._binary);
    }

    async fetchInfo(): Promise<ServerInfo> {
        const raw = await this._run(buildInfoInvocation(this._binary));
        return parseServerInfo(raw);
    }

    async fetchLimits(): Promise<UsageSnapshot> {
        const raw = await this._run(buildLimitsInvocation(this._binary));
        return parseUsageLimits(raw, Date.now());
    }

    async fetchStats(range: StatsRange): Promise<TokenSummary> {
        const raw = await this._run(buildStatsInvocation(this._binary, range));
        return parseSessionStats(raw);
    }

    cancelAll(): void {
        for (const [cancellable, subprocess] of this._active) {
            cancellable.cancel();
            if (!subprocess.get_if_exited()) {
                subprocess.force_exit();
            }
        }

        this._active.clear();
    }

    private async _run(invocation: CliInvocation): Promise<unknown> {
        const binary = resolveOpencodeBinary(this._binary);
        const argv = [binary, ...invocation.argv.slice(1)];

        let subprocess: Gio.Subprocess;
        try {
            subprocess = Gio.Subprocess.new(
                argv,
                Gio.SubprocessFlags.STDOUT_PIPE | Gio.SubprocessFlags.STDERR_PIPE,
            );
        } catch {
            throw new AppError('cli-missing');
        }

        const cancellable = new Gio.Cancellable();
        this._active.set(cancellable, subprocess);

        let timedOut = false;
        let timeoutSource = 0;
        timeoutSource = GLib.timeout_add_seconds(
            GLib.PRIORITY_DEFAULT,
            invocation.timeoutSeconds,
            () => {
                timedOut = true;
                timeoutSource = 0;
                cancellable.cancel();
                if (!subprocess.get_if_exited()) {
                    subprocess.force_exit();
                }
                return GLib.SOURCE_REMOVE;
            },
        );

        try {
            const result = await this._communicate(subprocess, cancellable);
            if (timedOut) {
                throw new AppError('timeout');
            }

            if (cancellable.is_cancelled()) {
                throw new AppError('cancelled');
            }

            if (result.exitStatus !== 0) {
                throw classifyCliFailure({
                    timedOut,
                    cancelled: cancellable.is_cancelled(),
                    exitStatus: result.exitStatus,
                    signal: result.signal,
                    stderr: result.stderr,
                });
            }

            return parseCliJson(result.stdout);
        } catch (error) {
            if (timedOut) {
                throw new AppError('timeout');
            }

            if (isAppError(error)) {
                throw error;
            }

            if (cancellable.is_cancelled()) {
                throw new AppError('cancelled');
            }

            throw new AppError('cli-failed');
        } finally {
            if (timeoutSource !== 0) {
                GLib.source_remove(timeoutSource);
            }

            this._active.delete(cancellable);
            if (!subprocess.get_if_exited()) {
                subprocess.force_exit();
            }
        }
    }

    private _communicate(
        subprocess: Gio.Subprocess,
        cancellable: Gio.Cancellable,
    ): Promise<ProcessResult> {
        return new Promise<ProcessResult>((resolve, reject) => {
            subprocess.communicate_utf8_async(null, cancellable, (process, result) => {
                if (!process) {
                    reject(new AppError('unknown'));
                    return;
                }

                try {
                    const [encoded, stdout, stderr] = process.communicate_utf8_finish(result);
                    if (!encoded) {
                        reject(new AppError('protocol'));
                        return;
                    }

                    resolve({
                        stdout,
                        stderr,
                        exitStatus: process.get_if_exited() ? process.get_exit_status() : null,
                        signal: process.get_if_signaled() ? process.get_term_sig() : null,
                    });
                } catch (error) {
                    reject(error);
                }
            });
        });
    }
}
