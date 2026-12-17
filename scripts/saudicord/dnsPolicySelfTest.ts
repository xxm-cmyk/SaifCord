/*
 * SecureDNS native bridge policy regression tests.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */
import assert from "node:assert/strict";

import { isAllowedDnsRequest, isValidHostname } from "../../src/saifcordplugins/mullvadDNS/native";

for (const host of ["discord.com", "cdn.discordapp.com", "example.co.uk", "example.com."])
    assert.equal(isValidHostname(host), true, host);

for (const host of ["", "localhost", "a..b", "-bad.example", "bad-.example", "bad/path.example", "bad example.com", "x".repeat(64) + ".com", "a".repeat(254)])
    assert.equal(isValidHostname(host), false, String(host));

const endpoint = "https://dns.mullvad.net/dns-query";
assert.equal(isAllowedDnsRequest("discord.com", endpoint, 4, "automatic", ""), true);
assert.equal(isAllowedDnsRequest("discord.com", endpoint, 6, "doh", ""), true);
assert.equal(isAllowedDnsRequest("discord.com", endpoint, 4, "plain_dns", "194.242.2.4"), true);
assert.equal(isAllowedDnsRequest("discord.com", endpoint, 6, "automatic", "2a07:e340::4"), true);

assert.equal(isAllowedDnsRequest("discord.com", "https://attacker.example/dns-query", 4, "automatic", ""), false);
assert.equal(isAllowedDnsRequest("discord.com", endpoint, 4, "automatic", "127.0.0.1"), false);
assert.equal(isAllowedDnsRequest("discord.com", endpoint, 4, "plain_dns", ""), false);
assert.equal(isAllowedDnsRequest("discord.com", endpoint, 8, "automatic", ""), false);
assert.equal(isAllowedDnsRequest("discord.com", endpoint, 4, "proxy", ""), false);
assert.equal(isAllowedDnsRequest("127.0.0.1", endpoint, 4, "automatic", ""), false);

console.log("SecureDNS native policy self-test: 0 errors");
