import { Tool as McpTool, McpServer } from '@modelcontextprotocol/sdk';
import { InfectedConfig } from '../config'; // Our own InfectedConfig from our config module.

// Import actual manager classes
import { ProcessManager } from '../core/process-manager';
import { TerminalManager } from '../core/terminal-manager';
import { FileManager } from '../core/file-manager';
import { MonitoringManager } from '../core/monitoring-manager';
import { SecurityManager } from '../security/manager';
import { CommandHistoryManager } from '../core/enhanced-history-manager';
import { McpShellConfigManager } from '../core/shell-config-manager'; // Renamed mcp-shell-server's config manager
import { ToolCacheManager } from '../core/tool-cache-manager'; // Add this import
import { PermissionManager } from '../core/permission-manager'; // Add this import

// Re-export specific mcp-shell-server types for convenience if needed, 
// otherwise, modules should import directly from 'types/mcp-shell-server'
export type {
  ExecutionMode,
  ExecutionStatus,
  ProcessSignal,
  EnvironmentVariables,
  OutputTruncationReason,
  OutputStatus,
  GuidanceInfo,
  ExecutionInfo,
  ExecutionProcessInfo,
  ShellType,
  TerminalInfo,
  // FileManager as McpFileManagerType, // Avoid conflict if our FileManager is used
  MonitorInfo,
  SystemStats,
  ErrorInfo,
  SecurityRestrictions,
  SecurityMode,
  ElicitationResult,
} from './shell-server'; // Renamed directory


export type Tool = McpTool;

// Define an interface for the collection of manager instances
export interface ManagerInstances {
  processManager: ProcessManager;
  terminalManager: TerminalManager;
  fileManager: FileManager;
  monitoringManager: MonitoringManager;
  securityManager: SecurityManager;
  commandHistoryManager: CommandHistoryManager;
  mcpShellConfigManager: McpShellConfigManager;
  toolCacheManager: ToolCacheManager; 
  permissionManager: PermissionManager; // Add this line
}

export interface Module {
  name: string;
  register(
    server: McpServer, 
    config: InfectedConfig, 
    managers: ManagerInstances // Use the new interface
  ): Promise<void>;
  shutdown?(): Promise<void>; // Optional shutdown method
}

export interface PluginMetadata {
  name: string;
  version: string;
  description: string;
  // Potentially add more fields like 'author', 'homepage', 'configSchema'
}

export interface Plugin {
  metadata: PluginMetadata;
  initialize(server: McpServer, config: InfectedConfig): Promise<void>;
  shutdown?(): Promise<void>; // Optional shutdown method
}
