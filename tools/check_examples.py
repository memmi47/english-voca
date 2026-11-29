"""Check C-025 examples and reproduce its stratified editorial sample."""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import random
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'cards/data'
SOURCES = ('tatoeba', 'wiktionary', 'wordnet', 'xlsx', 'c022', 'new')
TOKEN = r"[A-Za-z]+(?:['-][A-Za-z]+)*|[0-9]+"
BAN = set('alcohol beer wine whisky whiskey vodka drunk gun guns rifle murder murdered kill killed '
          'blood bloody suicide terror whiskey knife knives horror cigarette cigarettes cocaine '
          'politics election president voter party slogan sexy sex dating'.split()) - {'party'}
BE = ('am', 'is', 'are', 'was', 'were', 'been', 'being', 'be')
SOMEONE = ('me', 'you', 'him', 'her', 'us', 'them', 'someone')
CONTEXT_THEMES = {'관계·평가·특성', '생각·감정·사건', '기초 보완·상태와 부사', '교과 주제 보완'}
CONTEXT_WORDS = set(
    'abandon adapt advocate analyze approximate articulate assume astonish compare compensate comprehend '
    'concentrate conclude conflict consequence '
    'consider convince deduce demonstrate depict detect determine devise differentiate disagree distinguish '
    'estimate evaluate eventually evidence examine exclude explain explore hesitate illustrate infer interpret '
    'investigate justify observe obvious occur peculiar perceive persist persuade '
    'predict presume prioritize process reason recognize reflect reliable resolve retain suggest summarize '
    'suspect suspicious transform verify'.split()
)
STORY_TARGETS = {'horror', 'terror'}

POSSESSIVE = ('my', 'your', 'his', 'her', 'its', 'our', 'their')


def load(name):
    return json.loads((DATA / name).read_text())


def normalize(text):
    return text.lower().replace('’', "'").replace('‘', "'")


def variants(word):
    out = {word, word + 's', word + 'ed', word + 'ing'}
    if word.endswith(('s', 'x', 'z', 'ch', 'sh', 'o')):
        out.add(word + 'es')
    if word.endswith('e'):
        out.update((word + 'd', word[:-1] + 'ing'))
    if re.search('[^aeiou]y$', word):
        out.update((word[:-1] + 'ies', word[:-1] + 'ied'))
    if re.search('[^aeiou][aeiou][bdgmnprt]$', word):
        out.update((word + word[-1] + 'ing', word + word[-1] + 'ed'))
    return out


def pattern(form, forms):
    def union(terms):
        return '(?:' + '|'.join(re.escape(term) for term in sorted(terms, key=lambda s: (-len(s),s))) + ')'

    parts = normalize(form).split()
    if '...' in parts:
        return pattern_with_gap(parts[:-1] if parts[-1] == '...' else parts)
    flex = {0,len(parts)-1}
    terms = []
    for i, word in enumerate(parts):
        if i == 0 and word == 'be':
            terms.append(union(BE))
        elif word == 'someone':
            terms.append(union(SOMEONE))
        elif word == 'your' and len(parts) > 1:
            terms.append(union(POSSESSIVE))
        elif i in flex and word.isalpha():
            terms.append(union(variants(word) | forms.get(word,set())))
        else:
            terms.append(re.escape(word))
    return re.compile(r'(?<![\w\'-])' + r'\s+'.join(terms) + r'(?![\w\'-])')


def pattern_with_gap(parts):
    terms = [r"[a-z]+(?:[ -][a-z]+){0,5},?" if word == '...' else re.escape(word) for word in parts]
    return re.compile(r'(?<![\w\'-])' + r'\s+'.join(terms) + r'(?![\w\'-])')


