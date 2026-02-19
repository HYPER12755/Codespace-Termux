import { McpServer } from '@modelcontextprotocol/sdk/server'; // Adapted SDK import
import { InfectedConfig, Plugin } from '../types';
import logger from './logger';
import * as path from 'node:path'; // Use node:path

export class PluginLoader {
  async loadPlugins(server: McpServer, config: InfectedConfig): Promise<void> {
    logger.info('Loading plugins...');
    // Ensure config.plugins is an array before iterating
    const pluginsToLoad = Array.isArray(config.plugins) ? config.plugins : [];

    for (const pluginEntry of pluginsToLoad) {
      const pluginName = pluginEntry.name;
      const pluginConfig = pluginEntry.config || {}; // Pass plugin-specific config

      try {
        let pluginPath: string;
        if (pluginName.startsWith('.') || pluginName.startsWith('/')) {
            pluginPath = path.resolve(process.cwd(), pluginName);
        } else {
            pluginPath = pluginName;
        }

        const { default: PluginClass } = await import(pluginPath);
        
        const pluginInstance: Plugin = new PluginClass();
        logger.info(`  Plugin '${pluginName}' initializing...`);
        // Pass main config plus plugin-specific config (careful not to overwrite top-level keys if names clash)
        await pluginInstance.initialize(server, { ...config, plugins: pluginsToLoad.map(p => ({ name: p.name, config: p.config })), [pluginName.replace(/[^a-zA-Z0-9]/g, '_')]: pluginConfig }); 
        logger.info(`  Plugin '${pluginName}' loaded and initialized.`);
      } catch (error) {
        logger.error(`  Failed to load or initialize plugin '${pluginName}': ${error instanceof Error ? error.message : String(error)}`, { error });
      }
    }
    logger.info('All plugins processed.');
  }
}
