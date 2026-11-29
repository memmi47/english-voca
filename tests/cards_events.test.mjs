import test from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, newState, Run } from '../cards/js/deck.js';
import { ensureMap, settleRun } from '../cards/js/map.js';
import { answerEvent, studyEvent, studyEvents } from '../cards/js/events.js';

const today = '2026-11-29';
const ordinary = { chase:false, meaning:true, ordinary:true };
const right = (combo=8, stars=3) => ({ ok:true, combo, stars });
const wrong = { ok:false, combo:0, said:'wrong' };

test('C024 events: the fifth answer starts fever; three eligible answers or one wrong end it, at most twice', () => {
  const events = studyEvents('tile','A1',today);
  answerEvent(events,null,4,right(4));
  assert.equal(events.feverLeft,0);
  answerEvent(events,null,5,right(5));
  assert.equal(events.feverLeft,3);
  assert.equal(events.bonus.feverStars,0);
  assert.equal(studyEvent(events,5,{meaning:false}),null);
  answerEvent(events,null,6,{ok:false,said:'dontknow'});
  assert.equal(events.feverLeft,3);
  assert.equal(studyEvent(events,6,{...ordinary,chase:true}),'chase');
  assert.equal(studyEvent(events,6,{meaning:true,ordinary:false}),'fever');
  answerEvent(events,'chase',7,right());
  assert.equal(answerEvent(events,'fever',8,right()),'hit');
  answerEvent(events,'fever',9,right());
  assert.equal(events.feverLeft,0);
  assert.equal(events.bonus.feverStars,9);
  answerEvent(events,null,14,right(5));
  answerEvent(events,'fever',15,wrong);
  assert.equal(events.feverLeft,0);
  answerEvent(events,null,20,right(5));
  assert.equal(events.feverStarts,2);
  assert.equal(events.feverLeft,0);
});

test('C024 events: chests wait 6–12 cards after the preceding event and never exceed two per run', () => {
  for (let day=1;day<=31;day++) {
    const events = studyEvents('review','review',`2026-12-${day}`);
    const first = events.stageAt;
    assert.ok(first>=6 && first<=12);
    for (let n=0;n<first;n++) assert.equal(studyEvent(events,n,ordinary),null);
    assert.equal(studyEvent(events,first,{...ordinary,chase:true}),'chase');
    answerEvent(events,'chase',first+1,right());
    assert.ok(events.stageAt-first-1>=6 && events.stageAt-first-1<=12);
    assert.equal(studyEvent(events,events.stageAt,{meaning:true,ordinary:false}),null);
    const chest = (ok) => {
      events.nextStage = 'chest'; // Isolate the existing chest rewards from the new scene draw.
      assert.equal(studyEvent(events,events.stageAt,ordinary),'chest');
      return answerEvent(events,'chest',events.stageAt+1,ok?right():wrong);
    };
    assert.equal(chest(false),null);
    const between = studyEvent(events,events.stageAt,ordinary);
    assert.ok(['mole','roof'].includes(between));
    assert.equal(answerEvent(events,between,events.stageAt+1,right()),null);
    const effect = chest(true);
    assert.ok(['star','shield','flame'].includes(effect));
    assert.equal(events.bonus.chestStars,effect==='star'?3:0);
    assert.deepEqual(events.bonus.items,effect==='star'?[]:[effect]);
    assert.equal(studyEvent(events,100,ordinary),null);
  }
  for (const mode of ['bat','castle','finale','practice','lightning','storm']) {
    assert.equal(studyEvents(mode,mode,today),null);
  }
});

test('C024 events: separate chest rolls preserve card IDs, option order and deck RNG state', () => {
  const words = Array.from({length:18},(_,i)=>({id:String(i),form:'word'+i,ko:'뜻'+i}));
  function play(events) {
    const rng = mulberry32(37), state = newState('dev');
    for (const word of words) state.words[word.id]={st:'review',step:2,due:today,lapses:0};
    const run = new Run({state,words,today,rng,now:()=>0,scope:{noNew:true,duePerRun:18}});
    const seen=[];
    for (let card; (card=run.show());run.advance()) {
      seen.push([card.id,card.options.map(o=>o.id)]);
      const event = studyEvent(events,run.stats.cards,ordinary);
      const res = run.pick(card.options.findIndex(o=>o.id===card.id));
      answerEvent(events,event,run.stats.cards,res);
    }
    return [seen,state.log,run.stats,rng()];
  }
  const events=studyEvents('monster','monster',today);
  assert.deepEqual(play(events),play(null));
  assert.ok(events.feverStarts && events.stageCounts.chest);
});

