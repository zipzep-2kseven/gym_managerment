module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  corePlugins: { preflight: false },
  theme: { extend: { colors: { paper: 'var(--paper)', ink: 'var(--ink)', blood: 'var(--blood)', gold: 'var(--gold)' } } },
};
