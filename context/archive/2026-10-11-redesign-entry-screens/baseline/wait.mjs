/* eslint-disable -- one-off capture tooling, plain Node script */
// Polls BASE_URL until it answers. Usage: node wait.mjs [url]
const url = process.argv[2] ?? "http://localhost:4351/";
for (let i = 0; i < 90; i++) {
  try {
    const r = await fetch(url);
    console.log("up", r.status);
    process.exit(0);
  } catch {
    await new Promise((r) => setTimeout(r, 1000));
  }
}
console.log("timeout");
process.exit(1);
