import { generatePrefixedId } from "../../../utils/idGenerator.js";

const drafts = new Map();
const DRAFT_TTL = 15 * 60 * 1000;

export function createDraft(data) {
  let actionId;

  do {
    actionId = generatePrefixedId("ACT");
  } while (drafts.has(actionId));

  const draft = {
    ...structuredClone(data),
    actionId,
    status: "pending",
    expiresAt: new Date(Date.now() + DRAFT_TTL).toISOString(),
  };

  drafts.set(actionId, draft);

  return structuredClone(draft);
}

export function getDraft(actionId) {
  const draft = drafts.get(actionId);

  if (!draft) {
    return null;
  }

  if (
    draft.status !== "processing" &&
    Date.now() >= Date.parse(draft.expiresAt)
  ) {
    drafts.delete(actionId);
    return null;
  }

  return structuredClone(draft);
}

export function updateDraftStatus(actionId, expectedStatus, newStatus) {
  const transitions = {
    pending: ["processing", "rejected"],
    processing: ["approved", "failed"],
  };

  const draft = getDraft(actionId);

  if (
    !draft ||
    draft.status !== expectedStatus ||
    !transitions[expectedStatus]?.includes(newStatus)
  ) {
    return null;
  }

  draft.status = newStatus;

  if (["approved", "rejected", "failed"].includes(newStatus)) {
    draft.expiresAt = new Date(Date.now() + DRAFT_TTL).toISOString();
  }

  drafts.set(actionId, draft);

  return structuredClone(draft);
}

export function cleanupExpiredDrafts() {
  const now = Date.now();

  for (const [actionId, draft] of drafts) {
    if (draft.status !== "processing" && now >= Date.parse(draft.expiresAt)) {
      drafts.delete(actionId);
    }
  }
}

setInterval(cleanupExpiredDrafts, 60000).unref();
