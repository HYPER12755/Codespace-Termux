import { McpServer } from '@modelcontextprotocol/sdk/server'; // Adapted SDK import
import { InfectedConfig, Tool } from '../types';
import * as path from 'node:path'; // Use node:path
import * as fsPromises from 'node:fs/promises'; // Use node:fs/promises for async operations
import * as fs from 'node:fs'; // Use node:fs for fs.watch
import logger from './logger'; // Import the new logger
import { z } from 'zod'; // Import Zod for schema validation
import { ToolCacheManager } from './tool-cache-manager'; // Import ToolCacheManager
import { MonitoringManager } from './monitoring-manager'; // Import MonitoringManager
import { PermissionManager } from './permission-manager'; // Import PermissionManager
import { SecurityError } from '../utils/shell-errors'; // Import SecurityError
import { hrtime } from 'node:process'; // For high-resolution time measurement


// Define a Zod schema for the expected tool structure
const ToolSchema = z.object({
  name: z.string().min(1, 'Tool name cannot be empty'),
  description: z.string().min(1, 'Tool description cannot be empty'),
  parameters: z.any(), // Parameters can be any Zod schema object
  execute: z.function(z.tuple([z.any()]), z.promise(z.any())), // Execute function
});

export class ToolLoader {
  private server: McpServer;
  private config: InfectedConfig;
  private loadedTools = new Map<string, { filePath: string; tool: Tool; deregister?: () => void }>();
  private watcher: fs.FSWatcher | undefined;
  private toolsDirPath: string;
  private toolNamesByFilePath = new Map<string, string>(); // To quickly get toolName from filePath
  private toolCacheManager: ToolCacheManager; // ToolCacheManager instance
  private monitoringManager: MonitoringManager; // MonitoringManager instance
  private permissionManager: PermissionManager; // PermissionManager instance


  constructor(server: McpServer, config: InfectedConfig, toolCacheManager: ToolCacheManager, permissionManager: PermissionManager, monitoringManager: MonitoringManager) {
    this.server = server;
    this.config = config;
    this.toolsDirPath = path.resolve(process.cwd(), config.toolsDir);
    this.toolCacheManager = toolCacheManager; // Assign ToolCacheManager
    this.permissionManager = permissionManager; // Assign PermissionManager
    this.monitoringManager = monitoringManager; // Assign MonitoringManager
  }

  public setConfig(config: InfectedConfig): void {
    this.config = config;
    const newToolsDirPath = path.resolve(process.cwd(), config.toolsDir);
    if (this.toolsDirPath !== newToolsDirPath) {
      this.toolsDirPath = newToolsDirPath;
      if (this.watcher) {
          this.stopWatching(); // Stop old watcher
          this.setupWatcher(); // Start new watcher with updated path
      }
    }
  }

  // Initial load of tools and start watching for changes
  async startWatching(): Promise<void> {
    await this.initialLoad();
    this.setupWatcher();
  }

  // Initial loading of all tools
  private async initialLoad(): Promise<void> {
    logger.info(`Loading tools from directory: ${this.toolsDirPath}...`);

    try {
      await fsPromises.access(this.toolsDirPath);
      const files = await fsPromises.readdir(this.toolsDirPath, { recursive: true });

      for (const file of files) {
        if (file.endsWith('.ts') || file.endsWith('.js')) {
          const fullPath = path.join(this.toolsDirPath, file);
          await this.loadTool(fullPath);
        }
      }
    } catch (dirError: any) {
      if (dirError.code === 'ENOENT') {
        logger.warn(`  Tools directory '${this.config.toolsDir}' not found. Skipping dynamic tool loading.`);
      } else {
        logger.error(`  Error accessing tools directory '${this.config.toolsDir}': ${dirError instanceof Error ? dirError.message : String(dirError)}`);
      }
    }
    logger.info('Dynamic tool loading complete.');
  }

