# LLXPRT.md

## Project Overview

This project, `mcp-shell-server`, is a secure and comprehensive Model Context Protocol (MCP) server for shell operations, terminal management, and process control. It's built with TypeScript and Node.js.

The server exposes a set of tools to an MCP client, allowing it to execute shell commands, manage interactive terminal sessions, and perform file operations in a secure manner. It features a robust security model with configurable restrictions, sandboxed execution, and resource limits.

The core of the application is the `MCPShellServer` class (in `src/server.ts`), which initializes and coordinates several manager components responsible for processes, terminals, files, monitoring, security, and configuration.

## Building and Running

### Build

To compile the TypeScript code, run:

```bash
npm run build
```

### Run

To start the server, use:

```bash
npm start
```

For development, you can use `tsx` to run the server in watch mode:

```bash
npm run dev
```

### Test

To run the test suite, use:

```bash
npm test
```

## Development Conventions

*   **Linting:** The project uses ESLint for linting. You can run the linter with `npm run lint`.
*   **Formatting:** Prettier is used for code formatting. You can format the code with `npm run format`.
*   **Testing:** The project uses `vitest` for testing.
*   **Commits:** The project uses `husky` to run pre-commit hooks, which likely enforce linting and testing before commits.

## Architecture

The project follows a modular architecture with distinct manager classes:

*   **ProcessManager**: Handles command execution across different modes (foreground, background, detached, adaptive) with resource management and output handling
*   **TerminalManager**: Manages interactive terminal sessions using `node-pty` for PTY-based terminals
*   **FileManager**: Manages output files, logs, and temporary files with cleanup capabilities
*   **MonitoringManager**: Provides system and process monitoring capabilities
*   **SecurityManager**: Implements security policies with multiple security modes (permissive, restrictive, enhanced, custom)
*   **CommandHistoryManager**: Tracks command execution history with enhanced security evaluation capabilities

## Key Features

*   **Multiple Execution Modes**: Supports foreground, background, detached, and adaptive execution modes
*   **Pipeline Feature**: Command chaining with `input_output_id` parameter for passing output from one command as input to another
*   **Interactive Terminals**: Full-featured terminal sessions with support for multiple shells (bash, zsh, fish, PowerShell)
*   **Enhanced Security**: AI-powered command safety analysis with LLM-based evaluation and context-aware risk assessment
*   **Program Guard System**: Prevents unintended input delivery to specific processes by validating target processes
*   **File Management**: Secure file operations with automatic cleanup suggestions and storage analysis
*   **Real-time Monitoring**: System resource tracking and performance metrics
*   **Control Code Support**: Sending control characters and escape sequences to terminals
*   **Configurable Security**: Multiple security modes with customizable restrictions