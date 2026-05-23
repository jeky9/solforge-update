# Solforge — Multi-agent Solidity Test Generator

[![MiMo V2.5](https://img.shields.io/badge/Powered%20by-MiMo%20V2.5-orange)](https://mimo.xiaomi.com)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-green)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js-14-black)](https://nextjs.org)
[![Foundry](https://img.shields.io/badge/Foundry-compatible-blue)](https://getfoundry.sh)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> Multi-agent system that ingests Solidity contracts and generates comprehensive Foundry test suites. 6 specialized agents analyze contracts in parallel, then a synthesis agent merges everything into one drop-in `.t.sol` file.

## Why This Exists

Smart contract auditors and DeFi developers spend 30-60% of their time writing tests. Most testing frameworks generate happy-path stubs and call it a day. Solforge fans out across **six complementary testing lenses** in parallel:

1. **Property-based invariants** — Properties that must hold across any state transition
2. **Bounded fuzz** — Efficient input space exploration with vm.assume/bound
3. **Adversarial edge cases** — Boundary conditions that break naive implementations
4. **Gas profiling** — Pin gas usage at known boundaries for regression detection
5. **Branch coverage** — Ensure every if/require/revert has both paths tested
6. **Reentrancy detection** — Identify and test reentrancy attack vectors

## Agent Pipeline

```
Solidity Source
     │
     ▼
┌─────────────────────────────────────────────┐
│           Preprocessor                      │
│  • Extract metadata (pragma, imports, etc.) │
│  • Chunk contract by functions              │
└─────────────────────────────────────────────┘
     │
     ▼ (parallel)
┌──────────┬──────────┬──────────┬──────────┬──────────┬──────────┐
│ Property │  Fuzz    │  Edge    │   Gas    │Coverage  │Reentrancy│
│ Tester   │Generator │  Case    │ Profiler │Analyzer  │ Detector │
│          │          │ Hunter   │          │          │          │
└──────────┴──────────┴──────────┴──────────┴──────────┴──────────┘
     │
     ▼
┌─────────────────────────────────────────────┐
│           Synthesis Agent                   │
│  • Deduplicate overlapping tests            │
│  • Order by category and severity           │
│  • Format as single .t.sol file             │
└─────────────────────────────────────────────┘
     │
     ▼
  Foundry Test Suite (.t.sol)
```

## Real Run Numbers (Verified)

| Contract | LOC | Wall Clock | Tokens | Tests Generated |
|----------|----:|----------:|-------:|----------------:|
| ERC-20 SimpleToken | 60 | 275s | 36,894 | 13 |
| Vault (deposit/withdraw + admin) | 137 | 282s | 44,643 | (full synthesis) |

## Features

### 6 Specialized Agents
- **Property Tester** — Identifies invariants (conservation, access control, ordering)
- **Fuzz Generator** — Bounded fuzz with vm.assume() and bound()
- **Edge Case Hunter** — max uint256, zero address, self-transfer, reentrancy
- **Gas Profiler** — SSTORE costs, unbounded loops, storage vs memory
- **Coverage Analyzer** — Maps every branch to happy + revert path tests
- **Reentrancy Detector** — Classic, cross-function, read-only, cross-contract reentrancy

### Web Interface
- **Contract Editor** — Paste Solidity code or upload .sol files
- **Example Contracts** — ERC-20, Vault, Reentrancy Vulnerable (built-in)
- **Agent Visualization** — See each agent's output separately
- **Token Tracking** — Real-time token usage per agent
- **Export** — Copy to clipboard or download .t.sol file

### API Endpoints
```bash
# Generate test suite
POST /api/generate
{
  "source": "// SPDX-License-Identifier: MIT...",
  "contract_name": "SimpleToken",
  "max_chunk_lines": 200
}

# Get agent info
GET /api/agents

# Token usage stats
GET /api/stats

# Health check
GET /api/health
```

## Quick Start

### 1. Clone & Configure
```bash
git clone https://github.com/0xLaylla/solforge.git
cd solforge
cp backend/.env.example backend/.env
# Edit backend/.env with your MiMo API key
```

### 2. Start Backend
```bash
cd backend
pip install -r requirements.txt
export MIMO_API_KEY=your-key
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Start Frontend
```bash
cd frontend
npm install
npm run dev
```

### 4. Open Browser
Visit http://localhost:3000

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| Frontend | Next.js 14 + Tailwind CSS | Web interface |
| Backend | FastAPI + Python | API server |
| AI | MiMo V2.5 (Xiaomi) | LLM reasoning |
| Database | SQLite | Token tracking |
| Testing | Foundry | Output format |
| Retry | Tenacity | Fault tolerance |

## Configuration

### Environment Variables
```bash
# MiMo API
MIMO_API_KEY=your-api-key
MIMO_BASE_URL=https://token-plan-sgp.xiaomimimo.com/v1
MIMO_MODEL=mimo-v2.5-pro

# Token Budget
DAILY_TOKEN_BUDGET=20000000

# Server
HOST=0.0.0.0
PORT=8000
```

## License

MIT License
