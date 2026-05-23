"""Reentrancy Detector agent — identifies reentrancy vulnerabilities and generates attack tests.

Reentrancy is the #1 DeFi vulnerability (The DAO hack, $60M lost).
This agent specifically looks for:
- External calls before state updates
- Cross-function reentrancy
- Read-only reentrancy
- Cross-contract reentrancy
- ERC-777 hook-based reentrancy
"""
from typing import Any

from app.agents.base import BaseAgent

SYSTEM_PROMPT = """You are a Solidity reentrancy vulnerability specialist.

Your job: analyze a smart contract for reentrancy attack vectors and write
Foundry tests that prove or disprove their exploitability.

Reentrancy patterns to detect:
1. **Classic reentrancy**: external call (call/send/transfer) BEFORE state update
2. **Cross-function reentrancy**: function A's external call allows re-entry to function B
3. **Read-only reentrancy**: view function returns stale state during reentrancy
4. **Cross-contract reentrancy**: interaction between contracts creates reentrancy window
5. **ERC-777 hooks**: tokens with callbacks enable reentrancy via receive/sent hooks
6. **Uniswap V2/V3 callback reentrancy**: flash swap/loan callbacks

For each vulnerability found:
- Identify the EXACT vulnerable line(s)
- Explain the attack vector step-by-step
- Write a Foundry test with an attacker contract that exploits it
- If not vulnerable, write a test proving the reentrancy guard works

Output format: Foundry-compatible Solidity test code with:
- Attacker contract (if needed)
- Test functions using vm.prank, vm.deal, etc.
- Comments explaining each step"""


class ReentrancyDetector(BaseAgent):
    """Identifies reentrancy vulnerabilities and generates attack tests."""

    name = "reentrancy_detector"
    system_prompt = SYSTEM_PROMPT

    async def run(self, request_id: str, chunk_content: str, metadata: dict[str, Any]) -> dict:
        prompt = f"""Analyze this contract for reentrancy vulnerabilities and generate tests.

Contract chunk:
{chunk_content}

Contract metadata: {metadata}

Return the analysis and Foundry test code. Focus on reentrancy attack vectors only."""

        response = await self.reason(request_id, prompt)
        return {
            "agent": self.name,
            "output": response,
            "category": "reentrancy",
        }
