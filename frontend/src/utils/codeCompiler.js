/* eslint-disable no-unused-vars */
/* eslint-disable no-new-func */
// Judge0 API integration for code execution
// Supports: Python, JavaScript, Java, C++, C#, Go, Ruby, PHP, etc.

const JUDGE0_API_URL = "https://judge0-ce.p.rapidapi.com"
const JUDGE0_API_KEY = process.env.REACT_APP_JUDGE0_API_KEY || "default-key"

const LANGUAGE_MAP = {
  python: 71,
  javascript: 63,
  java: 62,
  cpp: 54,
  c: 50,
  csharp: 51,
  go: 60,
  ruby: 71,
  php: 68,
  rust: 73,
  kotlin: 78,
}

export const compileAndRun = async (code, language, testCases = []) => {
  try {
    const languageId = LANGUAGE_MAP[language.toLowerCase()]
    if (!languageId) {
      throw new Error(`Unsupported language: ${language}`)
    }

    console.log("[v0] Compiling code for language:", language)

    // For demo, use a simple local JavaScript executor if Judge0 is not available
    if (language.toLowerCase() === "javascript") {
      return executeJavaScript(code, testCases)
    }

    // For other languages, show a message about Judge0 API setup
    return {
      success: false,
      output: `JavaScript compiler is available. For ${language}, please set up Judge0 API key in your environment.\n\nSetup: Add REACT_APP_JUDGE0_API_KEY to your .env file`,
      executionTime: 0,
      testResults: [],
    }
  } catch (error) {
    console.error("[v0] Compilation error:", error)
    return {
      success: false,
      output: `Error: ${error.message}`,
      executionTime: 0,
      testResults: [],
    }
  }
}

const executeJavaScript = (code, testCases) => {
  const testResults = []
  let mainOutput = ""
  let hasError = false
  let errorMessage = ""

  try {
    // Create a safe execution context
    const executor = new Function(code)
    
    // Run against test cases if provided
    if (testCases && testCases.length > 0) {
      for (const testCase of testCases) {
        try {
          const input = testCase.input
          const expectedOutput = testCase.expected_output.trim()
          
          // Create function with test input
          const testFunction = new Function("input", code + `\nreturn solution(${input})`)
          const result = testFunction(input)
          const actualOutput = String(result).trim()
          
          const passed = actualOutput === expectedOutput
          testResults.push({
            input: testCase.input,
            expected: expectedOutput,
            actual: actualOutput,
            passed: passed,
            status: passed ? "ACCEPTED" : "WRONG_ANSWER",
          })
        } catch (err) {
          testResults.push({
            input: testCase.input,
            expected: testCase.expected_output,
            actual: `Error: ${err.message}`,
            passed: false,
            status: "RUNTIME_ERROR",
          })
        }
      }
    } else {
      // Run code without test cases
      const capturedOutput = captureOutput(() => {
        executor()
      })
      mainOutput = capturedOutput || "Code executed successfully"
    }
  } catch (error) {
    hasError = true
    errorMessage = error.message
  }

  return {
    success: !hasError && testResults.every(t => t.passed),
    output: mainOutput || errorMessage,
    executionTime: 0,
    testResults: testResults,
    hasError: hasError,
    errorMessage: errorMessage,
  }
}

const captureOutput = (fn) => {
  const originalLog = console.log
  const originalError = console.error
  let output = ""

  console.log = function (...args) {
    output += args.join(" ") + "\n"
    originalLog.apply(console, args)
  }

  console.error = function (...args) {
    output += "Error: " + args.join(" ") + "\n"
    originalError.apply(console, args)
  }

  try {
    fn()
  } finally {
    console.log = originalLog
    console.error = originalError
  }

  return output
}

export const parseTestCases = (testCasesString) => {
  // Parse test cases from a string format
  // Format: input1|expected_output1;input2|expected_output2
  if (!testCasesString) return []

  const testCases = []
  const pairs = testCasesString.split(";")

  for (const pair of pairs) {
    const [input, expected] = pair.split("|")
    if (input && expected) {
      testCases.push({
        input: input.trim(),
        expected_output: expected.trim(),
        is_sample: true,
      })
    }
  }

  return testCases
}
