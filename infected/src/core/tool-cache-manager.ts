import { InfectedConfig } from '../config'; // Assuming access to overall config for cache settings
import logger from './logger'; // Use our central logger

interface CacheEntry {
  value: any;
  timestamp: number;
  ttl: number; // Time-to-live in milliseconds
}

export class ToolCacheManager {
  private cache = new Map<string, CacheEntry>();
  private defaultConfig: {
    enabled: boolean;
    defaultTTL: number; // in milliseconds
    maxSize: number; // max number of entries
  } = {
    enabled: true,
    defaultTTL: 5 * 60 * 1000, // 5 minutes
    maxSize: 1000,
  };
  
  // Metrics counters
  private _totalCacheRequests = 0;
  private _cacheHits = 0;
  private _cacheMisses = 0;

  private cleanupInterval: NodeJS.Timeout | undefined;

  constructor(config?: InfectedConfig['cache']) {
    if (config) {
      this.defaultConfig = {
        ...this.defaultConfig,
        ...config,
      };
    }
    // Moved startCleanupInterval() call to be explicit or on-demand from MonitoringManager
    logger.info(`ToolCacheManager initialized. Enabled: ${this.defaultConfig.enabled}, Default TTL: ${this.defaultConfig.defaultTTL / 1000}s, Max Size: ${this.defaultConfig.maxSize}`);
  }

  public setConfig(config?: InfectedConfig['cache']): void {
    if (config) {
        this.defaultConfig = { ...this.defaultConfig, ...config };
    }
    // Optionally restart cleanup interval if config changes
  }

  private getKey(toolName: string, args: any): string {
    return `${toolName}:${JSON.stringify(args)}`;
  }

  get<T>(toolName: string, args: any): T | undefined {
    if (!this.defaultConfig.enabled) {
      return undefined;
    }

    this._totalCacheRequests++; // Increment total requests

    const key = this.getKey(toolName, args);
    const entry = this.cache.get(key);

    if (entry) {
      if (Date.now() < entry.timestamp + entry.ttl) {
        logger.debug(`Cache hit for ${toolName}.`);
        this._cacheHits++; // Increment hits
        return entry.value as T;
      } else {
        logger.debug(`Cache expired for ${toolName}.`);
        this.cache.delete(key); // Invalidate expired entry
        this._cacheMisses++; // Expired is also a miss
      }
    } else {
        this._cacheMisses++; // Not found is a miss
    }
    logger.debug(`Cache miss for ${toolName}.`);
    return undefined;
  }

  set(toolName: string, args: any, value: any, ttl?: number): void {
    if (!this.defaultConfig.enabled) {
      return;
    }

    const key = this.getKey(toolName, args);
    const entryTTL = ttl !== undefined ? ttl : this.defaultConfig.defaultTTL;

    if (this.cache.size >= this.defaultConfig.maxSize) {
      this.pruneCache(); // Make space if cache is full
    }

    this.cache.set(key, {
      value,
      timestamp: Date.now(),
      ttl: entryTTL,
    });
    logger.debug(`Cache set for ${toolName}. Current cache size: ${this.cache.size}`);
  }

  invalidate(toolName: string, args?: any): void {
    if (!this.defaultConfig.enabled) {
      return;
    }

    if (args) {
      const key = this.getKey(toolName, args);
      this.cache.delete(key);
      logger.debug(`Cache invalidated for specific entry of ${toolName}.`);
    } else {
      for (const key of this.cache.keys()) {
        if (key.startsWith(`${toolName}:`)) {
          this.cache.delete(key);
        }
      }
      logger.debug(`Cache invalidated for all entries of ${toolName}.`);
    }
  }

  clear(): void {
    logger.info('Clearing entire tool cache.');
    this.cache.clear();
    this._totalCacheRequests = 0;
    this._cacheHits = 0;
    this._cacheMisses = 0;
  }

  private pruneCache(): void {
    logger.debug('Pruning cache...');
    const now = Date.now();
    let oldestKey: string | undefined;
    let oldestTimestamp = now;

    for (const [key, entry] of this.cache.entries()) {
      if (now >= entry.timestamp + entry.ttl) {
        this.cache.delete(key);
      } else if (entry.timestamp < oldestTimestamp) {
        oldestTimestamp = entry.timestamp;
        oldestKey = key;
      }
    }

    if (this.cache.size >= this.defaultConfig.maxSize && oldestKey) {
      this.cache.delete(oldestKey);
      logger.debug(`Removed oldest entry from cache: ${oldestKey}.`);
    }
    logger.debug(`Cache pruned. Current size: ${this.cache.size}`);
  }

  // NEW: Public method to get cache statistics
  public getStats() {
    return {
      enabled: this.defaultConfig.enabled,
      totalRequests: this._totalCacheRequests,
      hits: this._cacheHits,
      misses: this._cacheMisses,
      size: this.cache.size,
      maxSize: this.defaultConfig.maxSize
    };
  }

  // Removed startCleanupInterval() from constructor; it will be managed externally (e.g., from MonitoringManager)
  stopCleanupInterval(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = undefined;
    }
  }
}
