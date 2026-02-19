import * as fs from 'node:fs/promises'; // Use node:fs/promises
import * as path from 'node:path'; // Use node:path
import { z } from 'zod';
import dotenv from 'dotenv';
import logger from './logger'; // Use the logger

// Define the schema for the configuration
const ConfigSchema = z.object({
  transport: z.enum(['stdio', 'http', 'sse']).default('stdio'),
  modules: z.array(z.string()).default(['shell', 'filesystem', 'memory', 'thinking', 'fetch']),
  port: z.number().default(3000),
  toolsDir: z.string().default('./tools'),
  security: z.object({
    command_restrictions: z.array(z.string()).optional(),
    sandbox_root: z.string().optional(),
    block_local_network: z.boolean().default(true),
    http_timeout: z.number().default(5000),
    domain_whitelist: z.array(z.string()).optional(),
  }).default({}),
});

export type InfectedConfig = z.infer<typeof ConfigSchema>;

export class ConfigManager {
  private configPath: string;
  private config: InfectedConfig;

  constructor(rootDir: string = process.cwd()) {
    this.configPath = path.join(rootDir, 'infected.config.json');
    this.config = this.getDefaultConfig();
  }

  private getDefaultConfig(): InfectedConfig {
    return ConfigSchema.parse({});
  }

  async loadConfig(): Promise<InfectedConfig> {
    // Load .env file from the root directory
    dotenv.config({ path: path.join(path.dirname(this.configPath), '.env') });

    let fileConfig: Partial<InfectedConfig> = {};
    try {
      await fs.access(this.configPath);
      const configData = await fs.readFile(this.configPath, 'utf-8');
      fileConfig = JSON.parse(configData);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        logger.warn(`Configuration file not found at ${this.configPath}, creating with defaults.`);
        await this.saveConfig(this.getDefaultConfig());
      } else {
        logger.error(`Error reading config file: ${error}`);
      }
    }

    // Combine defaults, file config, and env vars
    const combinedConfig = {
      ...this.getDefaultConfig(),
      ...fileConfig,
      port: process.env.PORT ? parseInt(process.env.PORT, 10) : fileConfig.port,
      transport: process.env.TRANSPORT || fileConfig.transport,
      modules: process.env.MODULES ? process.env.MODULES.split(',') : fileConfig.modules,
      toolsDir: process.env.TOOLS_DIR || fileConfig.toolsDir,
    };

    try {
      this.config = ConfigSchema.parse(combinedConfig);
      return this.config;
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new Error(`Configuration validation failed: ${error.message}`);
      }
      throw error;
    }
  }

  async saveConfig(config: InfectedConfig): Promise<void> {
    try {
      const validatedConfig = ConfigSchema.parse(config);
      const configJson = JSON.stringify(validatedConfig, null, 2);
      await fs.writeFile(this.configPath, configJson, 'utf-8');
      this.config = validatedConfig;
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new Error(`Configuration validation failed: ${error.message}`);
      }
      throw new Error(`Failed to save configuration: ${error}`);
    }
  }

  getConfig(): InfectedConfig {
    return this.config;
  }
}
