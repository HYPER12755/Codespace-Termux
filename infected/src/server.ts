import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'; // Corrected import path
import { ServerTransport } from '@modelcontextprotocol/sdk';
import { ConfigManager } from './config'; // Our own ConfigManager
import { ModuleManager } from './core/module-loader';
import { ToolLoader } from './core/tool-loader';
import { PluginLoader } from './core/plugin-loader';
import { createStdioTransport } from './transports/stdio';
import { httpStreamTransportFactory } from './transports/http';
import { SSETransportFactory } from './transports/sse';
import { InfectedConfig } from './config'; // Corrected import path for InfectedConfig
import express from 'express';
import logger from './core/logger';
import { BackofficeServer } from './backoffice/server'; // Import BackofficeServer for cleanup
import { ToolCacheManager } from './core/tool-cache-manager'; // Import ToolCacheManager
import { PermissionManager } from './core/permission-manager'; // Import PermissionManager
import { SecurityError } from './utils/shell-errors'; // Import SecurityError
import { randomBytes } from 'node:crypto'; // Import for random token generation

// Import all manager classes
import { ProcessManager } from './core/process-manager';
import { TerminalManager } from './core/terminal-manager';
import { FileManager } from './core/file-manager';
import { MonitoringManager } from './core/monitoring-manager'; // Import MonitoringManager
import { SecurityManager } from './security/manager';
import { CommandHistoryManager } from './core/enhanced-history-manager';
import { McpShellConfigManager } from './core/shell-config-manager'; // The mcp-shell-server's config manager
import { ManagerInstances } from './types'; // Import ManagerInstances

export class InfectedServer {
  private server: McpServer;
  private configManager: ConfigManager; // Our core config manager
  private mcpShellConfigManager: McpShellConfigManager; // MCP Shell Server's config manager
  private moduleManager: ModuleManager;
  private toolLoader: ToolLoader; // Modified ToolLoader
  private pluginLoader: PluginLoader;
  private config: InfectedConfig;
  private transport: ServerTransport | undefined;
  private backoffice?: BackofficeServer; // Declare backoffice property

  // Manager instances
  private processManager: ProcessManager;
  private terminalManager: TerminalManager;
  private fileManager: FileManager;
  private monitoringManager: MonitoringManager;
  private securityManager: SecurityManager;
  private commandHistoryManager: CommandHistoryManager;
  private toolCacheManager: ToolCacheManager; // Declare ToolCacheManager
  private permissionManager: PermissionManager; // Declare PermissionManager

