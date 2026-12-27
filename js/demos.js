// Interactive engineering mini-labs: RBAC Gate, NLP Intent Router, Cosine Similarity RecSys
import {
  RBAC_ROLES,
  RBAC_PERMISSIONS,
  NLP_INTENTS,
  RECSYS_ITEMS,
  RECSYS_TAGS
} from "./data.js";

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "in", "on", "at", "of",
  "for", "to", "and", "or", "with", "what", "tell", "me", "about", "his",
  "he", "him", "can", "i", "do", "does", "any", "how", "have", "has", "my",
  "your", "please", "show"
]);

export function evaluateRbac(roleName) {
  const role = RBAC_ROLES.includes(roleName) ? roleName : "Student";
  const rows = RBAC_PERMISSIONS.map((perm) => ({
    action: perm.action,
    scope: perm.scope,
    allowed: Boolean(perm.access[role])
  }));
  const allowedCount = rows.filter((r) => r.allowed).length;
  const deniedCount = rows.length - allowedCount;

  return {
    role,
    rows,
    allowedCount,
    deniedCount,
    breaches: 0,
    recordsManaged: 300
  };
}

export function tokenizeQuery(raw) {
  const cleaned = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s+]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));
  return Array.from(new Set(cleaned));
}

export function runNlpQuery(rawQuery) {
  const query = String(rawQuery || "").trim();
  if (!query) {
    return {
      query: "",
      tokens: [],
      matchedTokens: [],
      intent: "AWAITING_INPUT",
      confidence: 0,
      benchmarkAccuracy: 90,
      response: "Type a question or click a sample FAQ chip to inspect token matching and intent classification."
    };
  }

  const tokens = tokenizeQuery(query);
  let bestIntent = null;
  let bestScore = 0;
  let bestMatches = [];

  for (const intent of NLP_INTENTS) {
    const matched = [];
    let score = 0;
    for (const token of tokens) {
      for (const kw of intent.keywords) {
        if (token === kw) {
          score += 2.2;
          if (!matched.includes(token)) matched.push(token);
        } else if (token.length >= 3 && (token.includes(kw) || kw.includes(token))) {
          score += 1.05;
          if (!matched.includes(token)) matched.push(token);
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIntent = intent;
      bestMatches = matched;
    }
  }

  if (!bestIntent || bestScore === 0) {
    return {
      query,
      tokens,
      matchedTokens: [],
      intent: "FALLBACK_GENERAL",
      confidence: 0.48,
      benchmarkAccuracy: 90,
      response:
        "No exact FAQ intent matched those tokens. Try asking about stack, projects, Medro Hi-Tech, education, awards, or contact!"
    };
  }

  const scaledConfidence = Math.min(
    0.98,
    Math.max(0.76, Number((bestIntent.confidence - 0.06 + Math.min(bestScore, 5) * 0.02).toFixed(2)))
  );

  return {
    query,
    tokens,
    matchedTokens: bestMatches,
    intent: bestIntent.intent,
    confidence: scaledConfidence,
    benchmarkAccuracy: 90,
    response: bestIntent.response
  };
}

export function computeCosineRecommendations(selectedTags = []) {
  const activeTags = selectedTags.filter((tag) => RECSYS_TAGS.includes(tag));
  const queryVec = RECSYS_TAGS.map((tag) => (activeTags.includes(tag) ? 1 : 0));
  const queryMag = Math.sqrt(queryVec.reduce((sum, v) => sum + v * v, 0));

  const ranked = RECSYS_ITEMS.map((item) => {
    const itemVec = RECSYS_TAGS.map((tag) => (item.tags.includes(tag) ? 1 : 0));
    const itemMag = Math.sqrt(itemVec.reduce((sum, v) => sum + v * v, 0));

    let dot = 0;
    const shared = [];
    for (let i = 0; i < RECSYS_TAGS.length; i++) {
      if (queryVec[i] && itemVec[i]) {
        dot += 1;
        shared.push(RECSYS_TAGS[i]);
      }
    }

    const score = queryMag === 0 || itemMag === 0 ? 0.5 : dot / (queryMag * itemMag);
    return {
      ...item,
      score: Number(score.toFixed(2)),
      shared
    };
  });

  ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.title.localeCompare(b.title);
  });

  return {
    activeTags,
    ranked
  };
}
