// report-page.js: opens the browser's print dialog when the donor presses Download as PDF on the hosted report page (DECISIONS 355). It is a file of its own, not part of the page, so the page can forbid every inline script.
document.addEventListener("click", function (e) {
  var t = e.target && e.target.closest ? e.target.closest("[data-print]") : null;
  if (t) window.print();
});
