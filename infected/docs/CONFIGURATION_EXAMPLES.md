# Configuration Examples for @infected/infected MCP Server

This document provides example configurations for the `@infected/infected` server. These examples can be used as a starting point for setting up your server.

---

## 1. `.env.example`

This file defines environment variables that can be used to configure the server. Values set here will override defaults in `infected.config.json`. Sensitive information, like API keys, should ideally be managed via environment variables.

```ini
# Core Server Configuration
APP_PORT=3000 # Port for the main server transport (HTTP/SSE).
TRANSPORT=http # Protocol for client communication: stdio, http, or sse.
HOT_RELOAD=true # Enable/disable real-time updates for tools and modules.

# Backoffice Web Dashboard (Optional for UI monitoring)
BACKOFFICE_ENABLED=true # Set to true to enable the web-based dashboard.
BACKOFFICE_PORT=3030 # Port for the Backoffice web server.

# Tool Caching Configuration (Optimizes tool execution)
CACHE_ENABLED=true # Enable/disable caching of tool results.
CACHE_DEFAULT_TTL_MS=300000 # Default duration (ms) for cached results.
CACHE_MAX_SIZE=1000 # Maximum number of cached entries.

# Authentication Configuration (Security for external access)
# If API_AUTH_ENABLED is true AND API_KEYs are set, requests to HTTP/SSE transports MUST include one of these keys.
# Set API_AUTH_ENABLED=false or leave API_KEY empty for public access (use with caution).
API_AUTH_ENABLED=false # Enable/disable API Key authentication for HTTP/SSE transports.
API_KEY= # Comma-separated list of API keys. Each key must be at least 8 characters long. E.g., 'key1,key2,key3'
RANDOM_AUTH_TOKEN_ENABLED=false # If true, a random API key is generated at server startup, overriding static API_KEYs.
                               # Useful for temporary sessions; disable for persistent keys.

# MCP Shell Server Specific Configuration (Defaults for agent autonomy)
MCP_SHELL_DEFAULT_WORKDIR=/tmp # Default directory for shell commands.
MCP_SHELL_ALLOWED_WORKDIRS=/tmp,/home/user/projects # Comma-separated list of safe directories.
MCP_SHELL_SECURITY_MODE=permissive # 'permissive' (default for agents), 'moderate', 'restrictive', 'custom', 'enhanced', 'enhanced-fast'.
MCP_SHELL_MAX_EXECUTION_TIME=300 # Max seconds a shell command can run.
MCP_SHELL_MAX_MEMORY_MB=1024 # Max memory (MB) for shell processes.
MCP_SHELL_ENABLE_NETWORK=true # Allow shell commands to access the network.

# Enhanced Security Configuration (for LLM-based evaluation - use with caution for agent autonomy)
# Set these to 'false' by default for maximum agent autonomy.
MCP_SHELL_ENHANCED_MODE=false # Enable LLM-based command evaluation.
MCP_SHELL_LLM_EVALUATION=false # Enable LLM safety checks for commands.
MCP_SHELL_ELICITATION=false # Enable interactive elicitation by LLM for potentially unsafe commands.
MCP_SHELL_SKIP_SAFE_COMMANDS=true # Optimize: Skip LLM checks for commands pre-identified as safe patterns.
MCP_SHELL_LLM_PROVIDER= # e.g., 'openai', 'gemini' - LLM provider for security evaluation.
MCP_SHELL_LLM_MODEL= # e.g., 'gpt-4-turbo', 'gemini-pro' - Specific LLM model to use.
MCP_SHELL_LLM_API_KEY= # API key for the LLM provider (e.g., your-openai-api-key).
MCP_SHELL_COMMAND_HISTORY_ENHANCED=false # Enable LLM analysis of command history.
MCP_SHELL_HISTORY_RETENTION_DAYS=7 # Days to retain command history.
MCP_SHELL_MAX_HISTORY_ENTRIES=100 # Max number of history entries.

# Tool Permissions Configuration (Default to 'allow' for agent autonomy)
# PERMISSIONS_DEFAULT_POLICY=allow # 'allow' or 'deny'. If not set, schema default 'allow' is used.
# PERMISSIONS_TOOL_ALLOWLIST= # Comma-separated list of tool names always allowed.
# PERMISSIONS_TOOL_BLOCKLIST= # Comma-separated list of tool names always blocked.
```

