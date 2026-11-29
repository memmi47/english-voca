// The run already decides which cards come back. These tests only choose their presentation.
export function canSteal(queue, turn, said, sight) {
  const card = queue[turn];
  return said === 'wrong' && !sight && (card.form === 'check' || !!card.verifying) &&
    queue.some((later, index) => index > turn && later.id === card.id);
}

export function canChase(card, pending, prompt, sight) {
  return pending && !prompt && !sight && (card.form === 'check' || !!card.verifying) &&
    card.options?.length === 3;
}

// C-024 art rule 4 (only creatures the world already has): the blue bat (upside-stamp), the teal bat (well) and the
// paper-hat creature are left out (Claude review 2026-11-29). 'upside-stamp' is drawn from the world's own bat and stamp (main.js).
export const REPLIES = { village: ['fish', 'teapot', 'laundry'], review: ['accordion', 'snail'], bat: ['moon', 'upside-stamp'] };

function replyFamily(kind) {
  if (kind === 'bat') return REPLIES.bat;
  return ['review', 'monster'].includes(kind) ? REPLIES.review : REPLIES.village;
}

// A reply follows the completed runs already in the record. Nothing about the reply is saved.
export function chooseReply(kind, runs, previous) {
  const gallery = replyFamily(kind);
  const completed = runs.filter(run => run.reason === 'done' && run.cards > 0 && replyFamily(run.tag) === gallery).length;
  const index = Math.max(0, completed - 1) % gallery.length;
  return gallery[index] === previous ? gallery[(index + 1) % gallery.length] : gallery[index];
}
