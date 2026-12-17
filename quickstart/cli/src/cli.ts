// Copyright (c) 2026, Digital Asset (Switzerland) GmbH and/or its affiliates. All rights reserved.
// SPDX-License-Identifier: 0BSD

import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Command, CommanderError } from 'commander';
import manifest from '../package.json' with { type: 'json' };
import { registerDoctor } from './commands/doctor.ts';
import { registerSetup } from './commands/setup.ts';
import type { CommandContext } from './lib/context.ts';
import { type Runner, realRunner } from './lib/exec.ts';
import { ExitError, exitUnless } from './lib/exit.ts';
import type { PromptIo } from './lib/prompts.ts';
import type { CommandDeps } from './lib/register.ts';
import { bad, paint } from './lib/style.ts';

/** Project discovery walks up from here when the working directory is not a project. */
const cliDir = dirname(fileURLToPath(import.meta.url));

/** Flags shared by every command. Accepted before the command name and after it. */
type SharedFlags = {
  /** `--project` path, relative to the working directory when not absolute. */
  project?: string;
};

/** Overrides tests pass into `runCli`. Omitted fields use the real process. */
type RunOptions = {
  /** Working directory for relative `--project` and for the upward search. Defaults to `process.cwd()`. */
  cwd?: string;
  /** Environment for defaults and `QS_DEBUG`. Defaults to `process.env`. */
  env?: Record<string, string | undefined>;
  /** Start of the fallback project search. Defaults to this source file's directory. */
  cliDir?: string;
  /** Host-command runner. Tests inject one. Doctor uses the real runner when this is omitted. */
  runner?: Runner;
};

/**
 * Parse `argv` and run one command. Returns a process status: 0 success, 1 command failure, 2 usage error.
 * `--help` and `--version` are handled before the project directory is resolved.
 * An unknown flag or command exits 2. A thrown command error exits 1 with the message on stderr,
 * unless `QS_DEBUG=1`, which also prints the stack. This function does not call `process.exit`.
 */
export async function runCli(argv: string[], io: PromptIo, options?: RunOptions): Promise<number> {
  /** Fresh program for this invocation, so one call cannot leak flags into the next. */
  const program = createProgram(io, options);
  try {
    await program.parseAsync(argv, { from: 'user' });
    return 0;
  } catch (error) {
    if (error instanceof ExitError) {
      if (error.message.length > 0) io.note(`${bad(error.message)}\n`);
      return error.status;
    }
    if (error instanceof CommanderError) return writeUsageError(program, error, io);
    const message = error instanceof Error ? error.message : String(error);
    io.note(`${bad(message)}\n`);
    if ((options?.env ?? process.env).QS_DEBUG === '1' && error instanceof Error) {
      io.note(`${paint('dim', error.stack ?? '')}\n`);
    }
    return 1;
  }
}

/**
 * Build the program. `exitOverride` and `configureOutput` are set before subcommands are added
 * so each subcommand inherits them and `parseAsync` throws instead of calling `process.exit`.
 * Each command module registers itself. The helpers it calls are defined below.
 */
function createProgram(io: PromptIo, options?: RunOptions): Command {
  const program = new Command();
  program
    .name('qs')
    .description('Run a local Canton Network quickstart.')
    .helpOption('-h, --help', 'Show help')
    .addHelpText('beforeAll', () => `${paint('bold', 'Canton Network Quickstart')}\n`)
    .configureHelp({
      styleTitle: (text: string) => paint('bold', text),
      styleCommandText: (text: string) => paint(['bold', 'cyan'], text),
      styleSubcommandText: (text: string) => paint('cyan', text),
      styleOptionText: (text: string) => paint('green', text),
      styleArgumentText: (text: string) => paint('yellow', text),
      styleDescriptionText: (text: string) => paint('dim', text),
    })
    .configureOutput({
      writeOut(text: string) {
        io.write(text);
      },
      writeErr(text: string) {
        io.note(text);
      },
      outputError(_text: string, _write: (text: string) => void) {
        // runCli writes the message, so usage errors share one exit code.
      },
    })
    .exitOverride()
    .enablePositionalOptions()
    .version(manifest.version, '-v, --version', 'Show version')
    .helpCommand('help [command]', 'Show help for a command');
  addSharedOptions(program);

  /**
   * Hooks the command modules use. `run` is declared below and hoisted,
   * so it is available when a command action later calls it.
   */
  const deps: CommandDeps = {
    addSharedOptions,
    run,
  };
  registerSetup(program, deps);
  registerDoctor(program, deps);

  return program;

  /**
   * Build the context for `command` and run `fn`.
   * A non-zero status becomes an `ExitError`, so `runCli` does not report success.
   */
  async function run(
    command: Command,
    fn: (ctx: CommandContext) => Promise<number>,
  ): Promise<void> {
    exitUnless(await fn(commandContext(command)));
  }

  /** Context for one action. `--project` is read from both sides of the command name. */
  function commandContext(command: Command): CommandContext {
    const project = projectFlag(command);
    return {
      io,
      env: options?.env ?? process.env,
      cwd: options?.cwd ?? process.cwd(),
      cliDir: options?.cliDir ?? cliDir,
      ...(project !== undefined ? { project } : {}),
      runner: options?.runner ?? realRunner(),
    };
  }
}

/**
 * Add `--project` to a command.
 * The root command and each subcommand both get it, so it works on either side of the command name.
 */
function addSharedOptions(command: Command): Command {
  return command.option(
    '--project <dir>',
    'Quickstart directory. Default: search upwards from the current directory',
  );
}

/** `--project` from the command, else from the nearest parent that has it. */
function projectFlag(command: Command): string | undefined {
  for (let current: Command | null = command; current; current = current.parent) {
    const { project } = current.opts<SharedFlags>();
    if (project !== undefined) return project;
  }
  return undefined;
}

/**
 * Write a Commander usage error and return 2. Commander has already written help and version,
 * which return 0. An unknown command also prints the top-level help.
 */
function writeUsageError(program: Command, error: CommanderError, io: PromptIo): number {
  if (
    error.code === 'commander.version' ||
    error.code === 'commander.helpDisplayed' ||
    error.code === 'commander.help'
  ) {
    return 0;
  }
  io.note(`${bad(error.message)}\n`);
  if (error.code === 'commander.unknownCommand') {
    io.note('\n');
    program.outputHelp();
  }
  return 2;
}
