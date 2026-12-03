function chunk(files, size = 25) {
  const batches = [];
  for (let i = 0; i < files.length; i += size) {
    batches.push(files.slice(i, i + size));
  }
  return batches;
}

module.exports = {
  'src/**/*.{ts,html}': (files) => [
    ...chunk(files).map((batch) => `eslint --fix ${batch.map((f) => `"${f}"`).join(' ')}`),
    ...chunk(files).map((batch) => `prettier --write ${batch.map((f) => `"${f}"`).join(' ')}`),
  ],
  'src/**/*.scss': (files) =>
    chunk(files).map((batch) => `prettier --write ${batch.map((f) => `"${f}"`).join(' ')}`),
};
