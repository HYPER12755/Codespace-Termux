import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Plugin, PluginMetadata, InfectedConfig } from '../../src/types'; // Updated import
import logger from '../../src/core/logger';
import { z } from 'zod';

// Define a schema for the example plugin's specific configuration
const ExamplePluginConfigSchema = z.object({
  greeting: z.string().default("Hello from default config!").describe("Custom greeting for the plugin."),
});

const helloPluginSchema = z.object({
  name: z.string().describe("The name to say hello to."),
});

export class ExamplePlugin implements Plugin {
  public metadata: PluginMetadata = {
    name: 'example-plugin',
    version: '1.0.0',
    description: 'An example plugin demonstrating tool registration and configuration access.',
  };

  async initialize(server: McpServer, config: InfectedConfig): Promise<void> {
    logger.info(`  ExamplePlugin: Initializing...`);

    // Access plugin-specific configuration
    const myPluginConfig = ExamplePluginConfigSchema.parse(config[this.metadata.name]?.config || {});
    logger.info(`  ExamplePlugin: Using greeting: "${myPluginConfig.greeting}"`);

    server.registerTool(
      "plugin_hello",
      {
        title: "Plugin Hello World",
        description: `Says hello using the example plugin. Configured greeting: "${myPluginConfig.greeting}".`,
        inputSchema: helloPluginSchema,
      },
      async (args: z.infer<typeof helloPluginSchema>) => {
        logger.info(`  ExamplePlugin: plugin_hello called with name: ${args.name}`);
        return {
          content: [{ type: "text" as const, text: `${myPluginConfig.greeting}, ${args.name}!` }],
          structuredContent: { message: `${myPluginConfig.greeting}, ${args.name}!` },
        };
      }
    );
    logger.info('  ExamplePlugin: plugin_hello tool registered.');
  }

  async shutdown(): Promise<void> {
    logger.info(`  ExamplePlugin: Shutting down...`);
    // No explicit unregistration needed with current SDK. Cleanup logic would go here.
  }
}

export default ExamplePlugin;
