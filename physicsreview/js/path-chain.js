// Mastery path: the order of the two concept chains. Each concept builds on the one before it,
// and a concept stays locked until the one before it (or the section checkpoint) is passed.
// Content for each id lives in path-thermo.js, path-es-a.js, path-es-b.js, path-circuits.js, path-mag.js.
// Ids are stored in localStorage: never rename one, only add.
window.PR_PATH = {
  tracks: [
    {
      id: 'thermo', name: 'Thermodynamics', short: 'Thermo', unit: 4,
      blurb: 'From jiggling molecules to heat engines: temperature, pressure, the gas law, heat, the first law, and why no engine is perfect.',
      sections: [
        {
          id: 'th', name: 'Thermodynamics',
          ids: ['th-temp', 'th-pressure', 'th-ideal-gas', 'th-equilibrium', 'th-specific-heat', 'th-conduction',
            'th-internal-energy', 'th-work', 'th-first-law', 'th-processes', 'th-cycles', 'th-second-law'],
        },
      ],
    },
    {
      id: 'em', name: 'Electricity and magnetism', short: 'E&M', unit: 1,
      blurb: 'One long chain: charge, then fields and potential, then circuits built on potential difference, then magnetism built on moving charge.',
      sections: [
        {
          id: 'es', name: 'Electric force, field and potential',
          ids: ['es-charge', 'es-conductors', 'es-charging', 'es-coulomb', 'es-superposition', 'es-field', 'es-field-lines',
            'es-conductors-eq', 'es-uniform-field', 'es-potential-energy', 'es-potential', 'es-equipotentials', 'es-capacitors', 'es-battery'],
        },
        {
          id: 'ci', name: 'Circuits',
          ids: ['ci-current', 'ci-resistance', 'ci-ohm', 'ci-power', 'ci-series', 'ci-parallel', 'ci-junction', 'ci-loop',
            'ci-real-battery', 'ci-meters', 'ci-cap-combos', 'ci-rc'],
        },
        {
          id: 'mg', name: 'Magnetism and induction',
          ids: ['mg-magnets', 'mg-moving-charge-field', 'mg-force-charge', 'mg-circles', 'mg-force-wire', 'mg-flux',
            'mg-faraday', 'mg-lenz', 'mg-motional'],
        },
      ],
    },
  ],
};
window.PR_PATH_CONCEPTS = window.PR_PATH_CONCEPTS || {};
