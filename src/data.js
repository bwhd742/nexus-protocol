export const QUESTIONS = [
  "What is the most memorable meal you've ever shared?",
  "If you had to describe the other person's 'vibe' in one word, what would it be?",
  "What is a shared goal you both have for this year?",
  "What is the most dangerous situation you've survived together?",
  "If you formed a secret society, what would be its motto?",
  "What song best describes your dynamic?",
  "Who is more likely to cause an international incident?",
  "What is the one thing you both agree on, no matter what?",
  "In a zombie apocalypse, what is each of your roles?",
  "What is the 'origin story' of your acquaintance?"
];

// Persistence Key
const STORAGE_KEY = 'nexus_protocol_data';

export const Storage = {
  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { nodes: [], links: [] };
      const data = JSON.parse(raw);
      return {
        nodes: Array.isArray(data.nodes) ? data.nodes : [],
        links: Array.isArray(data.links)
          ? data.links
          : Array.isArray(data.connections)
            ? data.connections
            : []
      };
    } catch (e) {
      console.error("Corruption in memory banks:", e);
      return { nodes: [], links: [] };
    }
  },

  save(nodes, links) {
    // Only save essential data: id for nodes, id pairs for links
    // Positions are recalculated dynamically to ensure graph layout stays fresh
    try {
      const cleanNodes = nodes.map(n => ({ id: n.id }));
      const cleanLinks = links.map(l => ({
        source: typeof l.source === 'object' ? l.source.id : l.source,
        target: typeof l.target === 'object' ? l.target.id : l.target
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ nodes: cleanNodes, links: cleanLinks }));
    } catch (e) {
      console.error("Failed to persist data:", e);
    }
  },

  clear() {
    localStorage.removeItem(STORAGE_KEY);
  }
};

// Normalized coordinates (0.0 to 1.0) for the Lion Face geometry
export const LION_LAYOUT = [
  // Central Axis (Nose/Forehead)
  { x: 0.5, y: 0.7 },  // 0: Chin/Nose Tip
  { x: 0.5, y: 0.55 }, // 1: Bridge of Nose
  { x: 0.5, y: 0.4 },  // 2: Forehead Center
  { x: 0.5, y: 0.2 },  // 3: Top Crest
  
  // Eyes / Cheeks (Mirrored)
  { x: 0.4, y: 0.5 },  // 4: Left Eye Inner
  { x: 0.6, y: 0.5 },  // 5: Right Eye Inner
  { x: 0.35, y: 0.45 }, // 6: Left Eye Outer
  { x: 0.65, y: 0.45 }, // 7: Right Eye Outer
  { x: 0.38, y: 0.65 }, // 8: Left Cheek
  { x: 0.62, y: 0.65 }, // 9: Right Cheek

  // Mane / Outer Face (Inner Ring)
  { x: 0.3, y: 0.35 }, // 10
  { x: 0.7, y: 0.35 }, // 11
  { x: 0.25, y: 0.6 }, // 12
  { x: 0.75, y: 0.6 }, // 13

  // Mane (Outer Ring - Spikes)
  { x: 0.5, y: 0.1 },  // 14: Top Spike
  { x: 0.35, y: 0.15 }, // 15
  { x: 0.65, y: 0.15 }, // 16
  { x: 0.2, y: 0.3 },   // 17
  { x: 0.8, y: 0.3 },   // 18
  { x: 0.15, y: 0.5 },  // 19: Side Spike mid
  { x: 0.85, y: 0.5 },  // 20
  { x: 0.25, y: 0.8 },  // 21: Jaw line
  { x: 0.75, y: 0.8 },  // 22
  { x: 0.5, y: 0.9 }    // 23: Bottom Chin
];
