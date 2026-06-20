import os from 'os';
import path from 'path';
import fs from 'fs';
import { spawn } from 'child_process';

const isWindows = os.platform() === 'win32';
let ptyModule = null;

try {
  const mod = await import('node-pty');
  ptyModule = mod.default || mod;
} catch (err) {
  console.warn('node-pty not available, using child_process fallback for terminal:', err.message);
}

export function createTerminalManager(wsBroadcast) {
  const terminals = new Map();

  function createTerminal(sessionId, projectDir) {
    if (terminals.has(sessionId)) {
      return terminals.get(sessionId);
    }

    const cwd = path.resolve(projectDir || process.cwd());
    if (!fs.existsSync(cwd)) {
      fs.mkdirSync(cwd, { recursive: true });
    }

    if (ptyModule) {
      try {
        const shell = isWindows ? 'powershell.exe' : (process.env.SHELL || '/bin/bash');
        const pty = ptyModule.spawn(shell, [], {
          name: 'xterm-256color',
          cols: 120,
          rows: 30,
          cwd,
          env: { ...process.env, TERM: 'xterm-256color' }
        });

        const terminal = {
          pty,
          outputHistory: '',
          sendCommand(command, callback, background = false) {
            let output = '';
            let resolved = false;

            const isServerCommand = /npm\s+run\s+dev|vite|npm\s+start|nodemon|node\s+index\.js/i.test(command);
            const runInBackground = background || isServerCommand;

            const dataHandler = (data) => {
              output += data;
            };

            const disposable = pty.onData(dataHandler);

            pty.write(command + '\r');

            if (runInBackground) {
              setTimeout(() => {
                if (!resolved) {
                  resolved = true;
                  disposable.dispose();
                  callback?.('Command started in background');
                }
              }, 3000);
            } else {
              // Wait for command to complete (heuristic: no output for 1.5s)
              let lastLen = 0;
              let checks = 0;
              const checker = setInterval(() => {
                checks++;
                if (output.length === lastLen && (output.length > 0 || checks > 1)) {
                  clearInterval(checker);
                  if (!resolved) {
                    resolved = true;
                    disposable.dispose();
                    callback?.(output || 'Command completed');
                  }
                }
                lastLen = output.length;
              }, 1500);

              // Timeout after 45s
              setTimeout(() => {
                clearInterval(checker);
                if (!resolved) {
                  resolved = true;
                  disposable.dispose();
                  callback?.(output || 'Command completed (timeout)');
                }
              }, 45000);
            }
          }
        };

        // Forward all pty output and save to history
        pty.onData((data) => {
          terminal.outputHistory += data.toString();
          if (terminal.outputHistory.length > 100000) {
            terminal.outputHistory = terminal.outputHistory.slice(-50000);
          }
          wsBroadcast({ type: 'terminal_output', sessionId, data: data.toString() });
        });

        terminals.set(sessionId, terminal);
        console.log(`✅ PTY terminal created for session ${sessionId} in ${cwd}`);
        return terminal;
      } catch (e) {
        console.warn('PTY spawn failed, falling back to child_process:', e.message);
      }
    }

    // Fallback: child_process
    const terminal = {
      cwd,
      outputHistory: '',
      sendCommand(command, callback, background = false) {
        const isServerCommand = /npm\s+run\s+dev|vite|npm\s+start|nodemon|node\s+index\.js/i.test(command);
        const runInBackground = background || isServerCommand;

        const proc = spawn(command, [], {
          cwd: this.cwd,
          shell: true,
          env: { ...process.env }
        });

        let output = '';
        let resolved = false;

        proc.stdout.on('data', (data) => {
          output += data.toString();
          terminal.outputHistory += data.toString();
          if (terminal.outputHistory.length > 100000) {
            terminal.outputHistory = terminal.outputHistory.slice(-50000);
          }
          wsBroadcast({ type: 'terminal_output', sessionId, data: data.toString() });
        });

        proc.stderr.on('data', (data) => {
          output += data.toString();
          terminal.outputHistory += data.toString();
          if (terminal.outputHistory.length > 100000) {
            terminal.outputHistory = terminal.outputHistory.slice(-50000);
          }
          wsBroadcast({ type: 'terminal_output', sessionId, data: data.toString() });
        });

        if (runInBackground) {
          setTimeout(() => {
            if (!resolved) {
              resolved = true;
              callback?.('Command started in background');
            }
          }, 2000);
        } else {
          proc.on('close', () => {
            if (!resolved) {
              resolved = true;
              callback?.(output || 'Command completed');
            }
          });
          proc.on('error', (err) => {
            if (!resolved) {
              resolved = true;
              callback?.(`Error: ${err.message}`);
            }
          });

          // 45s safety timeout for fallback processes
          setTimeout(() => {
            if (!resolved) {
              resolved = true;
              try { proc.kill(); } catch { /* process may already have exited */ }
              callback?.(output || 'Command completed (timeout)');
            }
          }, 45000);
        }
      }
    };

    terminals.set(sessionId, terminal);
    console.log(`✅ Fallback terminal created for session ${sessionId} in ${cwd}`);
    return terminal;
  }

  function resizeTerminal(sessionId, cols, rows) {
    const term = terminals.get(sessionId);
    if (term?.pty) {
      try { term.pty.resize(cols, rows); } catch { /* ignore resize failures from stale terminals */ }
    }
  }

  function writeToTerminal(sessionId, data) {
    const term = terminals.get(sessionId);
    if (term?.pty) {
      term.pty.write(data);
    }
  }

  function destroyTerminal(sessionId) {
    const term = terminals.get(sessionId);
    if (term?.pty) {
      try { term.pty.kill(); } catch { /* terminal may already be closed */ }
    }
    terminals.delete(sessionId);
  }

  return { createTerminal, resizeTerminal, writeToTerminal, destroyTerminal, terminals };
}
