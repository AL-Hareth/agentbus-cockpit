// An agent's home (0.7.1): whose setup its turns use. person is the
// person's own, the default; agent is a home of the agent's own. It is set
// when the agent is made and fixed after: a PUT that changes it gets 400.
//
// Every API name this uses is here, so a rename is one edit.
import { AgentHome, SavedAgent } from '../types';

export const AGENT_HOME_API = {
  // POST /api/v0/agents: the field. GET /api/v0/agents returns it.
  field: 'home',
} as const;

// Each home's name on screen.
export const HOME_WORD: Record<AgentHome, string> = { person: 'Mine', agent: "The agent's own" };

// A new agent's home.
export const DEFAULT_AGENT_HOME: AgentHome = 'person';

// The home a saved agent has. An agent from a service without the field,
// or with a value this build does not know, reads as the person's.
export function agentHome(a: SavedAgent | undefined): AgentHome {
  const h = (a as Record<string, unknown> | undefined)?.[AGENT_HOME_API.field];
  return h === 'agent' ? 'agent' : 'person';
}
