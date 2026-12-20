// Session-local only. A workbook override takes precedence over the comparison controls.
(() => {
  const root = document.documentElement;
  const button = document.querySelector(".palette-switch");
  const choices = ["paper", "silver", "ink"];
  const names = ["커리어해커 베이지", "실버와 잉크 블루", "잉크와 라임"];
  if (root.dataset.palette === "custom") {
    if (button) button.hidden = true;
    return;
  }
  function select(index) {
    root.dataset.palette = choices[index];
    root.dataset.theme = index === 2 ? "dark" : "light";
    if (button) {
      button.title = names[index] + " · P 키로 " + names[(index+1)%3] + " 전환";
      button.setAttribute("aria-label",button.title);
      button.textContent = ["베이지","실버","잉크"][index];
    }
    window.dispatchEvent(new Event("palettechange"));
  }
  const cycle = () => select((choices.indexOf(root.dataset.palette)+1)%3);
  if (button) button.addEventListener("click",cycle);
  document.addEventListener("keydown",e=>{
    if (e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey ||
        e.target.closest("input,select,textarea,[contenteditable]") || document.querySelector("dialog[open]")) return;
    if (e.key.toLowerCase()==="p" || e.code==="KeyP") cycle();
  });
  const initial = choices.indexOf(root.dataset.palette);
  select(initial>=0 ? initial : root.dataset.theme==="dark" ? 2 : 0);
})();
