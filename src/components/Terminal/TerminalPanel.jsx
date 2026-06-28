import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebLinksAddon } from '@xterm/addon-web-links';
import wsManager from '../../utils/websocket';
import '@xterm/xterm/css/xterm.css';
import './Terminal.css';

export default function TerminalPanel({ sessionId, projectName }) {
  const terminalRef = useRef(null);
  const xtermRef = useRef(null);
  const fitAddonRef = useRef(null);
  const initRef = useRef(false);

  useEffect(() => {
    if (initRef.current || !terminalRef.current) return;
    initRef.current = true;

    const xterm = new Terminal({
      theme: {
        background: '#0a0a0f',
        foreground: '#e8e8f0',
        cursor: '#6c5ce7',
        cursorAccent: '#0a0a0f',
        selectionBackground: 'rgba(108, 92, 231, 0.3)',
        black: '#0a0a0f',
        red: '#ff7675',
        green: '#00cec9',
        yellow: '#fdcb6e',
        blue: '#74b9ff',
        magenta: '#a29bfe',
        cyan: '#81ecec',
        white: '#e8e8f0',
        brightBlack: '#636e72',
        brightRed: '#ff7675',
        brightGreen: '#55efc4',
        brightYellow: '#ffeaa7',
        brightBlue: '#74b9ff',
        brightMagenta: '#a29bfe',
        brightCyan: '#81ecec',
        brightWhite: '#ffffff',
      },
      fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
      fontSize: 13,
      lineHeight: 1.4,
      cursorBlink: true,
      cursorStyle: 'bar',
      scrollback: 5000,
      allowProposedApi: true,
    });

    const fitAddon = new FitAddon();
    const webLinksAddon = new WebLinksAddon();

    xterm.loadAddon(fitAddon);
    xterm.loadAddon(webLinksAddon);
    xterm.open(terminalRef.current);

    setTimeout(() => {
      try { fitAddon.fit(); } catch { /* terminal may not be measurable yet */ }
    }, 100);

    xtermRef.current = xterm;
    fitAddonRef.current = fitAddon;

    // User keyboard input -> WS -> backend terminal
    xterm.onData((data) => {
      wsManager.send({ type: 'terminal_input', sessionId, data });
    });

    // Init terminal on backend
    wsManager.send({ type: 'terminal_init', sessionId, projectName });

    // Listen for terminal output
    const unsub = wsManager.on('terminal_output', (msg) => {
      if (msg.sessionId === sessionId) {
        xterm.write(msg.data);
      }
    });

    // Listen for terminal history replay
    const unsubHistory = wsManager.on('terminal_history', (msg) => {
      if (msg.sessionId === sessionId) {
        xterm.clear();
        xterm.write(msg.data);
      }
    });

    // Resize observer
    const resizeObserver = new ResizeObserver(() => {
      try {
        fitAddon.fit();
        wsManager.send({
          type: 'terminal_resize',
          sessionId,
          cols: xterm.cols,
          rows: xterm.rows
        });
      } catch { /* terminal may be disposed during resize */ }
    });
    resizeObserver.observe(terminalRef.current);

    return () => {
      unsub();
      unsubHistory();
      resizeObserver.disconnect();
      xterm.dispose();
      initRef.current = false;
    };
  }, [sessionId, projectName]);

  return (
    <div className="terminal-panel">
      <div className="terminal-container" ref={terminalRef} />
    </div>
  );
}
