# LLXPRT.md

## Project Overview

This project, `mcp-template`, is a comprehensive Model Context Protocol (MCP) server template built with TypeScript and Node.js. It provides a robust foundation for building Model Context Protocol servers with support for multiple transport modes: stdio, SSE (Server-Sent Events), and HTTP streams. The template includes authentication, logging, and a sample weather tool to demonstrate the MCP tool implementation pattern.

## Building and Running

### Build

To compile the TypeScript code, run:

```bash
npm run build
```

### Run

To start the server in production mode, use:

```bash
npm start
```

For development, you can run the server in watch mode:

```bash
npm run dev
```

### Test

To run the test suite, use:

```bash
npm test
```

For coverage reports:

```bash
npm run test:coverage
```

## Development Conventions

*   **Language**: TypeScript with Node.js
*   **Package Management**: Uses npm or pnpm
*   **Code Formatting**: Uses Biome for code formatting
*   **Testing**: Uses Node.js built-in test runner
*   **Type Safety**: Strongly typed with TypeScript and Zod for runtime validation

## Architecture

The project follows a modular architecture with different transport modes:

*   **Main Server**: Implements the MCP server using the official SDK
*   **Transport Layer**: Supports stdio, SSE, and HTTP streams transport modes
*   **Tool Interface**: Standardized interface for implementing MCP tools
*   **Weather Tool**: Sample implementation demonstrating tool creation
*   **HTTP Server**: Express-based server for SSE and HTTP streams modes with authentication

## Key Features

*   **Multiple Transport Modes**: Supports stdio, SSE, and HTTP streams for different deployment scenarios
*   **Authentication**: API key-based authentication for HTTP-based transport modes
*   **Sample Tool Implementation**: Includes a weather tool using Open Meteo API as an example
*   **Configurable Environment**: Supports different configurations via environment variables
*   **Health Checks**: Built-in health check endpoint for monitoring
*   **Session Management**: HTTP streams mode includes session management capabilities
*   **Structured Logging**: Comprehensive logging for debugging and monitoring
*   **Zod Validation**: Runtime validation using Zod for all tool inputs
*   **Docker Support**: Includes Dockerfile for containerized deployments