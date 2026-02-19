# @infected/infected Unified MCP Server

The `@infected/infected` server is a powerful and highly customizable Model Context Protocol (MCP) server that unifies functionalities from multiple specialized MCP servers into a single, modular, and extensible platform. Designed for production environments, it supports various transports (STDIO, HTTP, SSE), automatic tool discovery, hot-reloading for both tools and modules, tool caching, API key authentication, and granular tool permissions.

## Features

-   **Unified Architecture**: Merges six specialized MCP servers (Shell, Filesystem, Memory, Sequential Thinking, Fetch, and Template/Transport) into a single cohesive system.
-   **Modular Design**: Each core functionality is implemented as an independent module, allowing for easy enabling/disabling and future expansion without modifying the core server.
-   **Extensible Plugin System**: Supports dynamic loading and initialization of external plugins, enabling third-party developers to extend server capabilities.
-   **Automatic Tool Discovery**: Scans a configurable directory for external tools and automatically registers them with the server, validating their structure.
-   **Hot-Reloading**: Tools and modules can be updated on the fly without restarting the server, facilitating rapid development and deployment.
-   **Tool Caching**: An in-memory caching system for tool execution results improves performance and reduces redundant computations or API calls.
-   **API Key Authentication**: Secures HTTP and SSE transports with API key validation. This feature is optional, controlled by the `auth.enabled` configuration flag. You can provide a single key or multiple comma-separated keys. When `auth.randomAuthTokenEnabled` is active, a unique key is generated per session, overriding static keys. By default, authentication is disabled to maximize agent autonomy.
-   **Granular Tool Permissions**: A robust permission system allows fine-grained control over which tools can be executed. By default, all tools are allowed for maximum agent autonomy. However, you can explicitly define `toolAllowlist` for allowed tools or `toolBlocklist` for forbidden tools, overriding the default policy. This provides flexibility for various deployment scenarios.
-   **Multiple Transports**: Communicates via STDIO (default, for CLI), HTTP (`/mcp` endpoint), and Server-Sent Events (SSE, `/sse` endpoint) for flexible client integration.
-   **Configuration-Driven**: All aspects of the server, including modules, transports, ports, security settings, and permissions, are configurable via `.env` files and `infected.config.json`.
-   **CLI Configuration Tool**: An interactive command-line utility (`infected --configure`) simplifies server setup and customization.
-   **Web Dashboard (Backoffice)**: An optional web-based interface for monitoring server status, active processes, command history, and execution outputs.
-   **Real-time Output**: Utilizes a sophisticated streaming pipeline for real-time output and notifications from long-running processes or sequential thinking steps.
-   **Enhanced Security (LLM-based)**: Provides advanced security evaluation for shell commands using Large Language Models (LLMs). This includes LLM-powered safety checks, elicitation for risky commands, and optimization to skip checks for known safe patterns. This feature is disabled by default for optimal agent autonomy.

## Getting Started

### Prerequisites

-   Node.js (LTS recommended)
-   npm or yarn

### Installation

1.  **Clone the repository:**
    ```bash
    git clone <repository_url>
    cd infected
    ```
2.  **Install dependencies:**
    ```bash
    npm install
    # or
    yarn install
    ```

### Configuration

The server can be configured using environment variables (via a `.env` file) and/or `infected.config.json`. Refer to the `.env.example` and `infected.config.json.example` files for available settings.

#### `.env` File (Example: `infected/.env.example`)

Create a `.env` file in the root of the `infected/` directory based on `.env.example`. This file should contain sensitive information and environment-specific overrides.

```ini
# .env example
APP_PORT=3000
TRANSPORT=http
HOT_RELOAD=true
BACKOFFICE_ENABLED=true
BACKOFFICE_PORT=3030

# API Key Authentication
API_AUTH_ENABLED=false # Set to true to enable API Key authentication for HTTP/SSE transports.
API_KEY= # Comma-separated list of API keys. Each key must be at least 8 characters long. E.g., 'key1,key2,key3'
RANDOM_AUTH_TOKEN_ENABLED=false # If true, a random API key is generated at server startup, overriding static API_KEYs.

# LLM Security Configuration (Optional)
MCP_SHELL_ENHANCED_MODE=false # Enable LLM-based command evaluation.
MCP_SHELL_LLM_PROVIDER= # e.g., 'openai' - LLM provider for security evaluation.
MCP_SHELL_LLM_MODEL= # e.g., 'gpt-4-turbo' - Specific LLM model to use.
MCP_SHELL_LLM_API_KEY= # API key for the LLM provider (e.g., your-openai-api-key).
```

