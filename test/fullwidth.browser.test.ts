// Full Width on a real session page: Pi Roam's test server with the built-ins and Full Width loaded, a live session
// whose faux model answered, in headless Chromium signed in as the owner. Each case ends with `finish`, so a refused
// stylesheet, a failed load or a warning fails the case. Skipped unless `PI_ROAM_BROWSER_TESTS=1` names a Chromium
// (`npm run test:browser` sets both).
import assert from "node:assert/strict";
import { it } from "node:test";
import { BROWSER_SKIP, type OpenedPage } from "@earendil-works/pi-roam/v1/testing";
import { chatDrawn, finish, geometry, openBaseline, openFullWidth, shot, startChat, WIDE } from "./browser.ts";

/** Asserts that a number is the expected value within half a pixel. */
const near = (actual: number, expected: number, what: string) =>
	assert.ok(Math.abs(actual - expected) <= 0.5, `${what}: got ${actual}, expected ${expected}`);

/** Opens the session at `path` and waits for its rows, answer and composer. */
async function openChat(page: OpenedPage, path: string): Promise<void> {
	await page.open(path);
	await chatDrawn(page);
}

/** The own bubble's widest track: half the text row, but at least 16rem so a phone bubble stays readable. */
const ownBubbleLimit = (innerWidth: number) => Math.max(innerWidth / 2, 256);

/** Asserts the reader's own message sits on the end keyline within its half-or-16rem limit. */
function ownBubbleWithinLimit(
	bubble: { readonly left: number; readonly right: number; readonly width: number },
	column: {
		readonly left: number;
		readonly right: number;
		readonly innerWidth: number;
		readonly paddingLeft: number;
		readonly paddingRight: number;
	},
	what: string,
): void {
	near(bubble.right, column.right - column.paddingRight, `${what} ends on the end keyline`);
	near(bubble.width, ownBubbleLimit(column.innerWidth), `${what} takes its half-or-16rem width for a long message`);
	assert.ok(
		bubble.width <= column.innerWidth * 0.75 + 0.5,
		`${what} stays a compact bubble (got ${bubble.width} of ${column.innerWidth})`,
	);
	assert.ok(
		bubble.left > column.left + column.paddingLeft,
		`${what} sits at the end side, not the start keyline (got left ${bubble.left})`,
	);
}

it(
	"fills the conversation pane for rows and composer while the reader's own bubble stays half width",
	{ skip: BROWSER_SKIP },
	async () => {
		const page = await openFullWidth({ viewport: WIDE, colorScheme: "dark" });
		try {
			const { path } = await startChat(page);
			await openChat(page, path);
			const desktop = await geometry(page);
			console.log(`shot: ${await shot(page, "session-fullwidth-desktop")}`);
			// The column is exactly the transcript's width, keeping its own 32px side padding at this wide viewport.
			near(desktop.column.left, desktop.transcript.left, "column starts at the transcript's start");
			near(desktop.column.right, desktop.transcript.right, "column ends at the transcript's end");
			near(desktop.column.width, desktop.transcript.width, "column spans the pane");
			assert.equal(desktop.column.maxWidth, "none", "the column's 832px cap is lifted");
			assert.ok(
				desktop.column.paddingLeft >= 31.5 && desktop.column.paddingRight >= 31.5,
				"wide column padding stays",
			);
			// The answer spans the column; the reader's own bubble stays on the right, capped at half the row.
			near(desktop.answer.width, desktop.column.innerWidth, "the answer spans the column's inner width");
			assert.equal(desktop.bubble.maxWidth, "none", "Elanor's 30rem bubble cap is lifted for the half-width track");
			ownBubbleWithinLimit(desktop.bubble, desktop.column, "desktop own bubble");
			near(desktop.bubble.width, desktop.column.innerWidth / 2, "desktop own bubble is half the row");
			// The dock and composer fill the same keylines; the composer hangs 16px into the column's 32px padding.
			near(desktop.dock.width, desktop.column.innerWidth, "the dock spans the inner column");
			near(desktop.composer.width, desktop.column.innerWidth + 32, "the composer hangs 16px on each side");
			near(desktop.composer.left, desktop.transcript.left + 16, "the composer's left margin is 16px");
			near(desktop.composer.right, desktop.transcript.right - 16, "the composer's right margin is 16px");
			assert.ok(desktop.overflowX <= 0, `desktop has no horizontal overflow (${desktop.overflowX}px)`);

			await page.browser.size({ width: 390, height: 844, phone: true });
			await new Promise((resolve) => setTimeout(resolve, 400));
			await chatDrawn(page);
			const phone = await geometry(page);
			console.log(`shot: ${await shot(page, "session-fullwidth-phone")}`);
			near(phone.column.width, phone.transcript.width, "phone column spans the pane");
			near(phone.answer.width, phone.column.innerWidth, "phone answer spans the inner column");
			ownBubbleWithinLimit(phone.bubble, phone.column, "phone own bubble");
			assert.ok(phone.overflowX <= 0, `phone has no horizontal overflow (${phone.overflowX}px)`);
		} finally {
			await finish(page);
		}
	},
);

it("changes only the conversation pane against the baseline", { skip: BROWSER_SKIP }, async () => {
	const baseline = await openBaseline({ viewport: WIDE, colorScheme: "dark" });
	let before: Awaited<ReturnType<typeof geometry>>;
	try {
		const { path } = await startChat(baseline);
		await openChat(baseline, path);
		before = await geometry(baseline);
		console.log(`shot: ${await shot(baseline, "session-baseline-desktop")}`);
		assert.ok(before.transcript.width > 1000, `the wide viewport leaves a wide pane (${before.transcript.width}px)`);
		assert.equal(before.column.maxWidth, "832px", "the built-in column caps at 832px");
		near(before.column.width, 832, "the built-in column width is 832px");
		assert.ok(before.transcript.width - before.column.width > 150, "the built-in column leaves large side margins");
		near(before.bubble.width, 480, "the built-in reader bubble caps at 30rem");
	} finally {
		await finish(baseline);
	}

	const page = await openFullWidth({ viewport: WIDE, colorScheme: "dark" });
	try {
		const { path } = await startChat(page);
		await openChat(page, path);
		const after = await geometry(page);
		assert.equal(after.column.maxWidth, "none");
		near(after.transcript.width, before.transcript.width, "the pane itself keeps its width");
		near(after.transcript.left, before.transcript.left, "the transcript starts in the same place");
		assert.ok(after.column.width > before.column.width + 150, "the column gained the side margins");
		assert.ok(after.answer.width > before.answer.width + 150, "the answer gained the rows' width");
		ownBubbleWithinLimit(after.bubble, after.column, "own bubble after the plugin");
		assert.ok(after.composer.width > before.composer.width + 150, "the composer gained the same width");
		assert.ok(after.overflowX <= 0, "no horizontal overflow after the plugin");
	} finally {
		await finish(page);
	}
});
