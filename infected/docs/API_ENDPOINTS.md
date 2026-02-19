Here are the available API endpoints for the `@infected/infected` server:

### Main MCP Communication Endpoints

These endpoints are used by MCP clients (like autonomous agents) to communicate with the server, send tool calls, and receive notifications.

*   **`POST /mcp`** (for `http` transport)
    *   **Purpose**: The primary endpoint for sending MCP messages and tool call requests via HTTP.
    *   **Authentication**: Requires API Key if `auth.enabled` is true and `apiKey` is configured.
*   **`GET /sse`** (for `sse` transport)
    *   **Purpose**: Provides a Server-Sent Events stream for real-time MCP notifications.
    *   **Authentication**: Requires API Key if `auth.enabled` is true and `apiKey` is configured.
*   **STDIO Transport**: When using `stdio` transport, communication occurs over standard input/output, not via HTTP/SSE endpoints.

### Backoffice Web Dashboard Endpoints

These endpoints are primarily used by the optional Backoffice web dashboard for monitoring and management, accessible at `http://localhost:<BACKOFFICE_PORT>`.

*   **`GET /health`**
    *   **Purpose**: Provides basic health status of the Backoffice server and a summary of the main MCP server's configuration and uptime.
    *   **Example Response**:
        ```json
        {
          "status": "ok",
          "service": "backoffice",
          "port": 3030,
          "transport": "http",
          "serverPort": 3000,
          "uptime_s": 12345,
          "authEnabled": true,
          "permissionsDefaultPolicy": "allow",
          "hotReloadEnabled": true,
          "cacheEnabled": true,
          "llmSecurityEnabled": false
        }
        ```
*   **`GET /api/config-summary`**
    *   **Purpose**: Returns a summarized overview of the main `infected` server's current configuration.
    *   **Example Response**:
        ```json
        {
          "transport": "http",
          "port": 3000,
          "hotReload": true,
          "auth": {
            "enabled": true,
            "randomAuthTokenEnabled": false,
            "apiKeyConfigured": true
          },
          "permissions": {
            "defaultPolicy": "allow",
            "toolAllowlistCount": 0,
            "toolBlocklistCount": 0
          },
          "cache": {
            "enabled": true,
            "defaultTTL": 300000,
            "maxSize": 1000
          },
          "llmSecurity": {
            "enabled": false,
            "provider": "",
            "model": ""
          },
          "modulesCount": 5,
          "pluginsCount": 1
        }
        ```
*   **`GET /api/history`**
    *   **Purpose**: Lists historical command executions (from `CommandHistoryManager`).
    *   **Query Parameters**: `page`, `page_size`, `q` (search command), `wd` (working directory), `executed`, `safety`, `date_from`, `date_to`.
*   **`GET /api/history/:id`**
    *   **Purpose**: Retrieves detailed information for a specific historical command execution.
*   **`GET /api/executions`**
    *   **Purpose**: Lists currently active or recently completed command executions (from `ProcessManager`).
    *   **Query Parameters**: `limit`, `status` (`running`, `completed`, `failed`, `timeout`, `all`), `q` (command pattern).
*   **`GET /api/executions/:id`**
    *   **Purpose**: Retrieves detailed information for a specific command execution by ID.
*   **`GET /api/executions/:id/outputs`**
    *   **Purpose**: Retrieves output files associated with a specific command execution.
*   **`GET /api/terminals`**
    *   **Purpose**: Lists active terminal sessions.
    *   **Query Parameters**: `limit`, `status` (`active`, `idle`, `closed`, `all`), `session_name_pattern`.
*   **`GET /api/terminals/:id`**
    *   **Purpose**: Retrieves detailed information for a specific terminal session.
*   **`GET /api/terminals/:id/sse`**
    *   **Purpose**: Provides an SSE stream for real-time output from a specific terminal session.
*   **`GET /api/terminals/:id/output`**
    *   **Purpose**: Retrieves buffered output for a specific terminal session.
    *   **Query Parameters**: `start_line`, `line_count`, `include_ansi`, `include_foreground_process`.
*   **`GET /api/remote-exec/:id`** (Used when `EXECUTION_BACKEND=remote`)
    *   **Purpose**: Proxies requests to an external remote executor for execution details.
*   **`GET /api/remote-exec/:id/outputs`** (Used when `EXECUTION_BACKEND=remote`)
    *   **Purpose**: Proxies requests to an external remote executor for execution outputs.
*   **`GET /api/remote-exec/:id/sse`** (Used when `EXECUTION_BACKEND=remote`)
    *   **Purpose**: Proxies requests to an external remote executor for real-time SSE output.
*   **`POST /api/remote-exec/:id/kill`** (Used when `EXECUTION_BACKEND=remote`)
    *   **Purpose**: Proxies requests to an external remote executor to kill a process.

### Backoffice Static Assets

These are standard web serving endpoints for the Backoffice UI.

*   **`GET /` or `/index.html`**
    *   **Purpose**: Serves the main Backoffice dashboard HTML page.
*   **`GET /main.js`**
    *   **Purpose**: Serves the JavaScript file for Backoffice dashboard interactivity.
*   **`GET /styles.css`**
    *   **Purpose**: Serves the CSS file for Backoffice dashboard styling.
