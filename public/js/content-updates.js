(() => {
  'use strict';
  const KEY = 'straw-bridge-state-v1';
  function settings() {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
  }
  function currentUnit() { return String(settings().measurementUnit || '個').trim().replace(/\s+/g, '').slice(0, 12) || '個'; }
  function currentSpan() { return Math.max(1, Math.min(200, Number(settings().bridgeSpanCm) || 30)); }
  function isEnglish() { return settings().language === 'en'; }
  function setText(element, value) {
    if (element && element.textContent !== value) element.textContent = value;
  }
  function updateCountLabels() {
    const unitLabel = currentUnit();
    const span = currentSpan();
    const english = isEnglish();
    const mission = document.querySelector('#missionSpanText');
    const rule = document.querySelector('#ruleSpanTitle');
    const venue = document.querySelector('#venueSpanText');
    const measureInstruction = document.querySelector('#measureInstruction');
    setText(mission, english ? `Using only straws and tape, build a freestanding bridge across a ${span} cm span.` : `ストローとテープだけで、${span}cmの間を自立して架ける橋を製作します。`);
    setText(rule, english ? `Span ${span} cm unaided` : `${span}cmを自立して架ける`);
    setText(venue, english ? `Level supports or desks that can be set ${span} cm apart` : `${span}cmの間隔を作れる同じ高さの台・机`);
    setText(measureInstruction, english ? `Add weights to the center and report how much the bridge held in ${unitLabel}.` : `中央の容器におもりを順に入れ、橋が耐えられた量を「${unitLabel}」で報告してください。`);
    document.querySelectorAll('.measure-card header span').forEach(label => {
      if (label.textContent !== 'COUNT') label.textContent = 'COUNT';
    });
    document.querySelectorAll('.score-entry span').forEach(unit => {
      if (unit.textContent !== unitLabel) unit.textContent = unitLabel;
    });
    document.querySelectorAll('#podium strong').forEach(score => {
      const corrected = score.textContent.replace(/\s+\S+\s*$/, () => ` ${unitLabel}`);
      if (score.textContent !== corrected) score.textContent = corrected;
    });
  }
  new MutationObserver(updateCountLabels).observe(document.querySelector('#deck'), { childList: true, subtree: true });
  window.addEventListener('strawbridge:settings-changed', updateCountLabels);
  document.querySelector('#langBtn')?.addEventListener('click', () => setTimeout(updateCountLabels));
  updateCountLabels();
})();