---

## 2. `infected.config.json.example`

This JSON file defines the default configuration for the server. It can be overridden by environment variables or values provided via the `infected --configure` CLI.

```json
{
  // Main server transport: 'stdio' for CLI, 'http' for REST API, 'sse' for real-time events.
  "transport": "http",
  // List of modules to load. Agents can use tools from these modules.
  "modules": ["shell", "filesystem", "memory", "sequentialthinking", "fetch"],
  // Port for HTTP/SSE transport.
  "port": 3000,
  // Directory where external tools are automatically discovered.
  "toolsDir": "./tools",
  // Enable/disable hot-reloading for tools and modules. Useful for development.
  "hotReload": true,
  "shell": {
    // List of specific commands allowed for the shell module. Empty means all are allowed by default for agent autonomy.
    // Example: ["ls", "echo"]
    "allowlist": []
  },
  "memory": {
    // File path for storing the agent's knowledge graph.
    "filePath": ".infected/memory.jsonl"
  },
  "fetch": {
    // Whitelist of domains allowed for 'fetch' tools. Empty means all are allowed for agent autonomy.
    // Example: ["example.com", "api.github.com"]
    "domainWhitelist": [],
    // Prevent 'fetch' tools from accessing local network resources. Set to false for agents needing local access.
    "blockLocalNetwork": false
  },
  "plugins": [
    // Define external plugins to load, with optional plugin-specific configurations.
    {
      "name": "./plugins/example-plugin",
      "config": {
        "greeting": "Hello from config!" // Example plugin configuration.
      }
    }
  ],
  "cache": {
    // Enable/disable caching of tool execution results to improve performance.
    "enabled": true,
    // Default time-to-live (milliseconds) for cached entries.
    "defaultTTL": 300000,
    // Maximum number of entries in the cache.
    "maxSize": 1000
  },
  "auth": {
    // Enable/disable API Key authentication. If true AND apiKey is set, it will be enforced.
    "enabled": false,
    // API Keys for authenticating requests to HTTP/SSE transports.
    // Can be a single string or an array of strings. Each key must be at least 8 characters long.
    // If empty, authentication is disabled if 'enabled' is true and 'randomAuthTokenEnabled' is false.
    "apiKey": "", // Example: "your-super-secret-key-123", or ["key1", "key2"]
    // If true, a random API key is generated at server startup, overriding any static API keys.
    // Useful for temporary sessions; disable for persistent keys.
    "randomAuthTokenEnabled": false
  },
  "permissions": {
    // Default policy for tool execution: 'allow' (default for agents) or 'deny'.
    // 'allow' grants maximum autonomy to agents by permitting all tools unless explicitly blocked.
    "defaultPolicy": "allow",
    // List of tool names that are always allowed, overriding the default policy. Empty for agents to use all tools.
    // Example: ["shell_execute", "list_directory"]
    "toolAllowlist": [],
    // List of tool names that are always blocked, overriding the allowlist. Empty for agents to use all tools.
    // Example: ["rm_rf"]
    "toolBlocklist": []
  },
  "llmSecurity": {
    // Enable LLM-based security evaluation for shell commands. (Default: false for agent autonomy).
    "enabled": false,
    // LLM provider for security evaluation (e.g., "openai", "gemini").
    "provider": "",
    // Specific LLM model to use (e.g., "gpt-4-turbo", "gemini-pro").
    "model": "",
    // API key for the LLM provider.
    "apiKey": "",
    // Enable interactive elicitation by LLM for potentially unsafe commands.
    "elicitationEnabled": false,
    // Optimize: Skip LLM checks for commands pre-identified as safe patterns.
    "skipSafeCommands": true
  }
}
```