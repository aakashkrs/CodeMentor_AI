import { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import Editor from '@monaco-editor/react';
import { NavLink, useParams } from 'react-router';
import { Check, Copy, Code2 } from 'lucide-react';
import { useSelector } from 'react-redux';
import axiosClient from "../utils/axiosClient"
import SubmissionHistory from "../components/SubmissionHistory"
import ChatAi from '../components/ChatAi';
import Editorial from '../components/Editorial';

const langMap = {
        cpp: 'C++',
        java: 'Java',
        javascript: 'JavaScript'
};

const languageMatches = (storedLanguage, selectedLanguage) => {
  const normalizedStored = String(storedLanguage || '').toLowerCase();
  return normalizedStored === selectedLanguage || normalizedStored === String(langMap[selectedLanguage] || '').toLowerCase();
};

const formatTopics = (topics) => {
  const values = Array.isArray(topics) ? topics : [topics].filter(Boolean);
  return values
    .map((value) => {
      const normalized = String(value || '');
      if (normalized === 'linkedList') return 'Linked List';
      if (normalized === 'dp') return 'Dynamic Programming';
      if (normalized === 'hashTable') return 'Hash Table';
      return normalized ? normalized.charAt(0).toUpperCase() + normalized.slice(1) : '';
    })
    .filter(Boolean);
};


const ProblemPage = () => {
  const { user } = useSelector((state) => state.auth);
  const [problem, setProblem] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState('javascript');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [problemError, setProblemError] = useState('');
  const [runResult, setRunResult] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);
  const [activeLeftTab, setActiveLeftTab] = useState('description');
  const [activeRightTab, setActiveRightTab] = useState('code');
  const [copiedSolution, setCopiedSolution] = useState('');
  const editorRef = useRef(null);
  let {problemId}  = useParams();
  const leftTabs = [
    { key: 'description', label: 'Description' },
    { key: 'editorial', label: 'Editorial' },
    { key: 'solutions', label: 'Solutions' },
    { key: 'submissions', label: 'Submissions' },
    { key: 'chatAI', label: 'ChatAI' }
  ];
  const rightTabs = [
    { key: 'code', label: 'Code' },
    { key: 'testcase', label: 'Testcase' },
    { key: 'result', label: 'Result' }
  ];

  

  const { handleSubmit } = useForm();

 useEffect(() => {
    const fetchProblem = async () => {
      setLoading(true);
      try {
        
        const response = await axiosClient.get(`/problem/problemById/${problemId}`);
        const startCodeList = Array.isArray(response.data.startCode) ? response.data.startCode : [];
        const selectedSnippet =
          startCodeList.find((sc) => languageMatches(sc.language, selectedLanguage)) ||
          startCodeList[0];

        setProblem(response.data);
        setCode(selectedSnippet?.initialCode || '');
        setProblemError('');
        setLoading(false);
        
      } catch (error) {
        console.error('Error fetching problem:', error);
        setProblemError(typeof error.response?.data === 'string' ? error.response.data : 'Failed to load problem');
        setLoading(false);
      }
    };

    fetchProblem();
  }, [problemId]);

  // Update code when language changes
  useEffect(() => {
    if (problem) {
      const startCodeList = Array.isArray(problem.startCode) ? problem.startCode : [];
      const selectedSnippet =
        startCodeList.find((sc) => languageMatches(sc.language, selectedLanguage)) ||
        startCodeList[0];
      setCode(selectedSnippet?.initialCode || '');
    }
  }, [selectedLanguage, problem]);

  const handleEditorChange = (value) => {
    setCode(value || '');
  };

  const handleEditorDidMount = (editor) => {
    editorRef.current = editor;
  };

  const handleLanguageChange = (language) => {
    setSelectedLanguage(language);
  };

  const handleRun = async () => {
    setLoading(true);
    setRunResult(null);
    
    try {
      const response = await axiosClient.post(`/submission/run/${problemId}`, {
        code,
        language: selectedLanguage
      });

      setRunResult(response.data);
      setLoading(false);
      setActiveRightTab('testcase');
      
    } catch (error) {
      console.error('Error running code:', error);
      setRunResult({
        success: false,
        error: error.response?.data?.error || error.response?.data || error.message || 'Internal server error',
        testCases: []
      });
      setLoading(false);
      setActiveRightTab('testcase');
    }
  };

  const handleSubmitCode = async () => {
    setLoading(true);
    setSubmitResult(null);
    
    try {
        const response = await axiosClient.post(`/submission/submit/${problemId}`, {
        code:code,
        language: selectedLanguage
      });

       setSubmitResult(response.data);
       setLoading(false);
       setActiveRightTab('result');
      
    } catch (error) {
      console.error('Error submitting code:', error);
      setSubmitResult({
        accepted: false,
        error: error.response?.data?.error || error.response?.data || error.message || 'Internal server error',
        passedTestCases: 0,
        totalTestCases: 0
      });
      setLoading(false);
      setActiveRightTab('result');
    }
  };

  const getLanguageForMonaco = (lang) => {
    switch (lang) {
      case 'javascript': return 'javascript';
      case 'java': return 'java';
      case 'cpp': return 'cpp';
      default: return 'javascript';
    }
  };

  const getDifficultyColor = (difficulty) => {
    switch (difficulty) {
      case 'easy': return 'text-green-500';
      case 'medium': return 'text-yellow-500';
      case 'hard': return 'text-red-500';
      default: return 'text-gray-500';
    }
  };

  const getSolutionAccent = (language) => {
    switch (String(language || '').toLowerCase()) {
      case 'cpp':
      case 'c++':
        return 'from-sky-500/20 to-cyan-400/5 border-sky-500/20';
      case 'java':
        return 'from-orange-500/20 to-amber-400/5 border-orange-500/20';
      case 'javascript':
        return 'from-yellow-400/20 to-lime-300/5 border-yellow-400/20';
      default:
        return 'from-slate-500/20 to-slate-300/5 border-slate-500/20';
    }
  };

  const getSolutionLabel = (language) => {
    return langMap[String(language || '').toLowerCase()] || language || 'Code';
  };

  const formatSolutionCode = (codeSnippet) => {
    const normalized = String(codeSnippet || '').replace(/\r\n/g, '\n').trim();

    if (!normalized) {
      return '';
    }

    const existingLines = normalized.split('\n');
    if (existingLines.length > 2) {
      return existingLines.map((line) => line.trimEnd()).join('\n');
    }

    let formatted = '';
    let indentLevel = 0;
    let parenDepth = 0;
    let inString = false;
    let quoteChar = '';
    let escaping = false;

    const appendIndent = () => {
      formatted += '  '.repeat(Math.max(indentLevel, 0));
    };

    for (let index = 0; index < normalized.length; index += 1) {
      const char = normalized[index];

      if (inString) {
        formatted += char;

        if (escaping) {
          escaping = false;
        } else if (char === '\\') {
          escaping = true;
        } else if (char === quoteChar) {
          inString = false;
          quoteChar = '';
        }

        continue;
      }

      if (char === '"' || char === "'" || char === '`') {
        inString = true;
        quoteChar = char;
        formatted += char;
        continue;
      }

      if (char === '(') {
        parenDepth += 1;
        formatted += char;
        continue;
      }

      if (char === ')') {
        parenDepth = Math.max(parenDepth - 1, 0);
        formatted += char;
        continue;
      }

      if (char === '{') {
        formatted = formatted.trimEnd() + ' {\n';
        indentLevel += 1;
        appendIndent();
        continue;
      }

      if (char === '}') {
        formatted = formatted.trimEnd();
        indentLevel = Math.max(indentLevel - 1, 0);
        formatted += `\n${'  '.repeat(indentLevel)}}`;

        const nextChar = normalized[index + 1];
        if (nextChar && nextChar !== ';' && nextChar !== ')' && nextChar !== ',') {
          formatted += '\n';
          appendIndent();
        }
        continue;
      }

      if (char === ';' && parenDepth === 0) {
        formatted += ';\n';
        appendIndent();
        continue;
      }

      formatted += char;
    }

    return formatted
      .replace(/\n{3,}/g, '\n\n')
      .split('\n')
      .map((line) => line.trimEnd())
      .join('\n')
      .trim();
  };

  const copySolution = async (language, codeSnippet) => {
    try {
      await navigator.clipboard.writeText(formatSolutionCode(codeSnippet));
      setCopiedSolution(String(language || ''));
      setTimeout(() => setCopiedSolution(''), 1800);
    } catch (error) {
      console.error('Failed to copy solution:', error);
    }
  };

  if (loading && !problem) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  if (problemError && !problem) {
    return (
      <div className="flex justify-center items-center min-h-screen p-6">
        <div className="alert alert-error max-w-xl">
          <span>{problemError}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-base-100">
      <header className="sticky top-0 z-20 border-b border-base-300 bg-base-100/95 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <NavLink to="/" className="text-xl font-bold tracking-tight text-base-content sm:text-2xl">
                CodeMentor AI
              </NavLink>
            </div>
          </div>
          <div className="rounded-2xl border border-base-300 bg-base-200/70 px-4 py-2 text-sm font-semibold">
            {user?.firstName || 'User'}
          </div>
        </div>

        <div className="border-t border-base-300/70 px-4 py-3 sm:px-6">
          <div className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            <div className="flex min-w-max gap-2">
              {leftTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveLeftTab(tab.key)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition ${
                    activeLeftTab === tab.key
                      ? 'bg-base-content text-base-100 shadow-lg'
                      : 'bg-base-200 text-base-content/70 hover:bg-base-300 hover:text-base-content'
                  }`}
                >
                {tab.label}
              </button>
            ))}
            </div>
          </div>

          <div className="-mx-4 mt-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            <div className="flex min-w-max gap-2">
              {rightTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveRightTab(tab.key)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-medium transition ${
                    activeRightTab === tab.key
                      ? 'border-base-content bg-base-content text-base-100'
                      : 'border-base-300 bg-base-100 text-base-content/65 hover:border-base-content/20 hover:text-base-content'
                }`}
              >
                {tab.label}
              </button>
            ))}
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-col lg:min-h-[calc(100vh-125px)] lg:flex-row">
      {/* Left Panel */}
      <div className="flex flex-col border-b border-base-300 lg:w-1/2 lg:border-b-0 lg:border-r">
        {/* Left Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {problem && (
            <>
              {activeLeftTab === 'description' && (
                <div>
                  <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                    <h1 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">{problem.title}</h1>
                    <div className={`badge badge-outline px-3 py-3 ${getDifficultyColor(problem.difficulty)}`}>
                      {problem.difficulty.charAt(0).toUpperCase() + problem.difficulty.slice(1)}
                    </div>
                  </div>

                  {formatTopics(problem.tags).length ? (
                    <div className="mb-6 flex flex-wrap gap-2">
                      {formatTopics(problem.tags).map((topic) => (
                        <div key={topic} className="badge badge-outline px-3 py-3 text-base-content/70">
                          {topic}
                        </div>
                      ))}
                    </div>
                  ) : null}

                  <div className="max-w-3xl">
                    <div className="whitespace-pre-wrap break-words text-sm leading-7 text-base-content/90 sm:text-[15px] sm:leading-8">
                      {problem.description}
                    </div>
                  </div>

                  <div className="mt-8">
                    <h3 className="text-lg font-semibold mb-4">Examples:</h3>
                    <div className="space-y-4">
                      {(problem.visibleTestCases || []).map((example, index) => (
                        <div key={index} className="rounded-2xl border border-base-300 bg-base-200/55 p-4 sm:p-5">
                          <h4 className="font-semibold mb-2">Example {index + 1}:</h4>
                          <div className="space-y-2 break-words text-xs font-mono sm:text-sm">
                            <div><strong>Input:</strong> <span className="whitespace-pre-wrap">{example.input}</span></div>
                            <div><strong>Output:</strong> <span className="whitespace-pre-wrap">{example.output}</span></div>
                            {example.explanation && <div><strong>Explanation:</strong> <span className="whitespace-pre-wrap">{example.explanation}</span></div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeLeftTab === 'editorial' && (
                <div className="max-w-none">
                  <h2 className="text-xl font-bold mb-4">Editorial</h2>
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    <Editorial secureUrl={problem.secureUrl} thumbnailUrl={problem.thumbnailUrl} duration={problem.duration}/>
                  </div>
                </div>
              )}

              {activeLeftTab === 'solutions' && (
                <div>
                  <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h2 className="text-2xl font-bold tracking-tight">Solutions</h2>
                      <p className="mt-1 text-sm text-base-content/60">
                        Production-style reference implementations for this problem.
                      </p>
                    </div>
                    <div className="hidden rounded-2xl border border-base-300 bg-base-200/70 px-4 py-3 text-right md:block">
                      <div className="text-xs uppercase tracking-[0.2em] text-base-content/50">Available</div>
                      <div className="mt-1 text-2xl font-semibold">
                        {problem.referenceSolution?.length || 0}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-5">
                    {problem.referenceSolution?.length ? problem.referenceSolution.map((solution, index) => (
                      (() => {
                        const formattedSolution = formatSolutionCode(solution?.completeCode);
                        const lineCount = formattedSolution ? formattedSolution.split('\n').length : 0;

                        return (
                          <div
                            key={index}
                            className={`overflow-hidden rounded-2xl border bg-gradient-to-br ${getSolutionAccent(solution?.language)} shadow-[0_18px_50px_rgba(0,0,0,0.18)] backdrop-blur`}
                          >
                            <div className="border-b border-white/5 bg-base-200/70 px-4 py-4 sm:px-5">
                              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-base-100/80 ring-1 ring-white/10">
                                    <Code2 size={18} className="text-base-content/75" />
                                  </div>
                                  <div>
                                    <h3 className="text-lg font-semibold tracking-tight">{getSolutionLabel(solution?.language)}</h3>
                                    <p className="text-sm text-base-content/60">{problem?.title}</p>
                                  </div>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-full border border-white/10 bg-base-100/70 px-3 py-1 text-xs font-medium uppercase tracking-[0.16em] text-base-content/65">
                                    {getSolutionLabel(solution?.language)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => copySolution(solution?.language, solution?.completeCode)}
                                    className="btn btn-sm border-white/10 bg-base-100/70 hover:bg-base-100"
                                  >
                                    {copiedSolution === String(solution?.language) ? <Check size={16} /> : <Copy size={16} />}
                                    {copiedSolution === String(solution?.language) ? 'Copied' : 'Copy'}
                                  </button>
                                </div>
                              </div>
                            </div>
                            <div className="bg-[#0f1720]/85 p-4 sm:p-5">
                              <div className="mb-3 flex flex-col gap-1 text-xs uppercase tracking-[0.18em] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
                                <span>Reference Implementation</span>
                                <span>{lineCount} {lineCount === 1 ? 'line' : 'lines'}</span>
                              </div>
                              <pre className="overflow-x-auto rounded-2xl border border-white/5 bg-[#0b1118] p-4 text-xs leading-6 text-slate-100 shadow-inner whitespace-pre-wrap break-words sm:p-5 sm:text-sm sm:leading-7">
                                <code>{formattedSolution}</code>
                              </pre>
                            </div>
                          </div>
                        );
                      })()
                    )) : (
                      <div className="rounded-2xl border border-dashed border-base-300 bg-base-200/40 p-8 text-center">
                        <h3 className="text-lg font-semibold">Solutions are locked for now</h3>
                        <p className="mt-2 text-sm text-base-content/60">
                          They will appear here once reference solutions are added for this problem.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeLeftTab === 'submissions' && (
                <div>
                  <h2 className="text-xl font-bold mb-4">My Submissions</h2>
                  <div className="text-gray-500">
                    <SubmissionHistory problemId={problemId} />
                  </div>
                </div>
              )}

              {activeLeftTab === 'chatAI' && (
                <div className="max-w-none">
                  <h2 className="text-xl font-bold mb-4">CHAT with AI</h2>
                  <div className="whitespace-pre-wrap text-sm leading-relaxed">
                    <ChatAi problem={problem}></ChatAi>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Right Panel */}
      <div className="flex min-h-[50vh] flex-col lg:w-1/2 lg:min-h-0">
        {/* Right Content */}
        <div className="flex flex-1 flex-col lg:min-h-0">
          {activeRightTab === 'code' && (
            <div className="flex flex-1 flex-col lg:min-h-0">
              {/* Language Selector */}
              <div className="border-b border-base-300 bg-base-200/30 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-base-content/45">
                    Language
                  </span>
                  <div className="-mx-1 overflow-x-auto px-1">
                    <div className="flex min-w-max items-center gap-2">
                  {['javascript', 'java', 'cpp'].map((lang) => (
                    <button
                      key={lang}
                      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                        selectedLanguage === lang
                          ? 'bg-base-content text-base-100'
                          : 'text-base-content/70 hover:bg-base-200 hover:text-base-content'
                      }`}
                      onClick={() => handleLanguageChange(lang)}
                    >
                      {lang === 'cpp' ? 'C++' : lang === 'javascript' ? 'JavaScript' : 'Java'}
                    </button>
                  ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Monaco Editor */}
              <div className="h-[55vh] min-h-[320px] lg:h-auto lg:flex-1">
                <Editor
                  height="100%"
                  language={getLanguageForMonaco(selectedLanguage)}
                  value={code}
                  onChange={handleEditorChange}
                  onMount={handleEditorDidMount}
                  theme="vs-dark"
                  options={{
                    fontSize: 14,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    automaticLayout: true,
                    tabSize: 2,
                    insertSpaces: true,
                    wordWrap: 'on',
                    lineNumbers: 'on',
                    glyphMargin: false,
                    folding: true,
                    lineDecorationsWidth: 10,
                    lineNumbersMinChars: 3,
                    renderLineHighlight: 'line',
                    selectOnLineNumbers: true,
                    roundedSelection: false,
                    readOnly: false,
                    cursorStyle: 'line',
                    mouseWheelZoom: true,
                  }}
                />
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col gap-3 border-t border-base-300 bg-base-200/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-2">
                  <button 
                    className="rounded-full px-4 py-2 text-sm font-medium text-base-content/70 hover:bg-base-200 hover:text-base-content"
                    onClick={() => setActiveRightTab('testcase')}
                  >
                    Console
                  </button>
                </div>
                <div className="flex w-full gap-2 sm:w-auto">
                  <button
                    className={`flex-1 rounded-full border border-base-300 px-5 py-2 text-sm font-medium text-base-content hover:border-base-content/25 hover:bg-base-200 sm:flex-none ${loading ? 'loading' : ''}`}
                    onClick={handleRun}
                    disabled={loading}
                  >
                    Run
                  </button>
                  <button
                    className={`flex-1 rounded-full bg-emerald-500 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-400 sm:flex-none ${loading ? 'loading' : ''}`}
                    onClick={handleSubmitCode}
                    disabled={loading}
                  >
                    Submit
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeRightTab === 'testcase' && (
            <div className="flex-1 p-4 overflow-y-auto">
              <h3 className="font-semibold mb-4">Test Results</h3>
              {runResult ? (
                <div className={`alert ${runResult.success ? 'alert-success' : 'alert-error'} mb-4`}>
                  <div>
                    {runResult.success ? (
                      <div>
                        <h4 className="font-bold">✅ All test cases passed!</h4>
                        <p className="text-sm mt-2">Runtime: {runResult.runtime+" sec"}</p>
                        <p className="text-sm">Memory: {runResult.memory+" KB"}</p>
                        
                        {runResult.error ? (
                          <div className="mt-2 rounded bg-base-100/70 p-3 text-sm whitespace-pre-wrap break-words">
                            {runResult.error}
                          </div>
                        ) : null}
                        <div className="mt-4 space-y-2">
                          {(runResult.testCases || []).map((tc, i) => (
                            <div key={i} className="bg-base-100 p-3 rounded text-xs">
                              <div className="font-mono">
                                <div><strong>Input:</strong> {tc.stdin}</div>
                                <div><strong>Expected:</strong> {tc.expected_output}</div>
                                <div><strong>Output:</strong> {tc.stdout}</div>
                                <div className={'text-green-600'}>
                                  {'✓ Passed'}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <h4 className="font-bold">❌ Error</h4>
                        <div className="mt-4 space-y-2">
                          {runResult.testCases.map((tc, i) => (
                            <div key={i} className="bg-base-100 p-3 rounded text-xs">
                              <div className="font-mono">
                                <div><strong>Input:</strong> {tc.stdin}</div>
                                <div><strong>Expected:</strong> {tc.expected_output}</div>
                                <div><strong>Output:</strong> {tc.stdout}</div>
                                <div className={tc.status_id==3 ? 'text-green-600' : 'text-red-600'}>
                                  {tc.status_id==3 ? '✓ Passed' : '✗ Failed'}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-gray-500">
                  Click "Run" to test your code with the example test cases.
                </div>
              )}
            </div>
          )}

          {activeRightTab === 'result' && (
            <div className="flex-1 p-4 overflow-y-auto">
              <h3 className="font-semibold mb-4">Submission Result</h3>
              {submitResult ? (
                <div className={`alert ${submitResult.accepted ? 'alert-success' : 'alert-error'}`}>
                  <div>
                    {submitResult.accepted ? (
                      <div>
                        <h4 className="font-bold text-lg">🎉 Accepted</h4>
                        <div className="mt-4 space-y-2">
                          <p>Test Cases Passed: {submitResult.passedTestCases}/{submitResult.totalTestCases}</p>
                          <p>Runtime: {submitResult.runtime + " sec"}</p>
                          <p>Memory: {submitResult.memory + "KB"} </p>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <h4 className="font-bold text-lg">❌ {submitResult.error}</h4>
                        <div className="mt-4 space-y-2">
                          <p>Test Cases Passed: {submitResult.passedTestCases}/{submitResult.totalTestCases}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-gray-500">
                  Click "Submit" to submit your solution for evaluation.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
};

export default ProblemPage;