  constructor() {
    this.configManager = new ConfigManager();
    // Initially load config defaults. The full config will be loaded in start().
    this.config = this.configManager.getConfig(); 

    // Initialize McpServer FIRST
    this.server = new McpServer({
      name: "infected",
      version: "1.0.0"
    });

    // --- Initialize all individual manager instances (order matters for dependencies) ---
    this.fileManager = new FileManager(); 
    this.mcpShellConfigManager = new McpShellConfigManager();
    this.processManager = new ProcessManager(50, '/tmp/mcp-shell-outputs', this.fileManager);
    this.terminalManager = new TerminalManager();
    this.commandHistoryManager = new CommandHistoryManager(this.mcpShellConfigManager.getEnhancedSecurityConfig());
    this.securityManager = new SecurityManager(this.mcpShellConfigManager.getEnhancedSecurityConfig()); // Config updated in start()
    this.toolCacheManager = new ToolCacheManager(this.config.cache); // Config updated in start()
    this.permissionManager = new PermissionManager(this.config); // Config updated in start()

    // Initialize MonitoringManager before ToolLoader, as ToolLoader depends on MonitoringManager
    this.monitoringManager = new MonitoringManager(this.toolLoader, this.toolCacheManager); // Error: this.toolLoader is not yet defined.
    // Self-correction: MonitoringManager's constructor should not depend on toolLoader or toolCacheManager initially.
    // It should receive them via a `setDependencies` method or its methods should accept them.
    // For now, MonitoringManager can be initialized without toolLoader/toolCacheManager, and they will be set later.

    // Corrected instantiation order:
    // Initialize MonitoringManager with default construction, then set its dependencies.
    this.monitoringManager = new MonitoringManager(); 
    // Now toolLoader can be initialized as MonitoringManager is available
    this.toolLoader = new ToolLoader(this.server, this.config, this.toolCacheManager, this.permissionManager, this.monitoringManager); 
    // Set MonitoringManager's dependencies after toolLoader and toolCacheManager are initialized
    this.monitoringManager.setToolManagers(this.toolLoader, this.toolCacheManager); // NEW: set dependencies method

    // --- Create managerInstances object with all initialized managers ---
    const managerInstances: ManagerInstances = {
      processManager: this.processManager,
      terminalManager: this.terminalManager,
      fileManager: this.fileManager,
      monitoringManager: this.monitoringManager, 
      securityManager: this.securityManager,
      commandHistoryManager: this.commandHistoryManager,
      mcpShellConfigManager: this.mcpShellConfigManager,
      toolCacheManager: this.toolCacheManager,
      permissionManager: this.permissionManager, 
    };

    // --- Apply Permission Wrapper to server.registerTool ---
    const originalRegisterTool = this.server.registerTool.bind(this.server);
    this.server.registerTool = (name, schema, execute) => {
      const wrappedExecute = async (args: any) => {
        // Here, the permission check is applied *before* tool execution
        if (!this.permissionManager.check(name)) {
          throw new SecurityError(`Permission denied to execute tool: ${name}. Check your server's permissions configuration.`); 
        }
        return execute(args);
      };
      return originalRegisterTool(name, schema, wrappedExecute);
    };

    // Initialize moduleManager, pluginLoader with constructed objects (using managerInstances)
    this.moduleManager = new ModuleManager(this.server, this.config, managerInstances); // Pass managerInstances
    this.pluginLoader = new PluginLoader();
    
    // Initialize EnhancedSafetyEvaluator in SecurityManager
    this.securityManager.initializeEnhancedEvaluator(this.commandHistoryManager, this.server);

    // Set manager dependencies
    this.processManager.setTerminalManager(this.terminalManager);

    // Set up ProcessManager callbacks here
    this.processManager.setBackgroundProcessCallbacks({
      onComplete: async (executionId, executionInfo) => {
        logger.info(`Background process ${executionId} completed.`);
        await this.server.notification({ method: 'notifications/message', params: { level: 'info', data: `Process ${executionId} completed.` } });
      },
      onError: async (executionId, executionInfo, error) => {
        logger.error(`Background process ${executionId} failed: ${error}`);
        await this.server.notification({ method: 'notifications/message', params: { level: 'error', data: `Process ${executionId} failed: ${error}` } });
      },
      onTimeout: async (executionId, executionInfo) => {
        logger.warn(`Background process ${executionId} timed out.`);
        await this.server.notification({ method: 'notifications/message', params: { level: 'warn', data: `Process ${executionId} timed out.` } });
      },
      onOutputData: async (executionId, data, isStderr) => {
        await this.server.notification({
          method: 'notifications/progress', 
          params: {
            execution_id: executionId,
            type: isStderr ? 'stderr' : 'stdout',
            data: data,
          },
        });
      },
    });

    // Optional Backoffice server (if enabled)
    if (process.env['BACKOFFICE_ENABLED'] === 'true') {
      this.backoffice = new BackofficeServer({
        processManager: this.processManager,
        terminalManager: this.terminalManager,
        fileManager: this.fileManager,
        historyManager: this.commandHistoryManager,
        config: this.config, // Pass the main InfectedConfig instance
        monitoringManager: this.monitoringManager // Pass MonitoringManager to BackofficeServer
      });
    }
  }

