const axios = require('axios');


const getLanguageById = (lang)=>{

    const language = {
        "c++":54,
        "java":62,
        "javascript":63
    }


    return language[lang.toLowerCase()];
}

const splitTopLevel = (value, separator = ',') => {
  const parts = [];
  let current = '';
  let bracketDepth = 0;
  let inQuote = false;
  let quoteChar = '';

  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];

    if ((char === '"' || char === "'") && value[index - 1] !== '\\') {
      if (inQuote && char === quoteChar) {
        inQuote = false;
        quoteChar = '';
      } else if (!inQuote) {
        inQuote = true;
        quoteChar = char;
      }
    }

    if (!inQuote) {
      if (char === '[') bracketDepth += 1;
      if (char === ']') bracketDepth = Math.max(bracketDepth - 1, 0);
    }

    if (char === separator && !inQuote && bracketDepth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }

    current += char;
  }

  if (current.trim()) {
    parts.push(current.trim());
  }

  return parts;
};

const normalizeLanguage = (language = '') => String(language).toLowerCase();

const isFullProgram = (code = '', language = '') => {
  const normalizedLanguage = normalizeLanguage(language);
  if (normalizedLanguage === 'javascript') {
    return code.includes("readFileSync(0") || code.includes("process.stdin") || code.includes("process.stdout");
  }

  if (normalizedLanguage === 'java') {
    return code.includes("class Main") || code.includes("public static void main");
  }

  return code.includes("int main(");
};

const parseJavascriptSignature = (code = '') => {
  const match = code.match(/function\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/);
  if (!match) return null;

  return {
    functionName: match[1],
    params: splitTopLevel(match[2]).map((param) => ({
      name: param.trim()
    }))
  };
};

