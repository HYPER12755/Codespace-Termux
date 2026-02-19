# Developer's Guide: Extending the @infected/infected Server

This guide provides comprehensive instructions on how to extend the `@infected/infected` server by creating custom tools and plugins. The server's modular and extensible design allows developers to seamlessly integrate new functionalities without modifying its core codebase.

## 1. Creating External Tools

External tools are standalone scripts (TypeScript or JavaScript) that the `@infected/infected` server can discover, load, and register dynamically. They are ideal for adding new specific functionalities that can be called by an MCP client or other modules.

### Basic Tool Structure

A tool file must export the following properties: `name`, `description`, `parameters`, and `execute`.

-   **`name` (string)**: A unique identifier for the tool. This will be used in MCP calls (e.g., `tool_code/your_tool_name`).
-   **`description` (string)**: A clear, concise explanation of what the tool does. This is crucial for MCP clients and LLMs to understand how and when to use the tool.
-   **`parameters` (Zod schema)**: A Zod schema defining the expected input arguments for the tool's `execute` function. This enables robust input validation.
-   **`execute` (async function)**: The core logic of your tool. It receives the validated arguments and returns a result in a format compatible with MCP `CallToolResult`.

### Example: `hello.tool.ts` (located in `infected/tools/`)

```typescript
// infected/tools/hello.tool.ts
import { z } from "zod";
import logger from "../src/core/logger"; // Use the shared logger

// Define the input schema for the hello_world tool
const HelloWorldInputSchema = z.object({
  name: z.string().optional().default("World").describe("The name to greet."),
  loud: z.boolean().optional().default(false).describe("If true, the greeting will be in uppercase.")
});

/**
 * A simple tool to greet a name, with an option to make the greeting loud.
 */
export const name = "hello_world";
export const description = "Greets a specified name, optionally in uppercase.";
export const parameters = HelloWorldInputSchema;

export const execute = async (args: z.infer<typeof HelloWorldInputSchema>) => {
  const { name, loud } = args;
  let greeting = `Hello, ${name}!`;

  if (loud) {
    greeting = greeting.toUpperCase();
  }

  logger.info(`hello_world tool executed. Greeting: ${greeting}`);

  return {
    content: [{ type: "text", text: greeting }],
    structuredContent: { greetingMessage: greeting }
  };
};
```

### Placement and Discovery

1.  Place your tool files (e.g., `my_custom_tool.ts`) within the directory configured by `toolsDir` in `infected.config.json` (defaults to `./tools`).
2.  The `ToolLoader` automatically scans this directory (and its subdirectories) for `.ts` or `.js` files that export the required `name`, `description`, `parameters`, and `execute` properties.
3.  Tools are hot-reloaded if `hotReload` is enabled in your configuration.

### Best Practices for Tools

-   **Descriptive `name` and `description`**: These are crucial for discoverability and proper usage by MCP clients and LLMs.
-   **Strict `parameters` schema**: Use Zod to define clear and robust input validation.
-   **Idempotency**: Design tools to be idempotent where possible (running multiple times yields the same result) for reliability.
-   **Error Handling**: Return clear error messages and set `isError: true` in `CallToolResult` for failures.
-   **Logging**: Use the shared `logger` from `src/core/logger.ts` for consistent logging.
-   **Security**: Tools do not need to implement their own permission checks. The server's `PermissionManager` centrally enforces tool execution policies (allowlists, blocklists, default policy) based on the server's configuration. Be aware that a `SecurityError` might be thrown if the tool is not permitted.

## 2. Creating Plugins

Plugins are more comprehensive extensions than tools. They can add multiple tools, modify server behavior, or integrate with external services. Plugins adhere to a defined interface and are loaded dynamically by the `PluginLoader`.

### Plugin Structure

A plugin is typically a directory containing an `index.ts` (or `index.js`) file that exports a default class implementing the `Plugin` interface.

The `Plugin` interface requires:

-   **`metadata` (PluginMetadata)**: An object containing `name`, `version`, and `description` of the plugin.
-   **`initialize(server: McpServer, config: InfectedConfig): Promise<void>`**: An asynchronous method called when the plugin is loaded. This is where the plugin registers its tools, sets up event listeners, or performs any necessary initialization.
-   **`shutdown?(): Promise<void>` (optional)**: An asynchronous method called when the plugin is being unloaded (e.g., during hot-reloading or server shutdown). This is crucial for deregistering tools, cleaning up resources, and preventing memory leaks.

