import type { McpServer } from "@modelcontextprotocol/sdk/server"; // Adapted SDK import
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse"; // Adapted SDK import
import express from "express";
import { InfectedConfig } from '../config'; // Corrected import path for InfectedConfig
import logger from '../core/logger'; // Import our central logger

export function SSETransportFactory(mcpServer: McpServer) {
	const transportMap = new Map<string, SSEServerTransport>();
	const sseRouter = express.Router();
	sseRouter.get("/sse", async (req, res) => {
		const transport = new SSEServerTransport("/messages", res);
		transportMap.set(transport.sessionId, transport);
		logger.info( // Replaced console.info
			`New SSE connection established with sessionId: ${transport.sessionId}, ip: ${req.ip}`,
		);
		await mcpServer.connect(transport);
	});
	sseRouter.post("/messages", async (req, res) => {
		const sessionId = req.query.sessionId as string;
		if (!sessionId) {
			logger.error("Message received without sessionId"); // Replaced console.error
			res.status(400).json({ error: "sessionId is required" });
			return;
		}

		const transport = transportMap.get(sessionId);

		logger.info( // Replaced console.log
			`message sessionId: ${sessionId} - transport: ${transport ? "exists" : "none"}`,
			req.body,
		);
		if (transport) {
			await transport.handlePostMessage(req, res, req.body);
		} else {
			// create a new transport if not found
			const newTransport = new SSEServerTransport("/messages", res);
			transportMap.set(newTransport.sessionId, newTransport);

			logger.error(`No transport found for sessionId: ${sessionId}`); // Replaced console.error
			res.status(404).json({ error: "Transport not found for sessionId" });
		}
	});

	return {
		sseTransportMap: transportMap,
		sseRouter: sseRouter,
	};
}
