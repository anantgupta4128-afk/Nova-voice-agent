import { ChatGroq } from "@langchain/groq";
import dotenv from "dotenv"
dotenv.config()



export const llm = new ChatGroq({
    model: "openai/gpt-oss-20b",

    temperature: 0.7,
    apiKey: process.env.GROQ_API_KEY
});