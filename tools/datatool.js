import { tool } from "@langchain/core/tools";
import { z } from "zod";

export const getCurrentDate = tool(
    async () => {
        return new Date().toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata"
        });
    },
    {
        name: "get_current_date",
        description: "Get the current date and time in India.",
        schema: z.object({})
    }
);