// Presentation only. The round and its durable score still belong to map.js.
export const FLASH_MS = 120;
export const FLASH_GAP_MS = 350;
export const FINAL_MS = 10_000;

export function relayAnswer(relay, correct) {
  if (!correct) return { ...relay, streak: 0, pulse: '' };
  const streak = relay.streak + 1;
  const delivered = streak % 5 === 0;
  return {
    streak,
    stop: delivered ? 3 : relay.stop % 3 + 1,
    deliveries: relay.deliveries + Number(delivered),
    pulse: delivered ? 'delivery' : 'answer',
  };
}

export function mountRelay(root, starts, ends, best, rng, motionOff) {
  const find = (id) => root.querySelector('#' + id);
  const clock = find('lt-clock'), bar = find('ltbar'), stage = find('lt-stage');
  const last = find('lt-last'), rail = find('lt-rail'), status = find('lt-status');
  const score = find('ltscore'), surpassed = find('lt-surpassed'), deliveries = find('lt-deliveries');
  let relay = { streak: 0, stop: 0, deliveries: 0 };
  // Leave room for a 100ms tick and the common pulse gate before the upper bounds.
  const skyWait = (final) => final ? 4000 + 1500 * rng() : 8000 + 3500 * rng();
  let skyAt = starts + skyWait(false), final = false, seconds = null;
  let lastFlash = -Infinity, flashTimer = null, flashLayer = null;
  function clearPulse() {
    clearTimeout(flashTimer);
    if (flashLayer) delete flashLayer.dataset.pulse;
    flashLayer = null;
  }
  function pulse(layer, kind) {
    const now = performance.now();
    if (motionOff() || now - lastFlash < FLASH_GAP_MS) return false;
    clearPulse();
    lastFlash = now;
    flashLayer = layer;
    layer.dataset.pulse = kind;
    flashTimer = setTimeout(clearPulse, FLASH_MS);
    return true;
  }
  function tick(now) {
    const remaining = Math.max(0, ends - now);
    const nextSeconds = Math.ceil(remaining / 1000);
    if (seconds !== nextSeconds) {
      seconds = nextSeconds;
      clock.textContent = `00:${String(seconds).padStart(2, '0')}`;
    }
    bar.style.width = `${remaining / (ends - starts) * 100}%`;
    if (!final && ends - starts > FINAL_MS && remaining <= FINAL_MS) {
      final = true;
      root.classList.add('lt-final');
      last.hidden = false;
      skyAt = ends - FINAL_MS + skyWait(true);
    }
    if (motionOff()) {
      clearPulse();
      if (now >= skyAt) skyAt = now + skyWait(final);
    } else if (remaining > 0 && now >= skyAt && pulse(stage, 'sky')) {
      skyAt = now + skyWait(final);
    }
  }
  return {
    tick,
    answer(correct, points, now) {
      tick(now);
      const previousStop = relay.stop;
      relay = relayAnswer(relay, correct);
      rail.toggleAttribute('data-new-letter', previousStop === 3 && (relay.stop === 1 || relay.pulse === 'delivery'));
      score.textContent = points;
      if (points > best) surpassed.hidden = false;
      rail.dataset.stop = relay.stop;
      deliveries.textContent = relay.deliveries;
      status.textContent = !correct ? '다시 보낼 편지' : relay.pulse === 'delivery' ? '번개 배달 완료!' : '';
      if (relay.pulse) pulse(rail, relay.pulse);
    },
    stop: clearPulse,
  };
}
