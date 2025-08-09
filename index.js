import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";
import { exec } from "node:child_process";
dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(API_KEY);

// Example tool
function getWeatherInfo(cityName) {
  return `${cityName} weather is 43°C`;
}

function executeCommand(command) {
  return new Promise((resolve, reject) => {
    exec(command, (err, stdout, stderr) => {
      if (err) {
        return reject("Reject error : ", err);
      }

      resolve(`stdout =  ${stdout} \n stderr =  ${stderr}`);
    });
  });
}

const TOOLS_MAP = {
  getWeatherInfo,
  executeCommand,
};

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
- executeCommand(command): string Executes a given command on user's deviceand return the STDOUT and STDERR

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
  // First message MUST be role: "user"
  const chat = genAI
    .getGenerativeModel({ model: "gemini-2.5-flash" })
    .startChat({
      history: [
        {
          role: "user",
          parts: [{ text: SYSTEM_PROMPT }],
        },
      ],
    });

  while (true) {
  const result = await chat.sendMessage(
    `You must respond ONLY in JSON objects exactly like in the SYSTEM_PROMPT.
     No markdown. No extra text. 
     Question: What is the configuration in my package.json?`
  );

  const rawText = result.response.text ? result.response.text() : null;

  if (!rawText) {
    console.error("Model returned no text, stopping.");
    break;
  }

  console.log("Raw Model Output:", rawText); // 👈 Debug

  let matches = rawText.match(/\{[\s\S]*?\}(?=\s*\{|\s*$)/g);

  if (!matches) {
    console.error("No valid JSON found in response, stopping.");
    break;
  }

  for (const jsonStr of matches) {
    let parsed;
    try {
      parsed = JSON.parse(jsonStr);
    } catch (e) {
      console.error("Invalid JSON from model:", jsonStr);
      break;
    }

    if (parsed.step === "thinking") {
      console.log(`Thinking: ${parsed.content}`);
      continue;
    }

    if (parsed.step === "action") {
      const toolName = parsed.tool;
      const toolInput = parsed.input;
      console.log(`Calling Tool: ${toolName} with input: ${toolInput}`);

      if (TOOLS_MAP[toolName]) {
        const observation = await TOOLS_MAP[toolName](toolInput);

        await chat.sendMessage({
          role: "user",
          parts: [{ text: `OBSERVATION: ${observation}` }],
        });
      } else {
        console.error(`Tool ${toolName} not found.`);
        break;
      }
    }

    if (parsed.step === "observe") {
      console.log(`Observation: ${parsed.content}`);
      continue;
    }

    if (parsed.step === "output") {
      console.log(`Final Answer: ${parsed.content}`);
      break;
    }
  }
}

}

main();