const parseCppSignature = (code = '') => {
  const match = code.match(/([A-Za-z_][\w:<>\s,&*]+?)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{/);
  if (!match) return null;

  const params = splitTopLevel(match[3]).map((param) => {
    const trimmed = param.trim().replace(/\s+/g, ' ');
    const parts = trimmed.split(' ');
    const name = parts.pop().replace(/[&*]/g, '');
    const type = parts.join(' ').replace(/\s*[&*]+\s*$/, '').trim();
    return { name, type };
  });

  return {
    returnType: match[1].trim(),
    functionName: match[2],
    params
  };
};

const parseJavaSignature = (code = '') => {
  const match = code.match(/public\s+(?:static\s+)?(.+?)\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*\{/);
  if (!match) return null;

  const params = splitTopLevel(match[3]).map((param) => {
    const trimmed = param.trim().replace(/\s+/g, ' ');
    const parts = trimmed.split(' ');
    const name = parts.pop();
    const type = parts.join(' ').trim();
    return { name, type };
  });

  return {
    returnType: match[1].trim(),
    functionName: match[2],
    params
  };
};

const buildJavascriptWrapper = (code = '') => {
  const signature = parseJavascriptSignature(code);
  if (!signature) return code;

  const argList = signature.params.map((param) => `parsed["${param.name}"]`).join(', ');

  return `${code}

function splitTopLevel(value, separator = ',') {
  const parts = [];
  let current = '';
  let bracketDepth = 0;
  let inQuote = false;
  let quoteChar = '';

  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];

    if ((char === '"' || char === "'") && value[i - 1] !== '\\\\') {
      if (inQuote && char === quoteChar) {
        inQuote = false;
        quoteChar = '';
      } else if (!inQuote) {
        inQuote = true;
        quoteChar = char;
      }
    }

    if (!inQuote) {
      if (char === '[') bracketDepth += 1;
      if (char === ']') bracketDepth = Math.max(bracketDepth - 1, 0);
    }

    if (char === separator && !inQuote && bracketDepth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }

    current += char;
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
}

function parseValue(raw) {
  const value = raw.trim();
  if (!value.length) return '';
  if (value.startsWith('[') && value.endsWith(']')) {
    return JSON.parse(value.replace(/'/g, '"'));
  }
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (/^-?\\d+$/.test(value)) return Number(value);
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    return value.slice(1, -1);
  }
  return value;
}

function parseInput(input) {
  const parsed = {};
  for (const assignment of splitTopLevel(input)) {
    const eqIndex = assignment.indexOf('=');
    if (eqIndex === -1) continue;
    const key = assignment.slice(0, eqIndex).trim();
    const value = assignment.slice(eqIndex + 1).trim();
    parsed[key] = parseValue(value);
  }
  return parsed;
}

function formatOutput(result) {
  if (typeof result === 'boolean') return result ? 'true' : 'false';
  if (Array.isArray(result)) return JSON.stringify(result);
  return String(result);
}

const input = require('fs').readFileSync(0, 'utf8').trim();
const parsed = parseInput(input);
const result = ${signature.functionName}(${argList});
process.stdout.write(formatOutput(result));`;
};

const buildCppWrapper = (code = '') => {
  const signature = parseCppSignature(code);
  if (!signature) return code;

  const parserByType = {
    'int': 'parseIntValue',
    'bool': 'parseBoolValue',
    'string': 'parseStringValue',
    'vector<int>': 'parseVectorIntValue',
    'vector<string>': 'parseVectorStringValue'
  };

  const formatterByType = {
    'int': 'formatValue',
    'bool': 'formatBoolValue',
    'string': 'formatValue',
    'vector<int>': 'formatVectorIntValue',
    'vector<string>': 'formatVectorStringValue'
  };

  const args = signature.params
    .map((param) => `${parserByType[param.type] || 'parseStringValue'}(parsed["${param.name}"])`)
    .join(', ');

  return `#include <bits/stdc++.h>
using namespace std;

${code}

vector<string> splitTopLevelValue(const string& value, char separator = ',') {
    vector<string> parts;
    string current;
    int bracketDepth = 0;
    bool inQuote = false;
    char quoteChar = '\\0';

    for (size_t i = 0; i < value.size(); ++i) {
        char ch = value[i];
        if ((ch == '"' || ch == '\\'') && (i == 0 || value[i - 1] != '\\\\')) {
            if (inQuote && ch == quoteChar) {
                inQuote = false;
                quoteChar = '\\0';
            } else if (!inQuote) {
                inQuote = true;
                quoteChar = ch;
            }
        }

        if (!inQuote) {
            if (ch == '[') bracketDepth++;
            if (ch == ']') bracketDepth = max(bracketDepth - 1, 0);
        }

        if (ch == separator && !inQuote && bracketDepth == 0) {
            if (!current.empty()) parts.push_back(current);
            current.clear();
            continue;
        }

        current += ch;
    }

    if (!current.empty()) parts.push_back(current);
    return parts;
}

string trimValue(string value) {
    auto notSpace = [](unsigned char ch) { return !isspace(ch); };
    value.erase(value.begin(), find_if(value.begin(), value.end(), notSpace));
    value.erase(find_if(value.rbegin(), value.rend(), notSpace).base(), value.end());
    return value;
}

unordered_map<string, string> parseInputValue(const string& input) {
    unordered_map<string, string> parsed;
    for (const auto& assignmentRaw : splitTopLevelValue(input)) {
        string assignment = trimValue(assignmentRaw);
        size_t eqIndex = assignment.find('=');
        if (eqIndex == string::npos) continue;
        string key = trimValue(assignment.substr(0, eqIndex));
        string value = trimValue(assignment.substr(eqIndex + 1));
        parsed[key] = value;
    }
    return parsed;
}

string parseStringValue(string raw) {
    raw = trimValue(raw);
    if (raw.size() >= 2 && ((raw.front() == '"' && raw.back() == '"') || (raw.front() == '\\'' && raw.back() == '\\''))) {
        return raw.substr(1, raw.size() - 2);
    }
    return raw;
}

int parseIntValue(const string& raw) {
    return stoi(trimValue(raw));
}

bool parseBoolValue(string raw) {
    raw = trimValue(raw);
    return raw == "true" || raw == "1";
}

vector<int> parseVectorIntValue(string raw) {
    raw = trimValue(raw);
    if (raw.size() >= 2 && raw.front() == '[' && raw.back() == ']') {
        raw = raw.substr(1, raw.size() - 2);
    }
    vector<int> result;
    if (trimValue(raw).empty()) return result;
    for (const auto& part : splitTopLevelValue(raw)) {
        result.push_back(stoi(trimValue(part)));
    }
    return result;
}

vector<string> parseVectorStringValue(string raw) {
    raw = trimValue(raw);
    if (raw.size() >= 2 && raw.front() == '[' && raw.back() == ']') {
        raw = raw.substr(1, raw.size() - 2);
    }
    vector<string> result;
    if (trimValue(raw).empty()) return result;
    for (const auto& part : splitTopLevelValue(raw)) {
        result.push_back(parseStringValue(part));
    }
    return result;
}

string formatValue(const string& value) { return value; }
string formatValue(int value) { return to_string(value); }
string formatBoolValue(bool value) { return value ? "true" : "false"; }

string formatVectorIntValue(const vector<int>& values) {
    string result = "[";
    for (size_t i = 0; i < values.size(); ++i) {
        if (i) result += ",";
        result += to_string(values[i]);
    }
    result += "]";
    return result;
}

string formatVectorStringValue(const vector<string>& values) {
    string result = "[";
    for (size_t i = 0; i < values.size(); ++i) {
        if (i) result += ",";
        result += "\\""+values[i]+"\\"";
    }
    result += "]";
    return result;
}

int main() {
    string input;
    getline(cin, input);
    auto parsed = parseInputValue(input);
    auto result = ${signature.functionName}(${args});
    cout << ${(formatterByType[signature.returnType] || 'formatValue')}(result);
    return 0;
}`;
};

const buildJavaWrapper = (code = '') => {
  const signature = parseJavaSignature(code);
  if (!signature) return code;

  const parserByType = {
    'int': 'parseIntValue',
    'boolean': 'parseBooleanValue',
    'String': 'parseStringValue',
    'int[]': 'parseIntArrayValue',
    'String[]': 'parseStringArrayValue'
  };

  const formatterByType = {
    'int': 'formatValue',
    'boolean': 'formatBooleanValue',
    'String': 'formatValue',
    'int[]': 'formatIntArrayValue',
    'String[]': 'formatStringArrayValue',
    'List<String>': 'formatStringListValue',
    'List<Integer>': 'formatIntegerListValue'
  };

  const args = signature.params
    .map((param) => `${parserByType[param.type] || 'parseStringValue'}(parsed.get("${param.name}"))`)
    .join(', ');

  return `import java.util.*;

public class Main {
${code
  .split('\n')
  .map((line) => `    ${line}`)
  .join('\n')}

    private static List<String> splitTopLevelValue(String value, char separator) {
        List<String> parts = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        int bracketDepth = 0;
        boolean inQuote = false;
        char quoteChar = '\\0';

        for (int i = 0; i < value.length(); i++) {
            char ch = value.charAt(i);
            if ((ch == '"' || ch == '\\'') && (i == 0 || value.charAt(i - 1) != '\\\\')) {
                if (inQuote && ch == quoteChar) {
                    inQuote = false;
                    quoteChar = '\\0';
                } else if (!inQuote) {
                    inQuote = true;
                    quoteChar = ch;
                }
            }

            if (!inQuote) {
                if (ch == '[') bracketDepth++;
                if (ch == ']') bracketDepth = Math.max(bracketDepth - 1, 0);
            }

            if (ch == separator && !inQuote && bracketDepth == 0) {
                parts.add(current.toString().trim());
                current.setLength(0);
                continue;
            }

            current.append(ch);
        }

        if (current.length() > 0) parts.add(current.toString().trim());
        return parts;
    }

    private static Map<String, String> parseInputValue(String input) {
        Map<String, String> parsed = new HashMap<>();
        for (String assignment : splitTopLevelValue(input, ',')) {
            int eqIndex = assignment.indexOf('=');
            if (eqIndex == -1) continue;
            String key = assignment.substring(0, eqIndex).trim();
            String value = assignment.substring(eqIndex + 1).trim();
            parsed.put(key, value);
        }
        return parsed;
    }

    private static String parseStringValue(String raw) {
        raw = raw.trim();
        if (raw.length() >= 2 && ((raw.startsWith("\\"") && raw.endsWith("\\"")) || (raw.startsWith("'") && raw.endsWith("'")))) {
            return raw.substring(1, raw.length() - 1);
        }
        return raw;
    }

    private static int parseIntValue(String raw) {
        return Integer.parseInt(raw.trim());
    }

    private static boolean parseBooleanValue(String raw) {
        raw = raw.trim();
        return raw.equals("true") || raw.equals("1");
    }

    private static int[] parseIntArrayValue(String raw) {
        raw = raw.trim();
        if (raw.startsWith("[") && raw.endsWith("]")) {
            raw = raw.substring(1, raw.length() - 1);
        }
        if (raw.trim().isEmpty()) return new int[0];
        List<String> parts = splitTopLevelValue(raw, ',');
        int[] result = new int[parts.size()];
        for (int i = 0; i < parts.size(); i++) {
            result[i] = Integer.parseInt(parts.get(i).trim());
        }
        return result;
    }

    private static String[] parseStringArrayValue(String raw) {
        raw = raw.trim();
        if (raw.startsWith("[") && raw.endsWith("]")) {
            raw = raw.substring(1, raw.length() - 1);
        }
        if (raw.trim().isEmpty()) return new String[0];
        List<String> parts = splitTopLevelValue(raw, ',');
        String[] result = new String[parts.size()];
        for (int i = 0; i < parts.size(); i++) {
            result[i] = parseStringValue(parts.get(i));
        }
        return result;
    }

    private static String formatValue(String value) { return value; }
    private static String formatValue(int value) { return String.valueOf(value); }
    private static String formatBooleanValue(boolean value) { return value ? "true" : "false"; }

    private static String formatIntArrayValue(int[] values) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < values.length; i++) {
            if (i > 0) sb.append(",");
            sb.append(values[i]);
        }
        sb.append("]");
        return sb.toString();
    }

    private static String formatStringArrayValue(String[] values) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < values.length; i++) {
            if (i > 0) sb.append(",");
            sb.append("\\"").append(values[i]).append("\\"");
        }
        sb.append("]");
        return sb.toString();
    }

    private static String formatStringListValue(List<String> values) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < values.size(); i++) {
            if (i > 0) sb.append(",");
            sb.append("\\"").append(values.get(i)).append("\\"");
        }
        sb.append("]");
        return sb.toString();
    }

    private static String formatIntegerListValue(List<Integer> values) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < values.size(); i++) {
            if (i > 0) sb.append(",");
            sb.append(values.get(i));
        }
        sb.append("]");
        return sb.toString();
    }

    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        String input = scanner.hasNextLine() ? scanner.nextLine() : "";
        Map<String, String> parsed = parseInputValue(input);
        Object result = ${signature.functionName}(${args});
        System.out.print(${formatterByType[signature.returnType] || 'String.valueOf'}(result));
    }
}`;
};

const prepareSourceForExecution = (code = '', language = '') => {
  if (!code || isFullProgram(code, language)) {
    return code;
  }

  const normalizedLanguage = normalizeLanguage(language);
  if (normalizedLanguage === 'javascript') {
    return buildJavascriptWrapper(code);
  }
  if (normalizedLanguage === 'java') {
    return buildJavaWrapper(code);
  }
  if (normalizedLanguage === 'cpp' || normalizedLanguage === 'c++') {
    return buildCppWrapper(code);
  }

  return code;
};


const submitBatch = async (submissions)=>{


const options = {
  method: 'POST',
  url: 'https://judge0-ce.p.rapidapi.com/submissions/batch',
  params: {
    base64_encoded: 'false'
  },
  headers: {
    'x-rapidapi-key': process.env.JUDGE0_KEY,
    'x-rapidapi-host': 'judge0-ce.p.rapidapi.com',
    'Content-Type': 'application/json'
  },
  data: {
    submissions
  }
};

async function fetchData() {
	try {
		const response = await axios.request(options);
		return response.data;
	} catch (error) {
		const errorMessage = error.response?.data || error.message;
		throw new Error(`Judge0 batch submission failed: ${JSON.stringify(errorMessage)}`);
	}
}

 return await fetchData();

}


const waiting = async(timer)=>{
  return new Promise((resolve) => {
    setTimeout(resolve, timer);
  });
}

// ["db54881d-bcf5-4c7b-a2e3-d33fe7e25de7","ecc52a9b-ea80-4a00-ad50-4ab6cc3bb2a1","1b35ec3b-5776-48ef-b646-d5522bdeb2cc"]

const submitToken = async(resultToken)=>{

const options = {
  method: 'GET',
  url: 'https://judge0-ce.p.rapidapi.com/submissions/batch',
  params: {
    tokens: resultToken.join(","),
    base64_encoded: 'false',
    fields: '*'
  },
  headers: {
    'x-rapidapi-key': process.env.JUDGE0_KEY,
    'x-rapidapi-host': 'judge0-ce.p.rapidapi.com'
  }
};

async function fetchData() {
	try {
		const response = await axios.request(options);
		return response.data;
	} catch (error) {
		const errorMessage = error.response?.data || error.message;
		throw new Error(`Judge0 result fetch failed: ${JSON.stringify(errorMessage)}`);
	}
}


 while(true){

 const result =  await fetchData();

  if (!result?.submissions) {
    throw new Error("Judge0 did not return any submissions");
  }

  const IsResultObtained =  result.submissions.every((r)=>r.status_id>2);

  if(IsResultObtained)
    return result.submissions;

  
  await waiting(1000);
}



}


module.exports = {getLanguageById,submitBatch,submitToken,prepareSourceForExecution};








// 
