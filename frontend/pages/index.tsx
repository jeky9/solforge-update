import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import toast from "react-hot-toast";
import {
  Hammer, Upload, Play, Download, Copy, History, BookOpen, Zap,
  Loader2, CheckCircle2, AlertTriangle, Clock, Coins, ChevronDown, ChevronUp,
  FileCode, Shield, Bug, Gauge, GitBranch, FlaskConical, Plus, Trash2
} from "lucide-react";

const AGENTS = [
  { id: "property_tester", name: "Property Tester", icon: Shield, desc: "Invariants & property-based tests", color: "text-emerald-400" },
  { id: "fuzz_generator", name: "Fuzz Generator", icon: Zap, desc: "Bounded fuzz inputs", color: "text-yellow-400" },
  { id: "edge_case_hunter", name: "Edge Case Hunter", icon: Bug, desc: "Boundary & adversarial inputs", color: "text-red-400" },
  { id: "gas_profiler", name: "Gas Profiler", icon: Gauge, desc: "Gas optimization tests", color: "text-blue-400" },
  { id: "coverage_analyzer", name: "Coverage Analyzer", icon: GitBranch, desc: "Branch coverage tests", color: "text-purple-400" },
  { id: "reentrancy_detector", name: "Reentrancy Detector", icon: Shield, desc: "Reentrancy attack patterns", color: "text-pink-400" },
];

