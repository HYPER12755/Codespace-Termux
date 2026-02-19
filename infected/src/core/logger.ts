import winston from 'winston';
import chalk from 'chalk';
import { EventEmitterTransport } from './log-event-emitter'; // Import the custom transport

// Define custom levels and colors
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

winston.addColors(colors);

// Custom format for console transport
const consoleFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => `${info.timestamp} ${info.level}: ${info.message}`
  )
);

// Custom format for file transport (no color)
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.printf(
    (info) => `${info.timestamp} ${info.level}: ${info.message}`
  )
);

const logger = winston.createLogger({
  levels,
  transports: [
    new winston.transports.Console({
      format: consoleFormat,
      level: process.env.LOG_LEVEL || 'info', // Default to info, configurable via LOG_LEVEL env var
      handleExceptions: true // Ensure console also captures exceptions
    }),
    new winston.transports.File({
      filename: 'error.log',
      level: 'error',
      format: fileFormat,
      handleExceptions: true, // Capture exceptions to error.log
      maxsize: 5 * 1024 * 1024, // 5MB
      maxFiles: 5,
      tailable: true
    }),
    new winston.transports.File({
      filename: 'combined.log',
      level: 'debug', // Log everything from debug level and above to file
      format: fileFormat,
      handleExceptions: true, // Capture exceptions to combined.log
      maxsize: 10 * 1024 * 1024, // 10MB
      maxFiles: 10,
      tailable: true
    }),
    // Add the custom EventEmitterTransport for real-time log streaming
    new EventEmitterTransport({
        level: 'debug', // Emit all log levels
        handleExceptions: true // Emit exceptions through event emitter
    })
  ],
  exceptionHandlers: [
    new winston.transports.File({ filename: 'exceptions.log' }), // Dedicated exception file
  ],
  rejectionHandlers: [
    new winston.transports.File({ filename: 'rejections.log' }), // Dedicated rejection file
  ],
  exitOnError: false // Do not exit on handled exceptions, Winston will do its job
});

// Override console methods to use the logger
console.log = (...args: any[]) => logger.info(args.map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' '));
console.info = (...args: any[]) => logger.info(args.map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' '));
console.warn = (...args: any[]) => logger.warn(args.map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' '));
console.error = (...args: any[]) => logger.error(args.map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' '));
console.debug = (...args: any[]) => logger.debug(args.map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' '));

export default logger;
