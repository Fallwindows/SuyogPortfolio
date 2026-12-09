// DECA Hospitality Review: reuses the Physics Review engine (pr.js, learn.js, net.js, duel.js).
// Must load before /physicsreview/js/pr.js.
window.PR_SITE = {
  path: '/deca',
  store: 'deca-', // localStorage keys: deca-seen, deca-stats, deca-name ...
  net: 'suyogbhandari-decahosp/v1', // separate lobbies from Physics and CS
  units: {
    1: { course: 'Start here', n: 1, name: 'The Event', rank: 1 },
    2: { course: 'Hospitality + Tourism Exam', n: 2, name: 'Information & Communication', rank: 2 },
    3: { course: 'Hospitality + Tourism Exam', n: 3, name: 'Operations, Law & Risk', rank: 3 },
    4: { course: 'Hospitality + Tourism Exam', n: 4, name: 'Guests & Selling', rank: 4 },
    5: { course: 'Hospitality + Tourism Exam', n: 5, name: 'People & Careers', rank: 5 },
    6: { course: 'Hospitality + Tourism Exam', n: 6, name: 'Money & Economics', rank: 6 },
    7: { course: 'Hospitality + Tourism Exam', n: 7, name: 'Marketing & Product', rank: 7 },
  },
};

// Which unit and lesson each exam instructional area belongs to.
window.DECA_AREAS = {
  'Information Management': { unit: 2, lesson: 'd-info' },
  'Communications': { unit: 2, lesson: 'd-comm' },
  'Knowledge Management': { unit: 2, lesson: 'd-comm' },
  'Operations': { unit: 3, lesson: 'd-ops' },
  'Business Law': { unit: 3, lesson: 'd-law' },
  'Risk Management': { unit: 3, lesson: 'd-law' },
  'Quality Management': { unit: 3, lesson: 'd-law' },
  'Customer Relations': { unit: 4, lesson: 'd-guest' },
  'Selling': { unit: 4, lesson: 'd-sell' },
  'Emotional Intelligence': { unit: 5, lesson: 'd-ei' },
  'Professional Development': { unit: 5, lesson: 'd-pd' },
  'Human Resources Management': { unit: 5, lesson: 'd-law' },
  'Strategic Management': { unit: 5, lesson: 'd-law' },
  'Financial Analysis': { unit: 6, lesson: 'd-fin' },
  'Economics': { unit: 6, lesson: 'd-econ' },
  'Pricing': { unit: 6, lesson: 'd-mkt' },
  'Product/Service Management': { unit: 7, lesson: 'd-product' },
  'Promotion': { unit: 7, lesson: 'd-mkt' },
  'Market Planning': { unit: 7, lesson: 'd-mkt' },
  'Marketing': { unit: 7, lesson: 'd-mkt' },
};
