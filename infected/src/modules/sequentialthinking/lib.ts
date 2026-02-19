import logger from '../../core/logger'; // Use our central logger
import { StreamPublisher } from '../../core/stream-publisher'; // Import StreamPublisher
import { v4 as uuidv4 } from 'uuid'; // Import uuid for generating execution_id if needed

export interface ThoughtData {
  thought: string;
  thoughtNumber: number;
  totalThoughts: number;
  isRevision?: boolean;
  revisesThought?: number;
  branchFromThought?: number;
  branchId?: string;
  needsMoreThoughts?: boolean;
  nextThoughtNeeded: boolean;
  execution_id?: string; // Add execution_id to ThoughtData
}

export class SequentialThinkingServer {
  private thoughtHistory: ThoughtData[] = [];
  private branches: Record<string, ThoughtData[]> = {};
  private disableThoughtLogging: boolean;
  private streamPublisher: StreamPublisher | undefined;

  constructor(streamPublisher?: StreamPublisher) {
    this.streamPublisher = streamPublisher;
    this.disableThoughtLogging = (process.env.DISABLE_THOUGHT_LOGGING || "").toLowerCase() === "true";
  }

  private formatThought(thoughtData: ThoughtData): string {
    const { thoughtNumber, totalThoughts, thought, isRevision, revisesThought, branchFromThought, branchId } = thoughtData;

    let prefix = '';
    let context = '';

    // Replaced chalk with plain text indicators for logging
    if (isRevision) {
      prefix = 'Revision';
      context = ` (revising thought ${revisesThought})`;
    } else if (branchFromThought) {
      prefix = 'Branch';
      context = ` (from thought ${branchFromThought}, ID: ${branchId})`;
    } else {
      prefix = 'Thought';
      context = '';
    }

    const header = `${prefix} ${thoughtNumber}/${totalThoughts}${context}`;
    const border = '─'.repeat(Math.max(header.length, thought.length) + 4);

    return `
┌${border}┐
│ ${header} │
├${border}┤
│ ${thought.padEnd(border.length - 2)} │
└${border}┘`;
  }

  public processThought(input: ThoughtData): { content: Array<{ type: "text"; text: string }>; isError?: boolean } {
    try {
      // Validation happens at the tool registration layer via Zod
      // Adjust totalThoughts if thoughtNumber exceeds it
      if (input.thoughtNumber > input.totalThoughts) {
        input.totalThoughts = input.thoughtNumber;
      }

      this.thoughtHistory.push(input);

      if (input.branchFromThought && input.branchId) {
        if (!this.branches[input.branchId]) {
          this.branches[input.branchId] = [];
        }
        this.branches[input.branchId].push(input);
      }

      if (!this.disableThoughtLogging) {
        const formattedThought = this.formatThought(input);
        logger.info(formattedThought); // Changed to logger.info
      }

      // Emit real-time notification
      if (this.streamPublisher) {
        const notificationExecutionId = input.execution_id || uuidv4(); // Use provided ID or generate a new one
        this.streamPublisher.notify('notifications/thought_step_progress', {
          execution_id: notificationExecutionId,
          thought_data: input,
          progress: input.thoughtNumber / input.totalThoughts,
          message: `Thought ${input.thoughtNumber}/${input.totalThoughts}: ${input.thought.substring(0, 100)}...`,
        });
      }

      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({
            thoughtNumber: input.thoughtNumber,
            totalThoughts: input.totalThoughts,
            nextThoughtNeeded: input.nextThoughtNeeded,
            branches: Object.keys(this.branches),
            thoughtHistoryLength: this.thoughtHistory.length
          }, null, 2)
        }]
      };
    } catch (error) {
      logger.error('Error processing sequential thought:', { error: error instanceof Error ? error.message : String(error) }); // Changed to logger.error
      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify({
            error: error instanceof Error ? error.message : String(error),
            status: 'failed'
          }, null, 2)
        }],
        isError: true
      };
    }
  }
}
