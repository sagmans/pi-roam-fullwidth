// Full Width, checked without a browser: what the plugin declares and the stylesheet rules it ships. The page
// itself is checked by `fullwidth.browser.test.ts` on Pi Roam's test server; these tests read the folder, so they run
// everywhere `npm test` does.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

/** A file of the plugin's folder, as text. */
const read = (name: string) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
/** The manifest, parsed. */
const manifest = () => JSON.parse(read("plugin.json"));

it("is Full Width, on by default, drawing only a stylesheet", () => {
	assert.equal(manifest().name, "sagmans.fullwidth");
	assert.equal(manifest().title, "Full Width");
	assert.equal(manifest().icon, "open_in_full");
	assert.equal(manifest().default, "on");
	assert.match(read("web.tsx"), /import "\.\/fullwidth\.css"/);
	assert.doesNotMatch(read("web.tsx"), /contribute\(/);
});

it("widens the transcript column, message bubbles and results without !important or source-order dependence", () => {
	const css = read("fullwidth.css");
	assert.doesNotMatch(css, /!important/, "specificity beats the built-ins, not an important flag");
	assert.doesNotMatch(css, /\.chord_/, "no build-specific CSS module hash is named");
	for (const selector of [
		':root [class*="_column_column"]',
		':root [data-transcript] [data-transcript-user][data-align="start"]',
		':root [data-transcript] [data-transcript-user="own"][data-align="end"]',
		':root [data-transcript] [data-transcript-user] > [class*="_bubble_"]',
		":root [data-transcript-results]",
	]) {
		assert.ok(css.includes(selector), `the rule for ${selector} is present`);
	}
	const rules = css.replace(/\/\*[\s\S]*?\*\//g, "").match(/[^{}]+\{[^{}]*\}/g) ?? [];
	assert.ok(rules.length >= 5, "all five selectors have rules");
	for (const rule of rules) {
		const selector = rule.slice(0, rule.indexOf("{")).trim();
		for (const each of selector.split(",")) {
			assert.match(each.trim(), /^:root /, `${each.trim()} carries the :root specificity prefix`);
		}
	}
	for (const token of [
		"max-inline-size: none",
		"margin-inline: 0",
		"grid-template-columns:",
		"fit-content(max(50%, 16rem))",
	]) {
		assert.ok(css.includes(token), `the stylesheet uses ${token}`);
	}
});
