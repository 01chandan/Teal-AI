import { GoogleGenerativeAI } from "@google/generative-ai";
import dotenv from "dotenv";
import { exec } from "node:child_process";
import fs from "fs";
dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(API_KEY);

// Example tool
function getWeatherInfo(cityName) {
  return `${cityName} weather is 43°C`;
}

// Tool to read file content
function readFile({ filePath }) {
  console.log(`Reading file from path: ${filePath}`);
  try {
    // Check if the file exists before trying to read it
    if (!fs.existsSync(filePath)) {
      return `Error: File not found at path: ${filePath}`;
    }
    const data = fs.readFileSync(filePath, "utf-8");
    return data;
  } catch (error) {
    return `Error reading file: ${error.message}`;
  }
}
function writeFile({ filePath, content }) {
  console.log(`Writing to file: ${filePath}`);
  try {
    fs.writeFileSync(filePath, content, "utf-8");
    return `File written successfully to ${filePath}`;
  } catch (error) {
    return `Error writing file: ${error.message}`;
  }
}
function listFiles({ directoryPath = "." }) {
  // Default to current directory
  console.log(`Listing files in: ${directoryPath}`);
  try {
    const files = fs.readdirSync(directoryPath);
    return `Files in '${path.resolve(directoryPath)}':\n- ${files.join("\n- ")}`;
  } catch (error) {
    return `Error listing files: ${error.message}`;
  }
}
function createDirectory({ directoryPath }) {
  console.log(`Creating directory: ${directoryPath}`);
  try {
    // The 'recursive: true' option creates parent directories if they don't exist.
    // This is crucial for creating nested folders.
    if (!fs.existsSync(directoryPath)) {
      fs.mkdirSync(directoryPath, { recursive: true });
      return `Directory '${directoryPath}' created successfully.`;
    }
    return `Directory '${directoryPath}' already exists.`;
  } catch (error) {
    return `Error creating directory: ${error.message}`;
  }
}

const TOOLS_MAP = {
  getWeatherInfo,
  readFile,
  writeFile,
  listFiles,
  createDirectory,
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
- readFile(filePath: string): string Reads the content of a file from the given path and returns it as JSON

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
    // Define the tools in the format the Gemini API expects
    const tools = [
      {
        functionDeclarations: [
          {
            name: "readFile",
            description:
              "Reads the content of a file from the given path and returns it.",
            parameters: {
              type: "OBJECT",
              properties: {
                filePath: {
                  type: "STRING",
                  description:
                    "The path to the file. e.g., 'package.json' or './src/index.js'",
                },
              },
              required: ["filePath"],
            },
          },
          {
            name: "writeFile",
            description:
              "Writes content to a file. Creates the file if it does not exist, and overwrites it if it does.",
            parameters: {
              type: "OBJECT",
              properties: {
                filePath: {
                  type: "STRING",
                  description:
                    "The path for the file to be written. e.g., 'output.txt'",
                },
                content: {
                  type: "STRING",
                  description: "The content to write into the file.",
                },
              },
              required: ["filePath", "content"],
            },
          },
          {
            name: "listFiles",
            description:
              "Lists all files and directories within a specified directory.",
            parameters: {
              type: "OBJECT",
              properties: {
                directoryPath: {
                  type: "STRING",
                  description:
                    "The path to the directory. Defaults to the current directory if not specified.",
                },
              },
            },
          },
          {
            name: "executeCommand",
            description:
              "Executes a given command on the user's device and returns the output.",
            parameters: {
              type: "OBJECT",
              properties: {
                command: {
                  type: "STRING",
                  description: "The shell command to execute. e.g., 'ls -la'",
                },
              },
              required: ["command"],
            },
          },
          {
            name: "createDirectory",
            description:
              "Creates a new directory at the specified path. Useful for creating project folders.",
            parameters: {
              type: "OBJECT",
              properties: {
                directoryPath: {
                  type: "STRING",
                  description:
                    "The path of the directory to create. e.g., 'new_project'",
                },
              },
              required: ["directoryPath"],
            },
          },
        ],
      },
    ];

    // Get a generative model that can use the defined tools
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      tools: tools,
    });

    // Start a chat session
    const chat = model.startChat();

    // A more powerful prompt to demonstrate the new capabilities
    const prompt =
      "create a new folder in this project weather_app and make a small weather app which have delhi, haryana, and noida weatehr info using html, css and javascript";
    console.log(`User Prompt: ${prompt}\n`);

    // await chat.sendMessage(SYSTEM_PROMPT);
    // Send the prompt to the model
    let result = await chat.sendMessage(prompt);

    // --- 4. Tool-Calling Loop ---
    while (true) {
      const response = result.response;
      const functionCalls = response.functionCalls();

      if (functionCalls && functionCalls.length > 0) {
        console.log("Model wants to call a tool...");
        const toolResults = [];

        for (const fnCall of functionCalls) {
          const toolName = fnCall.name;
          const toolArgs = fnCall.args;

          console.log(`-> Tool Call: ${toolName}`);
          console.log(`-> Arguments: ${JSON.stringify(toolArgs)}`);

          if (TOOLS_MAP[toolName]) {
            const toolResult = await TOOLS_MAP[toolName](toolArgs);
            toolResults.push({
              functionResponse: {
                name: toolName,
                response: { content: toolResult },
              },
            });
          } else {
            console.error(`Error: Tool "${toolName}" not found.`);
            toolResults.push({
              functionResponse: {
                name: toolName,
                response: { content: `Error: Tool "${toolName}" not found.` },
              },
            });
          }
        }
        // Send all tool results back to the model in one go
        result = await chat.sendMessage(toolResults);
      } else {
        // If no more functions to call, print the final response and exit the loop
        console.log("\nFinal Model Response:");
        console.log(response.text());
        break;
      }
    }
  } catch (error) {
    console.error("An error occurred:", error);
  }
}

main();