def irregular(forms):
    out=defaultdict(set)
    for row in forms:
        base, form = normalize(row['baseForm']), normalize(row['form'])
        if base.isalpha() and form.isalpha():
            out[base].add(form)
    # The storm list covers a subset of the ordinary changes seen in short examples.
    for line in ('be am is are was were been being', 'have has had having', 'do does did done doing',
                 'go goes went gone going', 'get gets got gotten getting', 'say says said saying',
                 'take took taken', 'come came', 'make made making', 'run ran running',
                 'give gave given', 'see saw seen', 'sit sat sitting', 'lie lay lain lying',
                 'fall fell fallen', 'stand stood', 'wake woke woken', 'hold held', 'bring brought',
                 'think thought', 'keep kept', 'leave left', 'find found', 'tell told', 'pay paid',
                 'feel felt', 'hear heard', 'write wrote written', 'wear wore worn', 'throw threw thrown',
                 'break broke broken', 'eat ate eaten', 'drink drank drunk', 'ride rode ridden',
                 'sleep slept', 'teach taught', 'buy bought', 'send sent', 'catch caught',
                 'lead led', 'grow grew grown', 'choose chose chosen', 'drive drove driven',
                 'fly flew flown', 'win won', 'lose lost', 'speak spoke spoken',
                 'draw drew drawn', 'bite bit bitten', 'swim swam swum swimming',
                 'child children', 'person people', 'tooth teeth', 'foot feet', 'mouse mice'):
        base, *changed = line.split()
        out[base].update(changed)
    return out


def lexicon(words, forms):
    easy=set("i you he she it we they me him her us them my your his its our their the a an and or but if "
             "of with for from to into before after over up down in out about on at off by not as than here "
             "there all some any only too very again yes no so then now how why where when what which who "
             "whose each every both neither either is am are was were be being been my okay ok one two three "
             "four five six seven eight nine ten first second third can could may might must shall should "
             "will would do does did done have has had isn't aren't wasn't weren't don't doesn't didn't "
             "won't can't couldn't wouldn't shouldn't it's that's what's i'm you're we're they're he's she's "
             "let's i'll you'll we'll they'll she'd i'd here's it's cannot".split())
    for row in words:
        if row['band'] != 'P1':
            continue
        for word in normalize(row['form']).split():
            if word.isalpha():
                easy.update(variants(word))
                easy.update(forms.get(word, ()))
            elif re.fullmatch(TOKEN,word):
                easy.add(word)
    return easy


def issues(sentence, matcher, easy, form=''):
    words = re.findall(TOKEN,normalize(sentence))
    if not re.fullmatch(r"[A-Z][a-zA-Z0-9 '\u2019,\-]*[.!?]",sentence):
        yield '한 문장·영문 형식'
    if not 4 <= len(words) <= 10:
        yield f'길이 {len(words)}단어'
    matches=list(matcher.finditer(normalize(sentence)))
    if len(matches) != 1:
        yield f'목표 표현 {len(matches)}회'
    else:
        start,end=matches[0].span()
        context=[m.group() for m in re.finditer(TOKEN,normalize(sentence)) if m.end()<=start or m.start()>=end]
        if context and sum(w in easy or w.isdecimal() for w in context) / len(context) < .75:
            yield '문맥의 P1·기능어 비율 75% 미만'
    banned = BAN.intersection(words)
    # These two catalogue targets are used in a story setting. They remain banned as incidental words.
    if form in STORY_TARGETS and re.search(r'\b(?:story|book)\b', normalize(sentence)):
        banned.discard(form)
    if banned:
        yield '금지어'


def is_required(card):
    return bool(card.get('phrase') or ' ' in card['form'])


def context_priorities():
    source = json.loads((ROOT / 'reference/weekly-tool/vocabulary.json').read_text())
    lemmas = {row['id']: row for row in source['lemmas']}
    senses = defaultdict(set)
    for card in source['cards']:
        gloss = ' '.join(card['single_meaning_ko'].split())
        if card['kind'] == '기본' and gloss:
            senses[card['lemma_link']].add(gloss)
    meaning_counts = {}
    multiple, demanding = set(), set()
    for card in load('catalogue.json')['words']:
        key, lemma_id = card['id'], card['lemmaId']
        count = len(senses[lemma_id])
        meaning_counts[key] = count
        if count >= 3:
            multiple.add(key)
        low_frequency_context = (card['band'] in ('P2', 'P3') and card['theme'] in CONTEXT_THEMES
                                 and not lemmas[lemma_id]['high_freq'])
        if low_frequency_context or card['form'] in CONTEXT_WORDS:
            demanding.add(key)
    return meaning_counts, multiple, demanding


