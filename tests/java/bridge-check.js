// Runs the JavaScript lines the app would hand to the page and checks the results.
const lines = require('fs').readFileSync(0, 'utf8').split('\n').filter(l => l.startsWith('window.__ng'));
const got = []; globalThis.window = {__ng: (id, st, body) => got.push({id, st, body})};
for (const l of lines) eval(l);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
ok(got.length === 6, 'six answers');
ok(got[0].st === 200 && JSON.parse(got[0].body).lastFundingRate != null, 'Binance Futures premiumIndex: 200 with funding rate');
ok(got[1].st === 400 && JSON.parse(got[1].body).code === -1121, 'unknown contract: status 400 and the error body (so the app tries the next name)');
ok(got[2].st === 200 && JSON.parse(got[2].body).result.list[0].symbol === 'SHIB1000USDT', 'Bybit tickers: 200');
ok(got[3].st === 0 && got[3].body === null, 'address outside the allowed servers is refused');
ok(got[4].st === 0 && got[4].body === null, 'unreachable server: status 0');
ok(got[5].id === "q\"'</script>" && JSON.parse(got[5].body).a === 'line sep " quote </script> é 😀', 'special characters arrive intact');
console.log(fails ? 'BRIDGE FAILS ' + fails : 'Android-koppeling (futures ophalen): OK'); process.exit(fails ? 1 : 0);