  async start() {
    logger.info('Server starting...');
    // Load config here, after constructor, as it might involve async operations
    this.config = await this.configManager.loadConfig(); 
    await this.mcpShellConfigManager.loadConfig(); 
    logger.info('Main Configuration loaded:', this.config);
    logger.info('MCP Shell Server Configuration loaded.');

    // --- Process Random Auth Token ---
    if (this.config.auth?.randomAuthTokenEnabled) {
      const generatedKey = randomBytes(32).toString('hex'); // Generate a 64-char hex key
      this.config.auth.apiKey = [generatedKey]; // Override configured keys with the new random one
      this.config.auth.enabled = true; // Ensure authentication is enabled
      logger.warn('----------------------------------------------------');
      logger.warn('  RANDOM AUTH TOKEN GENERATED: %s', generatedKey);
      logger.warn('  THIS TOKEN IS VALID FOR THIS SESSION ONLY.');
      logger.warn('----------------------------------------------------');
    }

    // Update SecurityManager with full configuration
    this.securityManager.setConfig(this.mcpShellConfigManager.getEnhancedSecurityConfig(), this.config.llmSecurity);

    // Update loaders with the freshly loaded config
    this.toolLoader.setConfig(this.config);
    this.moduleManager.setConfig(this.config);
    this.toolCacheManager.setConfig(this.config.cache); // Update ToolCacheManager config
    this.permissionManager.setConfig(this.config); // Update PermissionManager config

    // --- Enhanced Startup Logging ---
    logger.info('----------------------------------------------------');
    logger.info('  Server Configuration Summary:');
    logger.info(`  Transport: ${this.config.transport}`);
    logger.info(`  Port: ${this.config.port}`);
    logger.info(`  Hot-Reload Enabled: ${this.config.hotReload}`);
    logger.info(`  Modules Loaded: ${this.config.modules.join(', ')}`);
    logger.info(`  Tools Directory: ${this.config.toolsDir}`);
    logger.info(`  Cache Enabled: ${this.config.cache?.enabled}`);
    logger.info(`  Auth Enabled: ${this.config.auth?.enabled}`);
    if (this.config.auth?.enabled) {
        if (this.config.auth.randomAuthTokenEnabled) {
            logger.info('  Auth Method: Randomly Generated Token (displayed above)');
        } else {
            logger.info(`  Auth Method: Static API Key(s) (configured: ${Array.isArray(this.config.auth.apiKey) ? this.config.auth.apiKey.length : (this.config.auth.apiKey ? 1 : 0)} key(s))`);
        }
    }
    logger.info(`  Permissions Default Policy: ${this.config.permissions?.defaultPolicy}`);
    logger.info(`  LLM Security Enabled: ${this.config.llmSecurity?.enabled}`);
    logger.info('----------------------------------------------------');


    // Start watching modules and tools for hot-reloading
    await this.moduleManager.startWatching(); 
    await this.toolLoader.startWatching(); 
    
    // Plugins loaded after modules and tools to allow them to extend existing functionalities
    await this.pluginLoader.loadPlugins(this.server, this.config);

    logger.info(`Initializing ${this.config.transport} transport...`);

    if (this.config.transport === 'stdio') {
        this.transport = createStdioTransport();
        await this.server.connect(this.transport);
        logger.info(`Infected MCP Server running on ${this.config.transport}`);
    } else {
        const app = express();
        const port = this.config.port;

        app.use(express.json());
        app.use(express.urlencoded({ extended: true }));

        // API Key Authentication Middleware
        const authEnabled = this.config.auth?.enabled;
        const apiKeys = Array.isArray(this.config.auth?.apiKey) ? this.config.auth.apiKey : (this.config.auth?.apiKey ? [this.config.auth.apiKey] : []);

        if (authEnabled) {
            if (apiKeys.length > 0) {
                logger.info('API Key authentication is ENABLED and key(s) are CONFIGURED. Requests will require X-API-Key header or apiKey query param.');
                app.use((req, res, next) => {
                    const providedApiKey = (req.headers['x-api-key'] as string) || (req.query.apiKey as string);
                    if (!providedApiKey || !apiKeys.includes(providedApiKey)) { // Check against array of keys
                        logger.warn(`Unauthorized access attempt from ${req.ip} with API Key: ${providedApiKey ? providedApiKey.substring(0, 4) + '...' : 'None'}`);
                        return res.status(403).json({ error: 'Forbidden: Invalid or missing API key' });
                    }
                    next();
                });
            } else {
                logger.warn('API Key authentication is ENABLED but NO API KEY is configured. All HTTP/SSE endpoints will be PUBLICLY ACCESSIBLE!');
            }
        } else {
            logger.info('API Key authentication is DISABLED. All HTTP/SSE endpoints are publicly accessible.');
        }

        app.use('/health', (_req, res) => {
            res.status(200).json({ status: 'ok' });
        });

        if (this.config.transport === 'http') {
            const { httpStreamRouter } = httpStreamTransportFactory(this.server);
            app.use(httpStreamRouter);
        } else if (this.config.transport === 'sse') {
            const { sseRouter } = SSETransportFactory(this.server);
            app.use(sseRouter);
        } else {
            throw new Error(`Unknown transport type for HTTP/SSE branch: ${this.config.transport}`);
        }

        app.use((_req, res) => {
            logger.warn(`404 Not Found: ${_req.method} ${_req.url}`);
            res.status(404).json({ error: 'Not Found' });
        });

        const appServer = app.listen(port, () => {
            logger.info(`Server is running on port ${port}`);
            if (this.config.transport === 'http') {
                logger.info(`HTTP Stream Endpoint: http://localhost:${port}/mcp`);
            } else if (this.config.transport === 'sse') {
                logger.info(`SSE Endpoint: http://localhost:${port}/sse`);
            }
        });

        const shutdown = () => {
          logger.warn('Received termination signal, shutting down Express server...');
          appServer.close(() => {
            logger.warn('Express server gracefully shut down.');
            // resolve() for Promise in start() is not reached in this block, need to handle this
            process.exit(0); // Exit process after server close
          });
        };
        process.on('SIGINT', shutdown);
        process.on('SIGTERM', shutdown);
    }

    // If backoffice is enabled, start it here
    if (this.backoffice) {
        this.backoffice.start().catch((e) => logger.error('Failed to start Backoffice', { error: String(e) }, 'backoffice'));
    }

    return new Promise<void>((resolve) => {
      if (this.transport) { // Only applies to stdio
        this.transport.onclose = () => {
          logger.warn('Transport closed, shutting down server.');
          resolve();
        };
      } else {
        // For HTTP/SSE, the express app.listen keeps the process alive.
        // The signal handlers for HTTP/SSE already call process.exit(0)
        // so this resolve is not strictly needed for that branch.
      }
    });
  }

  async cleanup(): Promise<void> {
    if (this.backoffice) {
      try {
        await this.backoffice.stop();
      } catch (e) {
        logger.warn('Backoffice stop failed', { error: String(e) }, 'backoffice');
      }
    }
    this.processManager.cleanup();
    this.terminalManager.cleanup();
    await this.fileManager.cleanup();
    this.monitoringManager.cleanup();
    this.toolLoader.stopWatching(); // Stop tool hot-reloading
    this.moduleManager.stopWatching(); // Stop module hot-reloading
    this.toolCacheManager.stopCleanupInterval(); // Stop tool cache cleanup
  }
}