  // Setup file system watcher
  private setupWatcher(): void {
    if (!this.config.hotReload || !this.toolsDirPath) {
      logger.info('Hot-reloading for tools is disabled.');
      return;
    }

    try {
      this.watcher = fs.watch(this.toolsDirPath, { recursive: true }, (eventType, filename) => {
        if (filename) {
          const fullPath = path.join(this.toolsDirPath, filename);
          // Debounce to prevent multiple events for single save operations
          // In a real-world scenario, a more robust debouncing or a library like chokidar would be used.
          setTimeout(() => this.handleFileChange(eventType, fullPath), 100);
        }
      });
      logger.info(`Watching for tool changes in ${this.toolsDirPath}...`);
    } catch (error) {
      logger.error(`Failed to set up watcher for tools directory: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  private async handleFileChange(eventType: string, fullPath: string): Promise<void> {
    if (!(fullPath.endsWith('.ts') || fullPath.endsWith('.js'))) {
      return; // Only process TS/JS files
    }

    const toolName = this.toolNamesByFilePath.get(fullPath);

    switch (eventType) {
      case 'change':
        if (toolName) {
          logger.info(`Tool file changed: ${fullPath}. Reloading tool '${toolName}'.`);
          await this.reloadTool(fullPath, toolName);
        } else {
          logger.info(`New or unknown tool file changed: ${fullPath}. Attempting to load.`);
          await this.loadTool(fullPath); // Might be a new tool not yet loaded
        }
        break;
      case 'rename': // This event fires for both creation and deletion (when a file is renamed away)
        // If file exists, it's a new file or a rename TO this file
        try {
          await fsPromises.access(fullPath);
          if (!toolName) { // It's a new file
            logger.info(`New tool file detected: ${fullPath}. Loading tool.`);
            await this.loadTool(fullPath);
          } else { // It's a rename from another file (should be handled by old file's rename event)
            // Or a tool that was deleted and recreated quickly
            logger.info(`Tool file renamed or recreated: ${fullPath}. Reloading tool '${toolName}'.`);
            await this.reloadTool(fullPath, toolName);
          }
        } catch (error: any) {
          if (error.code === 'ENOENT') { // File does not exist, it was deleted or renamed away
            if (toolName) {
              logger.info(`Tool file deleted: ${fullPath}. Unloading tool '${toolName}'.`);
              await this.unloadTool(tool.name);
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
    // For ESM, this is tricky. The best way is to append a unique query parameter to the import path.
    // For CommonJS (if ts-node/commonjs is used), 'delete require.cache[require.resolve(filePath)]' would work.
    // Assuming ESM dynamic import in a modern TS/Node setup.
    // The dynamic import with cache-busting query parameter will handle the "invalidation" by loading a new module instance.
    // Node.js's native ES module loader typically caches modules by their URL. Appending a unique query string
    // makes the URL unique, forcing a fresh load.
  }

  private async loadTool(fullPath: string): Promise<void> {
    this.invalidateRequireCache(fullPath); // Clear cache before importing

    try {
      // Use a cache-busting query parameter for dynamic ESM imports
      const toolModule = await import(`${fullPath}?update=${Date.now()}`);
      const parsedTool = ToolSchema.safeParse(toolModule);

      if (parsedTool.success) {
        const tool: Tool = parsedTool.data;

        // Deregister old tool if a tool with the same name was loaded from a different path
        // or if it's a reload and the name has changed (though unlikely for simple reloads)
        const existingTool = this.loadedTools.get(tool.name);
        if (existingTool && existingTool.filePath !== fullPath) {
          logger.warn(`Tool name '${tool.name}' from '${fullPath}' conflicts with existing tool from '${existingTool.filePath}'. Deregistering old tool.`);
          await this.unloadTool(tool.name);
        } else if (existingTool) {
            // If it's the same file path, it means a reload, so we need to deregister first
            await this.unloadTool(tool.name);
        }
        
        const originalExecute = tool.execute;
        const permissionAndCachedAndMonitoredExecute = async (args: any) => {
          const startTime = hrtime.bigint(); // Start timer
          let success = false;
          let isCached = false;
          let result: any;

          try {
            // --- Permission Check (BEFORE caching) ---
            if (!this.permissionManager.check(tool.name)) {
              throw new SecurityError(`Permission denied to execute tool: ${tool.name}`); 
            }

            // --- Caching Logic ---
            if (this.config.cache?.enabled) { // Assuming global cache enabled flag
              const cacheKey = tool.name; // Tool name as part of the key
              const cachedResult = this.toolCacheManager.get(cacheKey, args);
              if (cachedResult) {
                logger.debug(`Returning cached result for tool: ${tool.name}`);
                isCached = true;
                result = cachedResult;
              }
            }

            if (!isCached) {
              result = await originalExecute(args);
              success = true; // Execution successful if no error thrown
              // Cache the result if caching is enabled and it was an actual execution
              if (this.config.cache?.enabled) {
                const cacheKey = tool.name;
                this.toolCacheManager.set(cacheKey, args, result);
              }
            } else {
                success = true; // Cached result is considered a successful retrieval
            }
          } catch (error) {
            success = false;
            throw error; // Re-throw error to propagate failure
          } finally {
            const endTime = hrtime.bigint(); // End timer
            const durationNs = endTime - startTime;
            const durationMs = Number(durationNs / 1_000_000n); // Convert nanoseconds to milliseconds
            
            // Report execution to MonitoringManager
            this.monitoringManager.reportToolExecution(tool.name, durationMs, success, isCached);
          }
          return result;
        };


        const deregisterFn = this.server.registerTool(tool.name, {
          title: tool.name,
          description: tool.description,
          inputSchema: tool.parameters,
        }, permissionAndCachedAndMonitoredExecute); // Use the wrapped execute function
        
        this.loadedTools.set(tool.name, { filePath: fullPath, tool, deregister: deregisterFn });
        this.toolNamesByFilePath.set(fullPath, tool.name);
        logger.info(`  Tool '${tool.name}' loaded (with caching, permissions, and monitoring) and registered from ${fullPath}.`);
      } else {
        logger.warn(`  Skipping '${fullPath}': Does not export a valid tool structure. Errors: ${parsedTool.error.errors.map(e => e.message).join(', ')}`);
      }
    } catch (importError) {
      logger.error(`  Error importing or processing tool file '${fullPath}': ${importError instanceof Error ? importError.message : String(importError)}`);
    }
  }

  private async unloadTool(toolName: string): Promise<void> {
    const loadedTool = this.loadedTools.get(toolName);
    if (loadedTool) {
      if (loadedTool.deregister) {
          loadedTool.deregister();
          // Invalidate cache for this tool when unloaded
          this.toolCacheManager.invalidate(toolName);
          logger.info(`  Tool '${toolName}' deregistered.`);
      } else {
          logger.warn(`  McpServer has no explicit deregister method. Tool '${toolName}' might still be active.`);
      }
      this.loadedTools.delete(toolName);
      this.toolNamesByFilePath.delete(loadedTool.filePath);
      logger.info(`  Tool '${toolName}' unloaded.`);
    } else {
      logger.warn(`  Attempted to unload unknown tool '${toolName}'.`);
    }
  }

  private async reloadTool(fullPath: string, toolName: string): Promise<void> {
    await this.unloadTool(toolName); // Unload the old version
    await this.loadTool(fullPath); // Load the new version
  }

  // Cleanup watcher when server stops
  stopWatching(): void {
    if (this.watcher) {
      this.watcher.close();
      logger.info(`Stopped watching for tool changes in ${this.toolsDirPath}.`);
      this.watcher = undefined;
    }
  }
}