const EXAMPLE_CONTRACTS = [
  {
    name: "ERC-20 SimpleToken",
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract SimpleToken {
    string public name = "SimpleToken";
    string public symbol = "SIM";
    uint8 public decimals = 18;
    uint256 public totalSupply;
    
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;
    
    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    
    constructor(uint256 _initialSupply) {
        totalSupply = _initialSupply * 10 ** uint256(decimals);
        balanceOf[msg.sender] = totalSupply;
        emit Transfer(address(0), msg.sender, totalSupply);
    }
    
    function transfer(address to, uint256 value) public returns (bool) {
        require(balanceOf[msg.sender] >= value, "Insufficient balance");
        balanceOf[msg.sender] -= value;
        balanceOf[to] += value;
        emit Transfer(msg.sender, to, value);
        return true;
    }
    
    function approve(address spender, uint256 value) public returns (bool) {
        allowance[msg.sender][spender] = value;
        emit Approval(msg.sender, spender, value);
        return true;
    }
    
    function transferFrom(address from, address to, uint256 value) public returns (bool) {
        require(balanceOf[from] >= value, "Insufficient balance");
        require(allowance[from][msg.sender] >= value, "Allowance exceeded");
        balanceOf[from] -= value;
        balanceOf[to] += value;
        allowance[from][msg.sender] -= value;
        emit Transfer(from, to, value);
        return true;
    }
}`,
  },
  {
    name: "Vault (Deposit/Withdraw)",
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract Vault {
    IERC20 public immutable token;
    uint256 public totalShares;
    mapping(address => uint256) public shares;
    
    address public owner;
    bool public paused;
    
    event Deposit(address indexed user, uint256 amount, uint256 sharesMinted);
    event Withdraw(address indexed user, uint256 amount, uint256 sharesBurned);
    
    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }
    
    modifier whenNotPaused() {
        require(!paused, "Paused");
        _;
    }
    
    constructor(address _token) {
        token = IERC20(_token);
        owner = msg.sender;
    }
    
    function deposit(uint256 amount) external whenNotPaused {
        require(amount > 0, "Zero amount");
        uint256 share = totalShares == 0 ? amount : (amount * totalShares) / token.balanceOf(address(this));
        shares[msg.sender] += share;
        totalShares += share;
        token.transferFrom(msg.sender, address(this), amount);
        emit Deposit(msg.sender, amount, share);
    }
    
    function withdraw(uint256 shareAmount) external whenNotPaused {
        require(shares[msg.sender] >= shareAmount, "Insufficient shares");
        uint256 amount = (shareAmount * token.balanceOf(address(this))) / totalShares;
        shares[msg.sender] -= shareAmount;
        totalShares -= shareAmount;
        token.transfer(msg.sender, amount);
        emit Withdraw(msg.sender, amount, shareAmount);
    }
    
    function pause() external onlyOwner {
        paused = true;
    }
    
    function unpause() external onlyOwner {
        paused = false;
    }
}`,
  },
  {
    name: "Reentrancy Vulnerable",
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract VulnerableBank {
    mapping(address => uint256) public balances;
    
    function deposit() external payable {
        balances[msg.sender] += msg.value;
    }
    
    function withdraw() external {
        uint256 bal = balances[msg.sender];
        require(bal > 0, "No balance");
        
        // Vulnerable: external call before state update
        (bool success, ) = msg.sender.call{value: bal}("");
        require(success, "Transfer failed");
        
        balances[msg.sender] = 0;
    }
    
    function getBalance() external view returns (uint256) {
        return address(this).balance;
    }
}`,
  },
];

interface GenerateResult {
  request_id: string;
  metadata: any;
  agent_outputs: Record<string, string>;
  synthesis: string;
  token_usage: Array<{
    agent: string;
    model: string;
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  }>;
}

export default function Home() {
  const [source, setSource] = useState("");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [expandedAgent, setExpandedAgent] = useState<string | null>(null);
  const [showExamples, setShowExamples] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleGenerate = async () => {
    if (!source.trim() || source.trim().length < 20) {
      toast.error("Paste a Solidity contract (min 20 chars)");
      return;
    }

    setGenerating(true);
    setResult(null);

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source: source.trim() }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Generation failed");
      }

      const data = await res.json();
      setResult(data);
      toast.success(`Generated in ${data.metadata?.wall_clock_seconds || "?"}s`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      setSource(ev.target?.result as string);
      toast.success(`Loaded ${file.name}`);
    };
    reader.readAsText(file);
  };

  const handleCopySynthesis = () => {
    if (result?.synthesis) {
      navigator.clipboard.writeText(result.synthesis);
      toast.success("Test suite copied");
    }
  };

  const handleDownload = () => {
    if (!result?.synthesis) return;
    const blob = new Blob([result.synthesis], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `solforge_${result.request_id.slice(0, 8)}.t.sol`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Downloaded .t.sol");
  };

  const totalTokens = result?.token_usage?.reduce((sum, u) => sum + u.total_tokens, 0) || 0;

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-forge-500/20 backdrop-blur-xl bg-black/20 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-forge-500 to-orange-500 flex items-center justify-center">
              <Hammer className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold gradient-text">Solforge</h1>
              <p className="text-xs text-forge-400">Multi-agent Solidity Test Generator</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowHistory(!showHistory)} className="btn-ghost text-sm flex items-center gap-1">
              <History className="w-4 h-4" /> History
            </button>
            <div className="flex items-center gap-2 text-xs text-forge-500">
              <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              MiMo V2.5
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left: Input */}
          <div className="space-y-4">
            {/* Agent Lanes */}
            <div>
              <label className="block text-sm font-medium text-forge-300 mb-3">Agent Pipeline (6 agents)</label>
              <div className="grid grid-cols-3 gap-2">
                {AGENTS.map((a) => {
                  const Icon = a.icon;
                  return (
                    <div key={a.id} className="p-3 rounded-xl border border-forge-500/20 bg-forge-500/5">
                      <Icon className={`w-4 h-4 ${a.color} mb-1`} />
                      <div className="text-xs font-medium text-forge-200">{a.name}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Code Input */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-medium text-forge-300">Solidity Source</label>
                <div className="flex gap-2">
                  <button onClick={() => setShowExamples(!showExamples)} className="text-xs text-forge-500 hover:text-forge-300">
                    <BookOpen className="w-3 h-3 inline mr-1" />Examples
                  </button>
                  <button onClick={() => fileInputRef.current?.click()} className="text-xs text-forge-500 hover:text-forge-300">
                    <Upload className="w-3 h-3 inline mr-1" />Upload
                  </button>
                  <input ref={fileInputRef} type="file" accept=".sol" className="hidden" onChange={handleFileUpload} />
                </div>
              </div>

              {showExamples && (
                <div className="mb-3 flex flex-wrap gap-2">
                  {EXAMPLE_CONTRACTS.map((ex, i) => (
                    <button key={i} onClick={() => { setSource(ex.code); setShowExamples(false); }}
                      className="px-3 py-1.5 rounded-lg border border-forge-500/20 text-xs text-forge-300 hover:bg-forge-500/10 hover:border-forge-500/40 transition-all">
                      {ex.name}
                    </button>
                  ))}
                </div>
              )}

              <textarea className="input-field min-h-[300px] resize-none"
                placeholder="// SPDX-License-Identifier: MIT&#10;pragma solidity ^0.8.20;&#10;&#10;contract YourContract {&#10;  // Paste your Solidity code here&#10;}"
                value={source} onChange={(e) => setSource(e.target.value)} />
              <div className="flex items-center justify-between mt-1">
                <span className="text-xs text-forge-500">{source.length} chars</span>
                {source.length >= 20 && <CheckCircle2 className="w-3 h-3 text-emerald-400" />}
              </div>
            </div>

            {/* Generate Button */}
            <button onClick={handleGenerate} disabled={generating || source.trim().length < 20}
              className="btn-primary w-full flex items-center justify-center gap-3 text-lg py-4">
              {generating ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Running 6 agents in parallel...
                </>
              ) : (
                <>
                  <Play className="w-5 h-5" />
                  Generate Test Suite
                </>
              )}
            </button>
          </div>

          {/* Right: Output */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-forge-200">Output</h2>
              {result && (
                <div className="flex gap-2">
                  <button onClick={handleCopySynthesis} className="btn-ghost text-sm flex items-center gap-1">
                    <Copy className="w-4 h-4" /> Copy
                  </button>
                  <button onClick={handleDownload} className="btn-ghost text-sm flex items-center gap-1">
                    <Download className="w-4 h-4" /> .t.sol
                  </button>
                </div>
              )}
            </div>

            <div className="glass-card p-6 min-h-[500px] max-h-[700px] overflow-y-auto">
              {generating ? (
                <div className="flex flex-col items-center justify-center h-64 gap-4">
                  <div className="relative">
                    <div className="w-16 h-16 rounded-full border-2 border-forge-500/30 border-t-forge-500 animate-spin" />
                    <Hammer className="w-6 h-6 text-forge-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                  </div>
                  <p className="text-forge-400 text-sm">6 agents analyzing contract...</p>
                  <div className="flex flex-wrap gap-2 justify-center">
                    {AGENTS.map((a) => (
                      <span key={a.id} className="text-xs px-2 py-1 rounded-full bg-forge-500/10 text-forge-400 animate-pulse">
                        {a.name}
                      </span>
                    ))}
                  </div>
                </div>
              ) : result ? (
                <div className="space-y-4">
                  {/* Stats Bar */}
                  <div className="flex items-center gap-4 p-3 rounded-xl bg-forge-500/10 border border-forge-500/20">
                    <div className="flex items-center gap-1 text-xs text-forge-300">
                      <Clock className="w-3 h-3" />{result.metadata?.wall_clock_seconds || "?"}s
                    </div>
                    <div className="flex items-center gap-1 text-xs text-forge-300">
                      <Coins className="w-3 h-3" />{totalTokens.toLocaleString()} tokens
                    </div>
                    <div className="flex items-center gap-1 text-xs text-forge-300">
                      <FileCode className="w-3 h-3" />{result.metadata?.contract_names?.join(", ") || "Unknown"}
                    </div>
                  </div>

                  {/* Agent Outputs */}
                  <div className="space-y-2">
                    <h3 className="text-sm font-medium text-forge-300">Agent Outputs</h3>
                    {Object.entries(result.agent_outputs || {}).map(([agent, output]) => {
                      const agentInfo = AGENTS.find((a) => a.id === agent);
                      const Icon = agentInfo?.icon || FlaskConical;
                      return (
                        <div key={agent}
                          className={`border rounded-xl p-4 cursor-pointer transition-all ${expandedAgent === agent ? "border-forge-500/40 bg-forge-500/5" : "border-forge-500/20 hover:border-forge-500/30"}`}
                          onClick={() => setExpandedAgent(expandedAgent === agent ? null : agent)}>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Icon className={`w-4 h-4 ${agentInfo?.color || "text-forge-400"}`} />
                              <span className="text-sm font-medium text-forge-200">{agentInfo?.name || agent}</span>
                            </div>
                            {expandedAgent === agent ? <ChevronUp className="w-4 h-4 text-forge-500" /> : <ChevronDown className="w-4 h-4 text-forge-500" />}
                          </div>
                          {expandedAgent === agent && (
                            <div className="mt-3 code-block text-xs text-forge-200/80 max-h-[200px] overflow-y-auto">
                              <pre>{output}</pre>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Token Usage */}
                  {result.token_usage?.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-forge-300 mb-2">Token Usage</h3>
                      <div className="grid grid-cols-2 gap-2">
                        {result.token_usage.map((u, i) => (
                          <div key={i} className="p-2 rounded-lg bg-forge-500/5 border border-forge-500/10 text-xs">
                            <span className="text-forge-300">{u.agent}</span>
                            <span className="text-forge-500 ml-auto">{u.total_tokens.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Synthesis */}
                  {result.synthesis && (
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-sm font-medium text-forge-300">Generated Test Suite</h3>
                        <button onClick={handleCopySynthesis} className="text-xs text-forge-500 hover:text-forge-300">
                          <Copy className="w-3 h-3 inline mr-1" />Copy
                        </button>
                      </div>
                      <div className="code-block text-xs text-emerald-300/80 max-h-[300px] overflow-y-auto">
                        <pre>{result.synthesis}</pre>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-64 gap-4 text-forge-500">
                  <Hammer className="w-12 h-12 opacity-30" />
                  <p className="text-sm">Paste a Solidity contract and click Generate</p>
                  <p className="text-xs text-forge-600">6 agents will analyze in parallel</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <footer className="border-t border-forge-500/10 mt-16 py-6">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between text-xs text-forge-600">
          <span>Solforge v1.0.0</span>
          <span>Powered by Xiaomi MiMo V2.5</span>
        </div>
      </footer>
    </div>
  );
}
