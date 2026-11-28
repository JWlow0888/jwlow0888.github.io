(function () {
  const btn = document.getElementById("hitBtn");
  const comboEl = document.getElementById("combo");
  const judgeEl = document.getElementById("judgeText");

  if (!btn || !comboEl || !judgeEl) return;

  const judgments = ["300!", "300!", "MAX 300!", "GEKI!"];
  let combo = 0;
  let num = 1;

  btn.addEventListener("click", function () {
    combo += 1;
    num = (num % 4) + 1;
    btn.textContent = String(num);
    comboEl.textContent = combo + "x";
    judgeEl.textContent = judgments[combo % judgments.length];
    btn.classList.remove("hit");
    void btn.offsetWidth;
    btn.classList.add("hit");
  });
})();
