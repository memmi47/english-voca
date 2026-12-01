// A hint is keyed by the card ID so different senses can share a spelling.
export function cardExample(examples, id) {
  return Object.hasOwn(examples, id) && typeof examples[id]?.en === 'string' ? examples[id].en : '';
}

const forms = {
  be:['am','is','are','was','were','been'], break:['broke','broken'],
  come:['came'], fall:['fell','fallen'], get:['got','gotten'], give:['gave','given'],
  go:['went','gone'], run:['ran'], wake:['woke','woken'],
  someone:['me','you','him','her','us','them'],
  your:['my','his','her','its','our','their'],
};
const escapePattern = text => text.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const foldApostrophe = text => text.replace(/[‘’]/g,"'");

export function splitExample(sentence, form) {
  const words = foldApostrophe(form.toLowerCase()).split(/\s+/);
  if (words.at(-1) === '...') words.pop();
  const parts = words.map((word,i)=>{
    if (word === '...') return null;
    if (word === 'your' && words.length === 1) return word;
    const variants = [word, ...(forms[word] || [])];
    if ((i === 0 || i === words.length-1) && /^[a-z]+$/.test(word) && word !== 'be') {
      variants.push(word+'s',word+'ed',word+'ing');
      if (/([sxz]|sh|ch|o)$/.test(word)) variants.push(word+'es');
      if (word.endsWith('e')) variants.push(word+'d',word.slice(0,-1)+'ing');
      if (/[^aeiou]y$/.test(word)) variants.push(word.slice(0,-1)+'ies',word.slice(0,-1)+'ied');
      if (/[^aeiou][aeiou][bdgmnprt]$/.test(word)) variants.push(word+word.at(-1)+'ed',word+word.at(-1)+'ing');
    }
    return '(?:'+variants.map(escapePattern).join('|')+')';
  });
  const blocks = [];
  let target = [];
  for (const part of parts) {
    if (part) target.push(part);
    else {
      blocks.push('('+target.join('\\s+')+')', '(\\s+[a-z]+(?:[ -][a-z]+){0,5},?\\s+)');
      target = [];
    }
  }
  blocks.push('('+target.join('\\s+')+')');
  const match = new RegExp("(^|[^a-z0-9'-])"+blocks.join('')+"(?![a-z0-9'-])",'i').exec(foldApostrophe(sentence));
  if (!match) return [sentence];
  let start = match.index + match[1].length;
  const output = [sentence.slice(0,start)];
  for (const group of match.slice(2)) {
    output.push(sentence.slice(start,start+group.length));
    start += group.length;
  }
  return [...output,sentence.slice(start)];
}
