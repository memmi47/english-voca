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

const village = ['fish', 'teapot', 'laundry'];
const review = ['paper-hat', 'accordion', 'snail'];
const bat = ['upside-stamp', 'moon', 'well'];

function replyFamily(kind) {
  if (kind === 'bat') return bat;
  return ['review', 'monster'].includes(kind) ? review : village;
}

// A reply follows the completed runs already in the record. Nothing about the reply is saved.
export function chooseReply(kind, runs, previous) {
  const gallery = replyFamily(kind);
  const completed = runs.filter(run => run.reason === 'done' && run.cards > 0 && replyFamily(run.tag) === gallery).length;
  const index = Math.max(0, completed - 1) % gallery.length;
  return gallery[index] === previous ? gallery[(index + 1) % gallery.length] : gallery[index];
}
