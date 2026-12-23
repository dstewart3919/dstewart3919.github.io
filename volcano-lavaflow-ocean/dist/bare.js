window.PE_ENGINE_VERSION="v191";
/* The bare engine: what an app states before boot. Copy this file to start a new demo.
   fx / post: starting values of any engine setting (find names with GE.keys('word') in the console). ready(): called once the first frame is set up. */
window.PE_APP = {
  id: 'engine', title: 'Predator Engine', engine: window.PE_ENGINE_VERSION,
  fx: {}, post: {},
  ready() { }
};

