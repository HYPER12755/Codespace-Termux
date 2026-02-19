import { McpServer } from '@modelcontextprotocol/sdk/server'; // Adapted SDK import
import { InfectedConfig, Module, ManagerInstances } from '../types'; // Adapted import, include ManagerInstances
import logger from './logger'; // Import the new logger
import * as path from 'node:path'; // Use node:path
import * as fsPromises from 'node:fs/promises'; // Use node:fs/promises for async operations
import * as fs from 'node:fs'; // Use node:fs for fs.watch

export class ModuleManager {
  private server: McpServer;
  private config: InfectedConfig;
  private managers: ManagerInstances;
  private loadedModules = new Map<string, { filePath: string; instance: Module }>();
  private watcher: fs.FSWatcher | undefined;
  private moduleRootPath: string; // The root directory where modules are located

  constructor(server: McpServer, config: InfectedConfig, managers: ManagerInstances) {
    this.server = server;
    this.config = config;
    this.managers = managers;
    this.moduleRootPath = path.resolve(__dirname, '../modules'); // Assuming modules are in infected/src/modules
  }

  public setConfig(config: InfectedConfig): void {
    this.config = config;
    // No need to restart watcher here, as moduleRootPath is fixed.
    // However, if the list of modules (config.modules) changes,
    // the current watcher setup won't automatically detect it and adjust.
    // For now, assume config.modules changes would require a full server restart
    // to properly load/unload modules. Hot-reload is for *changes within* configured modules.
  }

  async startWatching(): Promise<void> {
    await this.initialLoadModules();
    this.setupWatcher();
  }

  // Initial loading of all modules specified in the config
  private async initialLoadModules(): Promise<void> {
    logger.info('Loading modules...');
    for (const moduleName of this.config.modules) {
      // For initial load, if a module file doesn't exist, it should gracefully skip or error.
      // Dynamic import will throw an error if file doesn't exist.
      await this.loadModule(moduleName); // Use the new loadModule method
    }
    logger.info('All modules processed.');
  }

  // Setup file system watcher for module directories
  private setupWatcher(): void {
    if (!this.config.hotReload) { // Assuming hotReload flag in config
      logger.info('Hot-reloading for modules is disabled.');
      return;
    }

    try {
      this.watcher = fs.watch(this.moduleRootPath, { recursive: true }, (eventType, filename) => {
        if (filename) {
          // Determine module name from filename, assuming direct subdirectory structure
          const moduleNameMatch = filename.match(/^([^/]+)/);
          const moduleName = moduleNameMatch ? moduleNameMatch[1] : null;

          if (moduleName && this.config.modules.includes(moduleName)) { // Only process configured modules
            const fullPath = path.join(this.moduleRootPath, filename);
            // Debounce to prevent multiple events for single save operations
            setTimeout(() => this.handleFileChange(moduleName, eventType, fullPath), 100);
          }
        }
      });
      logger.info(`Watching for module changes in ${this.moduleRootPath}...`);
    } catch (error) {
      logger.error(`Failed to set up watcher for module directory: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async handleFileChange(moduleName: string, eventType: string, fullPath: string): Promise<void> {
    if (!(fullPath.endsWith('.ts') || fullPath.endsWith('.js'))) {
      return; // Only process TS/JS files
    }

    const loadedModule = this.loadedModules.get(moduleName);

    switch (eventType) {
      case 'change':
        if (loadedModule) {
          logger.info(`Module file changed: ${fullPath}. Reloading module '${moduleName}'.`);
          await this.reloadModule(moduleName);
        } else {
          logger.info(`New or unknown module file changed: ${fullPath}. Attempting to load.`);
          await this.loadModule(moduleName); // Might be a new module not yet loaded
        }
        break;
      case 'rename': // This event fires for both creation and deletion (when a file is renamed away)
        try {
          await fsPromises.access(fullPath);
          if (!loadedModule) { // It's a new module file
            logger.info(`New module file detected: ${fullPath}. Loading module '${moduleName}'.`);
            await this.loadModule(moduleName);
          } else { // It's a rename from another file or recreated quickly
            logger.info(`Module file renamed or recreated: ${fullPath}. Reloading module '${moduleName}'.`);
            await this.reloadModule(moduleName);
          }
        } catch (error: any) {
          if (error.code === 'ENOENT') { // File does not exist, it was deleted or renamed away
            if (loadedModule) {
              logger.info(`Module file deleted: ${fullPath}. Unloading module '${moduleName}'.`);
              await this.unloadModule(moduleName);
            }
          } else {
            logger.error(`Error accessing file ${fullPath} after rename event: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
        break;
      default:
        logger.debug(`Unhandled file event type: ${eventType} for ${fullPath}`);
    }
  }

  private invalidateRequireCache(filePath: string): void {
    // For ESM, the cache invalidation is handled by appending a unique query parameter to the import path.
    // This forces Node.js to treat it as a new module.
  }

  private async loadModule(moduleName: string): Promise<void> {
    const moduleFilePath = path.join(this.moduleRootPath, moduleName, 'index.ts'); // Assuming index.ts is the entry point
    this.invalidateRequireCache(moduleFilePath); // Clear cache before importing

    try {
      const { default: ModuleClass } = await import(`${moduleFilePath}?update=${Date.now()}`);
      
      const moduleInstance: Module = new ModuleClass();
      // Unload existing module if it's already loaded to handle reloads cleanly
      if (this.loadedModules.has(moduleName)) {
        await this.unloadModule(moduleName);
      }

      await moduleInstance.register(this.server, this.config, this.managers);
      this.loadedModules.set(moduleName, { filePath: moduleFilePath, instance: moduleInstance });
      logger.info(`  Module '${moduleName}' loaded and registered from ${moduleFilePath}.`);
    } catch (error) {
      logger.error(`  Failed to load module '${moduleName}' from ${moduleFilePath}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async unloadModule(moduleName: string): Promise<void> {
    const loadedModule = this.loadedModules.get(moduleName);
    if (loadedModule) {
      if (loadedModule.instance.shutdown) {
        logger.info(`  Shutting down module '${moduleName}'.`);
        await loadedModule.instance.shutdown(); // Call the module's shutdown method
      }
      this.loadedModules.delete(moduleName);
      logger.info(`  Module '${moduleName}' unloaded.`);
    } else {
      logger.warn(`  Attempted to unload unknown module '${moduleName}'.`);
    }
  }

  private async reloadModule(moduleName: string): Promise<void> {
    await this.unloadModule(moduleName); // Unload the old version
    await this.loadModule(moduleName); // Load the new version
  }

  stopWatching(): void {
    if (this.watcher) {
      this.watcher.close();
      logger.info(`Stopped watching for module changes in ${this.moduleRootPath}.`);
      this.watcher = undefined;
    }
  }
}