def review_sample(words, examples, meaning_counts, priorities):
    rng = random.Random(25)
    groups = defaultdict(list)
    for key, value in examples.items():
        reasons = tuple(label for label, cards in priorities.items() if key in cards)
        primary = '일반' if not reasons else reasons[0]
        groups[(value['src'], primary)].append((key, reasons))
    for group in groups.values():
        rng.shuffle(group)
        group.sort(key=lambda item: -meaning_counts.get(item[0], 0))
    picks = []
    while len(picks) < min(200, len(examples)):
        for group in groups.values():
            if group and len(picks) < 200:
                picks.append(group.pop(0))
    lines = ['# C-025 예문 검토 표본 200개', '',
             '출처와 선정 이유별로 번갈아 뽑았다. 각 묶음에서는 원본에 뜻이 많은 표제어를 먼저 뽑았다. '
             '예문을 읽고 카드의 뜻이 떠오르는지 확인하는 표다.', '',
             '| 카드 ID | 단계 | 표제어 | 카드 뜻 | 영어 예문 | 출처 | 원본 뜻 수 | 선정 이유 | 검토 메모 |',
             '|---|---|---|---|---|---|---:|---|---|']

    def cell(value):
        return str(value).replace('|', '\\|').replace('\n', ' ')

    for key, reasons in picks:
        card, example = words[key], examples[key]
        fields = (key, card['band'], card['form'], card['ko'], example['en'], example['src'],
                  meaning_counts.get(key, 0), '·'.join(reasons) or '일반', ' ')
        lines.append('| ' + ' | '.join(map(cell, fields)) + ' |')
    return '\n'.join(lines) + '\n'


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--sample',action='store_true',help='write docs/reviews/c025-sample.md')
    args=parser.parse_args()
    words={w['id']:w for w in load('catalog.json')['words']}
    forms=irregular(load('forms.json')['forms'])
    easy=lexicon(list(words.values()),forms)
    examples=load('examples.json')
    meaning_counts, multiple, demanding = context_priorities()
    priorities = {'표현': {key for key, word in words.items() if is_required(word)},
                  '다의어': multiple, '어려운 문맥': demanding}
    errors=[]
    signatures={}
    counts=Counter()
    for key,value in examples.items():
        w=words.get(key)
        if not w or not isinstance(value,dict) or set(value)!={'en','src','ref'} or not all(isinstance(x,str) and x.strip() for x in value.values()):
            errors.append((key,'카드 ID·en/src/ref 형식'))
            continue
        sentence,source=value['en'],value['src']
        if source not in SOURCES:
            errors.append((key,'출처'))
        counts[w['band'],source]+=1
        errors.extend((key,error) for error in issues(sentence,pattern(w['form'],forms),easy,w['form']))
        signature=normalize(w['form']),normalize(sentence).rstrip('.?!')
        if signature in signatures:
            errors.append((key,f'같은 철자 예문 중복 {signatures[signature]}'))
        signatures[signature]=key
    coverage = []
    for label, keys in priorities.items():
        missing = keys.difference(examples)
        errors.extend((key, f'{label} 예문 없음') for key in sorted(missing))
        coverage.append(f'{label} {len(keys)-len(missing)}/{len(keys)}')
    for key,error in errors:
        print(f'{key}: {error}')
    counts_text=', '.join(f'{band}/{src}={n}' for (band,src),n in sorted(counts.items()))
    print(f'{len(examples)} examples; {", ".join(coverage)}; {len(errors)} failures')
    print(counts_text)
    if args.sample and not errors:
        (ROOT / 'docs/reviews/c025-sample.md').write_text(review_sample(words, examples, meaning_counts, priorities))
    return bool(errors)


if __name__=='__main__':
    sys.exit(main())
