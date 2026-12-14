(() => {
  const b = document.getElementById('c'), p = document.getElementById('p');
  const done = () => { b.textContent = 'تم النسخ ✓ الصقه في v0'; b.classList.add('ok'); setTimeout(() => { b.textContent = 'انسخ البرومبت'; b.classList.remove('ok') }, 2500) };
  b.addEventListener('click', () => {
    const t = p.innerText;
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, fallback); else fallback();
    function fallback() { const r = document.createRange(); r.selectNodeContents(p); const s = getSelection(); s.removeAllRanges(); s.addRange(r); try { document.execCommand('copy'); done() } catch (e) { b.textContent = 'حدّد النص وانسخه يدوياً' } }
  });
})();
