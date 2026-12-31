import { Annotation } from "@langchain/langgraph";


export const AgentState = Annotation.Root({
    userInput: Annotation(),
    response: Annotation()
});