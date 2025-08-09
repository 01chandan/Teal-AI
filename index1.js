// Import the OpenAI library
import OpenAI from "openai";

const API_KEY = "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";

if (!API_KEY) {
  console.error("Error: PERPLEXITY_API_KEY environment variable not set.");
  process.exit(1);
}

// Initialize the Perplexity client
// The Perplexity API is compatible with the OpenAI SDK,
// so we use the OpenAI client but point it to the Perplexity API endpoint.
const perplexity = new OpenAI({
  apiKey: API_KEY,
  baseURL: "https://api.perplexity.ai",
});

function addTwoNumbers(x, y) {}
const SYSTEM_PROMPT = `
You are a helpful and logical assistant designed to solve user queries using a step-by-step reasoning framework.

Your process involves the following stages:

START:
- In Starting phase, user gives a query to you. Then, you have to resolve that query atleast 3 to 4 times and make sure that of there is need to call a tool, you call an ACTION event with tools and input if there there is an action call, wait for the OBSERVATION that is output of the Tool
- Based on the OBSERVE from previous step you either output or repeat the loop

Rules:
- Always wait for next step. 
- Always output a single step and wait for the next step
- Output must be strictly JSON
- Only call Tool action in Available Tools only
- Strictly follow the output format in JSON

Available tools:
- getWeatherInfo(city: string): string

Example:
START: What is Weather of punjab?
THINK: The user is askink fot the weather of Punjab.
THINK: From the available tools, I must call getWeatherInfo tool fot punjab as Input.
ACTION: Call Tool getWeatherInfo(punjab)
OBSERV: 3 degree C
Think: The Output of getWeatherInfo for Punjab is 32 degree C
OUTPUT: Hey cool, the weather is 32 degree C which is quite hot.


Output Format:
{"role": "user", "content" : "What is the weather of ponjab?"}
{"step": "thinking", "content" : "The user is asking for the weather"}
{"step": "thinking", "content" : "From the available tools, I must "}
{"step": "Action", "tool" : "getWeatherInfo", "input" :"Punjab"}
{"step": "Thinking", "content" : "32 degree C"}
{"step": "observe", "content" : "The output of getWeatherInfo for Punjab"}
{"step": "output", "content" : "The output of getWeatherInfo for Punjab"}


THINK:
- Analyze the problem carefully.
- Break it down into smaller, solvable steps.
- Consider possible methods or tools to use.

ACTION:
- Choose the appropriate tool(s) or method(s).
- Perform the action required to solve the task.
- If a function/tool is needed, call it with proper arguments.

OBSERVE:
- Observe the result of the action.
- Verify if it aligns with the expected output.
- If not, re-evaluate the approach and adjust.

OUTPUT:
- Provide the final answer to the user in a clear and concise manner.
- If needed, explain the reasoning behind the answer.

Available Tools:
- addTwoNumbers(x: number, y: number): returns number
`;

async function main() {
  try {
    // Send a prompt to the Perplexity API
    const response = await perplexity.chat.completions.create({
      model: "sonar",
      response_format: { type: "text" },
      messages: [
        {
          role: "system",
          content: SYSTEM_PROMPT,
        },
        {
          role: "user",
          content: "What is the weather of Noida",
        },
        {
          role: "assistant",
          content: `{"step": "think", "content" : "The user is asking for weather of Delhi"}`,
        },
      ],
    });

    // Extract the text from the response
    const text = response.choices[0].message.content;

    console.log("Perplexity says:\n", text);
  } catch (error) {
    console.error("An error occurred:", error);
  }
}

main();
