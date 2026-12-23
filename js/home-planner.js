/* Home: the bespoke build. Starts the focused bakery planner; all of its logic lives in planner.js. */
(function () {
  'use strict';
  var EK = window.EK; if (!EK || !EK.planner) return;
  [].forEach.call(document.querySelectorAll('[data-pl-plan="home"]'), function (root) { EK.planner.mount(root, 'home'); });
})();
