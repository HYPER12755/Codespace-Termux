import { z } from "zod";

export const name = "hello_world";
export const description = "Says hello to the specified name.";
export const parameters = z.object({
  name: z.string().describe("The name to say hello to."),
});
export const execute = async (args: { name: string }) => {
  return {
    content: [{ type: "text", text: `Hello, ${args.name}!` }],
    structuredContent: { message: `Hello, ${args.name}!` },
  };
};