test('C024 events: settleRun adds only earned event rewards with the regular fever multiplier', () => {
  for (const kind of ['tile','monster','review','bat']) {
    const a = newState('dev'), b = newState('dev');
    const run = { items:{shield:1}, met:['w'] };
    const rec = Object.freeze({ stars:12, fresh:2, reviews:1, reason:'done', testOk:2, testMiss:1, endedAt:today });
    const reward = { feverStars:6,chestStars:3,items:['shield','flame','flame'] };
    const base = settleRun(a,{kind},run,rec,today,()=>.25);
    const result = settleRun(b,{kind},run,rec,today,()=>.25,reward);
    if (kind === 'bat') { assert.deepEqual(result,base); assert.deepEqual(b,a); continue; }
    const extra=6*base.mult+3;
    assert.equal(result.stars,base.stars+extra);
    assert.deepEqual(result.eventItems,reward.items);
    const state=ensureMap(b);
    state.stars-=extra;
    state.items.shield--;
    state.items.flame-=2;
    assert.deepEqual(b,a);
    assert.deepEqual({...result,stars:base.stars,eventStars:undefined,eventItems:undefined},
      {...base,eventStars:undefined,eventItems:undefined});
  }
});

test('C024 stages: shared slot starts after 6–12 cards, enforces each limit and cannot repeat a scene', () => {
  const seen = new Set();
  for (const kind of ['tile','monster','review']) {
    for (let day=1;day<=31;day++) {
      const events = studyEvents(kind,kind,`2026-12-${day}`);
      const sequence = [];
      let lastAnswer = 0;
      for (let slot=0;slot<3;slot++) {
        const first = events.stageAt;
        assert.ok(first-lastAnswer>=6 && first-lastAnswer<=12);
        for (let n=lastAnswer;n<first;n++) assert.equal(studyEvent(events,n,ordinary),null);
        assert.equal(studyEvent(events,first,{...ordinary,ordinary:false}),null);
        assert.equal(studyEvent(events,first,{...ordinary,chase:true}),'chase');
        events.feverLeft=1;
        assert.equal(studyEvent(events,first,ordinary),'fever');
        assert.equal(studyEvent(events,first,{...ordinary,chase:true}),'chase');
        events.feverLeft=0;
        const stage = studyEvent(events,first+1,ordinary);
        seen.add(stage);
        assert.equal(studyEvent(events,first+1,ordinary),stage);
        assert.notEqual(sequence.at(-1),stage);
        sequence.push(stage);
        lastAnswer=first+2;
        const bonus=structuredClone(events.bonus);
        const effect=answerEvent(events,stage,lastAnswer,slot===1?wrong:right());
        if (stage!=='chest') {
          assert.equal(effect,null);
          assert.deepEqual(events.bonus,bonus);
        }
      }
      assert.ok(events.stageCounts.chest<=2 && events.stageCounts.mole<=1 && events.stageCounts.roof<=1);
      assert.equal(sequence.length,3);
      assert.equal(studyEvent(events,events.stageAt+1,ordinary),null);
    }
  }
  assert.deepEqual([...seen].sort(),['chest','mole','roof']);
});

test('C024 stages: actual mole and roof draws leave the deck cards, options, scoring and RNG untouched', () => {
  const words = Array.from({length:36},(_,i)=>({id:'w'+i,form:'word'+i,ko:'뜻'+i}));
  function play(events) {
    const rng = mulberry32(37), state = newState('dev');
    for (const word of words) state.words[word.id]={st:'review',step:2,due:today,lapses:0};
    const run = new Run({state,words,today,rng,now:()=>0,scope:{noNew:true,duePerRun:36}});
    const seen=[];
    for (let card; (card=run.show());run.advance()) {
      seen.push([card.id,card.options.map(o=>o.id)]);
      const event=studyEvent(events,run.stats.cards,ordinary);
      const res=run.pick(card.options.findIndex(o=>o.id===card.id));
      answerEvent(events,event,run.stats.cards,res);
    }
    return [seen,state.words,state.log,run.stats,rng()];
  }
  const events=studyEvents('review','review',today);
  events.feverStarts=2;
  events.random=()=>.54;
  assert.deepEqual(play(events),play(null));
  assert.equal(events.stageCounts.mole,1);
  assert.equal(events.stageCounts.roof,1);
});