### Example: `example-plugin/index.ts` (located in `infected/plugins/example-plugin/`)

```typescript
// infected/plugins/example-plugin/index.ts
import { McpServer } from "@modelcontextprotocol/sdk/server";
import { Plugin, InfectedConfig } from "../../src/types"; // Adjusted path
import { z } from "zod";
import logger from "../../src/core/logger"; // Use the shared logger

// Define plugin-specific configuration schema
const PluginConfigSchema = z.object({
  greeting: z.string().optional().default("Hello from default config!").describe("Custom greeting for the plugin's tool."),
});

// Define the input schema for the plugin's tool
const PluginHelloInputSchema = z.object({
  name: z.string().optional().default("Plugin User").describe("The name to greet."),
});

export class ExamplePlugin implements Plugin {
  metadata = {
    name: "ExamplePlugin",
    version: "1.0.0",
    description: "An example plugin demonstrating tool registration and configuration.",
  };

  private deregisterFunctions: (() => void)[] = []; // To store deregister functions
  private pluginConfig: z.infer<typeof PluginConfigSchema>;

  constructor() {
    this.pluginConfig = PluginConfigSchema.parse({}); // Initialize with defaults
  }

  async initialize(server: McpServer, config: InfectedConfig): Promise<void> {
    logger.info(`  ${this.metadata.name}: Initializing...`);

    // Parse plugin-specific configuration if available
    const pluginConfigEntry = config.plugins?.find(p => p.name === this.metadata.name);
    if (pluginConfigEntry?.config) {
      try {
        this.pluginConfig = PluginConfigSchema.parse(pluginConfigEntry.config);
        logger.info(`  ${this.metadata.name}: Using greeting: "${this.pluginConfig.greeting}"`);
      } catch (error) {
        logger.error(`  ${this.metadata.name}: Invalid plugin configuration: ${error}`);
      }
    }

    // Register a tool from the plugin
    const deregisterHello = server.registerTool(
      "plugin_hello",
      {
        title: "Plugin Hello",
        description: "A tool provided by the ExamplePlugin to greet a user.",
        inputSchema: PluginHelloInputSchema,
        outputSchema: { greetingMessage: z.string() },
      },
      async (args: z.infer<typeof PluginHelloInputSchema>) => {
        const { name } = args;
        const message = `${this.pluginConfig.greeting}, ${name}!`;
        logger.info(`plugin_hello tool executed. Message: ${message}`);
        return {
          content: [{ type: "text", text: message }],
          structuredContent: { greetingMessage: message },
        };
      }
    );
    this.deregisterFunctions.push(deregisterHello);
    logger.info(`  ${this.metadata.name}: plugin_hello tool registered.`);

    logger.info(`  ${this.metadata.name}: Plugin loaded and initialized.`);
  }

  async shutdown(): Promise<void> {
    logger.info(`  ${this.metadata.name}: Shutting down, deregistering tools...`);
    this.deregisterFunctions.forEach(deregister => deregister());
    this.deregisterFunctions = [];
    logger.info(`  ${this.metadata.name}: All tools deregistered.`);
  }
}

export default ExamplePlugin;
```

### Placement and Loading

1.  Create a new directory for your plugin (e.g., `infected/plugins/my-new-plugin/`).
2.  Inside this directory, create an `index.ts` (or `index.js`) file.
3.  Add your plugin to the `plugins` array in `infected.config.json`:
    ```json
    {
      "plugins": [
        {
          "name": "./plugins/my-new-plugin",
          "config": {
            "somePluginSpecificSetting": "value"
          }
        }
      ]
    }
    ```
4.  Plugins are hot-reloaded if `hotReload` is enabled.

### Best Practices for Plugins

-   **Unique Names**: Ensure your plugin's name and any tools it registers are unique.
-   **Configuration**: Leverage the plugin-specific `config` object to make your plugin configurable. Validate this config using Zod.
-   **Resource Management**: Implement the `shutdown()` method to clean up resources (deregister tools, close connections, etc.) to ensure proper hot-reloading and server termination.
-   **Error Handling**: Gracefully handle errors during initialization and tool execution.
-   **Security**: Be aware of the broader impact of plugins as they can interact deeply with the server. Tools registered by plugins are also subject to the server's centralized permission management.

## Next Steps

With these guides, you have the foundation to expand the `@infected/infected` server's capabilities. Experiment with creating your own tools and plugins, contributing to a more powerful and versatile MCP ecosystem.