#### `infected.config.json` (Example: `infected/infected.config.json.example`)

This JSON file provides detailed configuration for modules, caching, authentication, permissions, and LLM security.

```json
{
  "transport": "http",
  "modules": ["shell", "filesystem", "memory", "sequentialthinking", "fetch"],
  "port": 3000,
  "toolsDir": "./tools",
  "hotReload": true,
  "auth": {
    "enabled": false, // Set to true to enable API Key authentication.
    "apiKey": "", // Can be a single string or an array of strings. Each key must be at least 8 characters long.
    "randomAuthTokenEnabled": false // If true, a random API key is generated at server startup.
  },
  "permissions": {
    "defaultPolicy": "allow", // Default to 'allow' for agent autonomy
    "toolAllowlist": [], // Empty means all tools are allowed by default
    "toolBlocklist": [] // Empty means no tools are explicitly blocked by default
  },
  "llmSecurity": {
    "enabled": false, // Enable LLM-based security evaluation for shell commands.
    "provider": "", // LLM provider (e.g., "openai").
    "model": "", // Specific LLM model (e.g., "gpt-4-turbo").
    "apiKey": "", // API key for the LLM provider.
    "elicitationEnabled": false, // Enable interactive elicitation for unsafe commands.
    "skipSafeCommands": true // Optimize: Skip LLM checks for commands pre-identified as safe.
  }
}
```

#### Interactive Configuration

Use the built-in CLI tool to set up your server interactively:

```bash
infected --configure
```

This will guide you through selecting modules, transport, port, and other settings.

### Running the Server

To start the server in development mode:

```bash
npm run dev
# or
yarn dev
```

To start the server in production mode (after building):

```bash
npm run build
npm start
# or
yarn build
yarn start
```

## Usage

### Interacting with the Server

Once running, you can interact with the server using an MCP client or directly via HTTP/SSE endpoints.

#### HTTP/SSE Transport

If configured for `http` or `sse` transport (e.g., on port `3000`):

**Health Check:**

```bash
curl http://localhost:3000/health
# Expected: {"status":"ok"}
```

**Calling a Tool (e.g., `shell_execute` via HTTP POST):**

```bash
# If API Key authentication is ENABLED and a key is CONFIGURED:
curl -X POST \
  http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -H "X-API-Key: your-secure-api-key-here" \
  -d '{
    "method": "tool_code/shell_execute",
    "params": {
      "command": "ls -la",
      "executionMode": "foreground"
    }
  }'

# If API Key authentication is DISABLED (default) or no key is set while enabled:
curl -X POST \
  http://localhost:3000/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "method": "tool_code/shell_execute",
    "params": {
      "command": "echo Hello MCP",
      "executionMode": "foreground"
    }
  }'
```

**Accessing the Web Dashboard:**

If `BACKOFFICE_ENABLED=true`, access the dashboard in your browser:

`http://localhost:3030` (or your configured `BACKOFFICE_PORT`)

### Example Tool Calls

-   **`shell_execute`**: Execute any shell command.
    ```json
    {
      "method": "tool_code/shell_execute",
      "params": { "command": "echo Hello MCP", "executionMode": "foreground" }
    }
    ```
-   **`list_directory`**: List contents of a directory.
    ```json
    {
      "method": "tool_code/list_directory",
      "params": { "path": "./" }
    }
    ```
-   **`sequentialthinking`**: Process a step in a chain of thought.
    ```json
    {
      "method": "tool_code/sequentialthinking",
      "params": {
        "thought": "First, I need to understand the problem.",
        "nextThoughtNeeded": true,
        "thoughtNumber": 1,
        "totalThoughts": 3
      }
    }
    ```

## Extensibility

The server is designed for easy extension through external tools and plugins. Refer to `GUIDE.md` for detailed instructions on how to create and integrate your own.

## Project Structure

A detailed breakdown of the project's directory and file structure, explaining the purpose and interdependencies of each component, can be found in `STRUCTURE.md`.

## License

[MIT License](LICENSE) (or other relevant license)
